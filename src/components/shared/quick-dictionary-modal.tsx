"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  Loader2,
  Search,
  Volume2,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/use-translation";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { normalizeCategory } from "@/lib/category-normalizer";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import {
  formatNextReviewLabel,
  useSavedChunksLookup,
} from "@/hooks/use-saved-chunks-lookup";
import { ArabicHint } from "@/components/shared/arabic-hint";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { normalizeWordType } from "@/lib/word-type";
import type { DictionarySearchItem as QuickDictionaryHit } from "@/types";

interface QuickDictionaryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  isGuest?: boolean;
}

export function QuickDictionaryModal({
  open,
  onOpenChange,
  isGuest = true,
}: QuickDictionaryModalProps) {
  const { locale, t, isRTL } = useTranslation();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<QuickDictionaryHit[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingWord, setSavingWord] = useState<string | null>(null);
  const resultWords = React.useMemo(() => results.map((r) => r.word), [results]);
  const { isSaved: isSavedChunk, getSavedInfo, markAsSaved } =
    useSavedChunksLookup(open ? resultWords : [], isGuest);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/dictionary/search?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) {
          setResults([]);
          return;
        }
        const json = (await res.json()) as { results?: QuickDictionaryHit[] };
        setResults(Array.isArray(json.results) ? json.results : []);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, 220);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    if (nextQuery.trim().length < 2) {
      setResults([]);
      setLoading(false);
    } else {
      setLoading(true);
    }
  };

  const handleSaveCard = async (item: QuickDictionaryHit) => {
    const key = normalizeChunkKey(item.word);
    if (!key || isSavedChunk(item.word)) return;
    setSavingWord(key);

    try {
      if (isGuest) {
        const { getGuestDb, generateGuestId } = await import(
          "@/lib/db/guest-db"
        );
        const db = getGuestDb();
        const existingCards =
          typeof db.guestCards.toArray === "function"
            ? await db.guestCards.toArray()
            : [];
        const existing = existingCards.find(
          (c) => normalizeChunkKey(c.chunk) === key
        );
        const nowIso = new Date().toISOString();
        if (existing) {
          markAsSaved(item.word, {
            id: existing.id,
            chunk: existing.chunk,
            due: existing.due,
            fsrsState: existing.fsrsState,
          });
          toast.info(t("vocabulary.alreadyInFsrs"));
          return;
        }
        const newId = generateGuestId();
        await db.guestCards.add({
          id: newId,
          chunk: item.word,
          ipa: item.ipa || null,
          meaning: item.meaning.slice(0, 1000),
          meaningAr: item.meaningAr?.trim() ? item.meaningAr.trim().slice(0, 500) : null,
          example: item.example || null,
          category: normalizeCategory(item.categoryLabel),
          wordType: normalizeWordType(item.type),
          tense: "N/A",
          conclusions: null,
          language: "en-US",
          fsrsState: 0,
          stability: 0,
          difficulty: 0,
          elapsedDays: 0,
          scheduledDays: 0,
          reps: 0,
          lapses: 0,
          learningSteps: 0,
          due: nowIso,
          lastReview: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        window.dispatchEvent(
          new CustomEvent("chunkmaster-due-changed", { detail: { delta: 1 } })
        );
        markAsSaved(item.word, {
          id: newId,
          chunk: item.word,
          due: nowIso,
          fsrsState: 0,
        });
        toast.success(t("reading.savedLocally"));
        return;
      }

      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chunk: item.word.slice(0, 300),
          ipa: item.ipa || null,
          meaning: item.meaning.slice(0, 1000),
          meaningAr: item.meaningAr?.trim() ? item.meaningAr.trim().slice(0, 500) : null,
          example: item.example ? item.example.slice(0, 2000) : null,
          category: (item.categoryLabel || "Daily Conversation").slice(0, 100),
          wordType: normalizeWordType(item.type),
          language: "en-US",
        }),
      });
      if (!res.ok && res.status !== 409) {
        throw new Error("Save failed");
      }
      const data = (await res.json().catch(() => ({}))) as {
        alreadyExists?: boolean;
        card?: { id: string; chunk: string; due: string; fsrsState: number };
      };
      markAsSaved(item.word, data.card);
      if (res.status === 201 && !data.alreadyExists) {
        window.dispatchEvent(
          new CustomEvent("chunkmaster-due-changed", { detail: { delta: 1 } })
        );
        toast.success(t("reading.addedSuccess"));
      } else {
        toast.info(t("vocabulary.alreadyInFsrs"));
      }
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setSavingWord(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col font-outfit">
        <DialogHeader className={`pr-8 ${isRTL ? "text-right" : "text-left"}`}>
          <DialogTitle className="flex items-center gap-2">
            <Search className="size-4 text-blue-500 shrink-0" />
            <span>{t("quickDictionary.title")}</span>
          </DialogTitle>
          <DialogDescription>
            {t("quickDictionary.subtitle")}
          </DialogDescription>
        </DialogHeader>

        <div className="relative">
          <Search
            className={`size-4 text-muted-foreground absolute top-1/2 -translate-y-1/2 ${
              isRTL ? "right-3" : "left-3"
            }`}
          />
          <Input
            autoFocus
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder={t("quickDictionary.placeholder")}
            className={`h-11 rounded-xl ${isRTL ? "pr-9" : "pl-9"}`}
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-2.5 pe-1 min-h-[180px]">
          {query.trim().length < 2 ? (
            <div className="text-center py-8 text-xs text-muted-foreground">
              {t("quickDictionary.minCharsHint")}
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-10 text-muted-foreground gap-2 text-xs">
              <Loader2 className="size-4 animate-spin text-blue-500" />
              <span>{t("common.loading")}</span>
            </div>
          ) : results.length === 0 ? (
            <div className="text-center py-8 space-y-2 text-xs text-muted-foreground">
              <p>{t("quickDictionary.noResults")}</p>
              <Link
                href="/dictionary"
                onClick={() => onOpenChange(false)}
                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold hover:underline"
              >
                <span>{t("quickDictionary.browseAll")}</span>
                <ExternalLink className="size-3" />
              </Link>
            </div>
          ) : (
            results.map((item) => {
              const key = normalizeChunkKey(item.word);
              const savedInfo = getSavedInfo(item.word);
              const isSaved = Boolean(savedInfo);
              const isBusy = savingWord === key;
              const nextReview = savedInfo
                ? formatNextReviewLabel(savedInfo.due, locale)
                : "";

              return (
                <div
                  key={`${key}-${item.source}`}
                  className="rounded-xl border border-border/60 bg-muted/20 p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          prefetch={false}
                          href={item.href}
                          onClick={() => onOpenChange(false)}
                          dir="ltr"
                          className="text-sm font-extrabold text-foreground hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        >
                          {item.word}
                        </Link>
                        {item.ipa && (
                          <span
                            dir="ltr"
                            className="text-[11px] font-mono text-muted-foreground"
                          >
                            {item.ipa}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <Badge variant="secondary" className="text-[10px]">
                          {item.categoryLabel}
                        </Badge>
                        <WordTypeBadge
                          wordType={item.type}
                          size="xs"
                          locale={isRTL ? "ar" : "en"}
                        />
                        {isSaved && nextReview && (
                          <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                            {t("vocabulary.nextReview", { when: nextReview })}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <ListenAccentButton
                        text={item.word}
                        size="icon"
                        variant="outline"
                        ariaLabel={t("study.listen")}
                        className="size-9 rounded-lg cursor-pointer"
                      >
                        <Volume2 className="size-4 text-blue-500" />
                      </ListenAccentButton>

                      <Button
                        type="button"
                        size="sm"
                        variant={isSaved ? "secondary" : "default"}
                        disabled={isSaved || isBusy}
                        onClick={() => void handleSaveCard(item)}
                        className="h-9 px-2.5 rounded-lg text-xs font-bold gap-1 cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : isSaved ? (
                          <>
                            <BookmarkCheck className="size-3.5 text-emerald-500" />
                            <span>{t("vocabulary.savedToFsrs")}</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="size-3.5" />
                            <span>{t("quickDictionary.save")}</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>

                  <p
                    dir="ltr"
                    className="text-xs text-muted-foreground text-left leading-relaxed"
                  >
                    {item.meaning}
                  </p>
                  {item.example && (
                    <p
                      dir="ltr"
                      className="text-[11px] italic text-muted-foreground/90 text-left"
                    >
                      &ldquo;{item.example}&rdquo;
                    </p>
                  )}
                  <ArabicHint meaningAr={item.meaningAr} size="sm" />
                </div>
              );
            })
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
