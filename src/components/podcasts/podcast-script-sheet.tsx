"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookmarkPlus,
  Globe,
  Highlighter,
  Loader2,
  Play,
  ScrollText,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuthModal } from "@/components/shared/auth-modal-context";
import { ArabicHint } from "@/components/shared/arabic-hint";
import { WordLookupCardContent } from "@/components/shared/word-lookup-card-content";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useTranslation } from "@/hooks/use-translation";
import { useWordLookup } from "@/hooks/use-word-lookup";
import { sanitizeArabicTranslation } from "@/lib/ai-translation";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import { getGuestDb } from "@/lib/db/guest-db";
import {
  findActivePodcastCueIndex,
  findActivePodcastWordIndex,
  formatPodcastClock,
  loadPodcastTranscript,
  tokenizeDisplayWord,
  type PodcastCue,
  type PodcastTranscript,
} from "@/lib/podcast-loader";
import { createNewCardFields } from "@/lib/srs";
import { cn } from "@/lib/utils";

export interface PodcastScriptSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  episodeTitle: string;
  currentTimeSec: number;
  isPlaying?: boolean;
  audioRef?: React.RefObject<HTMLAudioElement | null>;
  isGuest: boolean;
  onSeek: (timeSec: number) => void;
  onPauseAudio?: () => void;
  onResumeAudio?: () => void;
}

interface SaveDraft {
  chunk: string;
  meaning: string;
  meaningAr: string;
  example: string;
}

interface PhraseAnchor {
  cueId: string;
  startIdx: number;
  endIdx: number;
}

const WORD_HIGHLIGHT_STORAGE_KEY = "chunkmaster_podcast_word_highlight";

interface PodcastCueRowProps {
  cue: PodcastCue;
  isActive: boolean;
  activeWordIndex: number;
  wordHighlightEnabled: boolean;
  translatedAr?: string;
  isTranslating: boolean;
  smartSelectActive: boolean;
  selectedStart: number;
  selectedEnd: number;
  activeCueRef: React.RefObject<HTMLDivElement | null> | null;
  jumpToLabel: string;
  translateLineLabel: string;
  saveWordLabel: string;
  onSeek: (timeSec: number) => void;
  onWordClick: (cue: PodcastCue, tokenIdx: number, coreWord: string) => void;
  onTranslateCue: (cue: PodcastCue) => void;
  onOpenSave: (cue: PodcastCue) => void;
}

const PodcastCueRow = React.memo(function PodcastCueRow({
  cue,
  isActive,
  activeWordIndex,
  wordHighlightEnabled,
  translatedAr,
  isTranslating,
  smartSelectActive,
  selectedStart,
  selectedEnd,
  activeCueRef,
  jumpToLabel,
  translateLineLabel,
  saveWordLabel,
  onSeek,
  onWordClick,
  onTranslateCue,
  onOpenSave,
}: PodcastCueRowProps) {
  const displayTokens = useMemo(() => {
    if (cue.words && cue.words.length > 0) {
      return cue.words.map((w) => w[0]);
    }
    return cue.text.trim().split(/\s+/).filter(Boolean);
  }, [cue.words, cue.text]);

  return (
    <div
      ref={isActive ? activeCueRef : null}
      data-active={isActive ? "true" : "false"}
      className={cn(
        "group rounded-2xl border px-3.5 py-2.5 transition-colors",
        isActive
          ? "border-blue-200/90 bg-gradient-to-r from-blue-50/90 via-sky-50/55 to-white shadow-[0_4px_16px_-6px_rgba(37,99,235,0.14)] dark:border-sky-400/40 dark:from-sky-500/15 dark:via-blue-500/10 dark:to-transparent dark:shadow-none"
          : "border-transparent hover:border-slate-200/80 hover:bg-white/90 dark:hover:border-white/10 dark:hover:bg-white/[0.04]"
      )}
    >
      <div className="flex items-start gap-2.5">
        <div className="flex-1 min-w-0 text-left" dir="ltr" lang="en">
          <button
            type="button"
            data-testid={`podcast-cue-seek-${cue.id}`}
            aria-label={jumpToLabel}
            onClick={() => onSeek(cue.startSec)}
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums mb-1.5 transition-colors cursor-pointer",
              isActive
                ? "bg-blue-600 text-white hover:bg-blue-700 shadow-2xs dark:bg-sky-500/20 dark:text-sky-200 dark:hover:bg-sky-500/30 dark:shadow-none"
                : "bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-blue-700 dark:bg-white/[0.06] dark:text-zinc-400 dark:hover:bg-white/15 dark:hover:text-zinc-100"
            )}
          >
            <Play className="size-2.5 fill-current shrink-0" />
            {formatPodcastClock(cue.startSec)}
          </button>

          <p
            data-testid={`podcast-cue-text-${cue.id}`}
            className="text-sm sm:text-[15px] leading-relaxed select-text"
          >
            {displayTokens.map((rawToken, idx) => {
              const { prefix, core, suffix } = tokenizeDisplayWord(rawToken);
              const isCurrentWord =
                wordHighlightEnabled && isActive && idx === activeWordIndex;
              const isSpokenWord =
                wordHighlightEnabled &&
                isActive &&
                activeWordIndex >= 0 &&
                idx < activeWordIndex;
              const isSelectedWord =
                smartSelectActive &&
                selectedStart >= 0 &&
                idx >= selectedStart &&
                idx <= selectedEnd;

              return (
                <React.Fragment key={idx}>
                  {idx > 0 ? " " : null}
                  {core ? (
                    <span
                      className={cn(
                        isSelectedWord &&
                          "bg-sky-500/15 text-sky-900 ring-1 ring-sky-500/40 rounded px-0.5 dark:bg-sky-500/30 dark:text-sky-100 dark:ring-sky-400/50"
                      )}
                    >
                      {prefix && (
                        <span className="text-muted-foreground dark:text-zinc-400">
                          {prefix}
                        </span>
                      )}
                      <span
                        role="button"
                        tabIndex={0}
                        data-active-word={isCurrentWord ? "true" : undefined}
                        onClick={() => onWordClick(cue, idx, core)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onWordClick(cue, idx, core);
                          }
                        }}
                        className={cn(
                          "inline rounded px-0.5 -mx-0.5 transition-colors duration-75 cursor-pointer",
                          isSelectedWord
                            ? "text-sky-900 font-semibold dark:text-sky-100"
                            : isCurrentWord
                              ? "rounded-md bg-blue-600/12 text-blue-950 ring-1 ring-blue-500/30 font-semibold dark:rounded dark:bg-sky-400/25 dark:text-sky-100 dark:ring-sky-400/45 dark:shadow-[0_0_12px_rgba(56,189,248,0.28)]"
                              : isSpokenWord
                                ? "text-foreground hover:bg-muted dark:text-white dark:hover:bg-white/15"
                                : isActive
                                  ? wordHighlightEnabled
                                    ? "text-foreground/60 hover:bg-muted hover:text-foreground dark:text-zinc-300/85 dark:hover:bg-white/15 dark:hover:text-white"
                                    : "text-foreground font-medium hover:bg-muted dark:text-white dark:hover:bg-white/15"
                                  : "text-foreground/80 hover:bg-muted hover:text-foreground dark:text-zinc-300 dark:hover:bg-white/12 dark:hover:text-white"
                        )}
                      >
                        {core}
                      </span>
                      {suffix && (
                        <span
                          className={cn(
                            isCurrentWord
                              ? "text-blue-700 dark:text-sky-200"
                              : isSpokenWord
                                ? "text-foreground/80 dark:text-zinc-200"
                                : "text-muted-foreground dark:text-zinc-400"
                          )}
                        >
                          {suffix}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="text-muted-foreground dark:text-zinc-400">
                      {rawToken}
                    </span>
                  )}
                </React.Fragment>
              );
            })}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0 pt-5">
          <button
            type="button"
            onClick={() => onTranslateCue(cue)}
            disabled={isTranslating}
            aria-label={translateLineLabel}
            title={translateLineLabel}
            className="size-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-emerald-600 hover:bg-emerald-500/10 dark:text-zinc-400 dark:hover:text-emerald-300 dark:hover:bg-emerald-500/10 transition-colors cursor-pointer disabled:opacity-50"
          >
            {isTranslating ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Globe className="size-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onOpenSave(cue)}
            aria-label={saveWordLabel}
            title={saveWordLabel}
            className="size-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-blue-600 hover:bg-blue-500/10 dark:text-zinc-400 dark:hover:text-sky-300 dark:hover:bg-sky-500/10 transition-colors cursor-pointer"
          >
            <BookmarkPlus className="size-3.5" />
          </button>
        </div>
      </div>

      {translatedAr && (
        <p
          dir="rtl"
          lang="ar"
          className="mt-2 pt-2 border-t border-border/60 text-xs sm:text-sm text-emerald-700 dark:border-white/10 dark:text-emerald-300 leading-relaxed text-start"
        >
          {translatedAr}
        </p>
      )}
    </div>
  );
});

export function PodcastScriptSheet({
  open,
  onOpenChange,
  slug,
  episodeTitle,
  currentTimeSec,
  isPlaying = false,
  audioRef,
  isGuest,
  onSeek,
  onPauseAudio,
  onResumeAudio,
}: PodcastScriptSheetProps) {
  const { t, isRTL } = useTranslation();
  const { openModal } = useAuthModal();
  const label = useCallback(
    (
      key: string,
      fallbackEn: string,
      fallbackAr: string,
      params?: Record<string, string | number>
    ) => {
      const resolved = t(key, params);
      if (resolved && resolved !== key) return resolved;
      let fallback = isRTL ? fallbackAr : fallbackEn;
      if (params) {
        for (const [pKey, pVal] of Object.entries(params)) {
          fallback = fallback.replaceAll(`{${pKey}}`, String(pVal));
        }
      }
      return fallback;
    },
    [isRTL, t]
  );
  const [transcript, setTranscript] = useState<PodcastTranscript | null>(null);
  const [failedSlug, setFailedSlug] = useState<string | null>(null);
  const [autoScroll, setAutoScroll] = useState(true);
  const [wordHighlight, setWordHighlight] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      const saved = window.localStorage.getItem(WORD_HIGHLIGHT_STORAGE_KEY);
      return saved === null ? true : saved !== "false";
    } catch {
      return true;
    }
  });
  const [smartSelectActive, setSmartSelectActive] = useState(false);
  const [phraseSelection, setPhraseSelection] = useState<PhraseAnchor | null>(
    null
  );
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [translatingCueId, setTranslatingCueId] = useState<string | null>(null);
  const [saveDraft, setSaveDraft] = useState<SaveDraft | null>(null);
  const [savingCard, setSavingCard] = useState(false);
  const activeCueRef = useRef<HTMLDivElement | null>(null);
  const wasPlayingBeforeLookupRef = useRef(false);

  const lookup = useWordLookup({
    isGuest,
    category: "Podcasts",
    t,
  });

  const loadFailed = failedSlug === slug;
  const loading = open && transcript?.slug !== slug && !loadFailed;

  // Lazy-load transcript JSON only when the user actually opens CC Script
  useEffect(() => {
    if (!open || transcript?.slug === slug) return;
    let active = true;

    loadPodcastTranscript(slug)
      .then((data) => {
        if (!active) return;
        if (data) {
          setFailedSlug(null);
          setTranscript(data);
        } else {
          setFailedSlug(slug);
        }
      })
      .catch(() => {
        if (active) setFailedSlug(slug);
      });

    return () => {
      active = false;
    };
  }, [open, slug, transcript?.slug]);

  const cues = useMemo(() => transcript?.cues ?? [], [transcript]);

  // Compute initial/paused cursor from prop `currentTimeSec`
  const [rafPosition, setRafPosition] = useState<{
    cueIdx: number;
    wordIdx: number;
  } | null>(null);

  const propCueIdx = useMemo(
    () => findActivePodcastCueIndex(cues, currentTimeSec),
    [cues, currentTimeSec]
  );
  const propWordIdx = useMemo(
    () =>
      propCueIdx >= 0
        ? findActivePodcastWordIndex(cues[propCueIdx], currentTimeSec)
        : -1,
    [cues, propCueIdx, currentTimeSec]
  );

  // Smooth 60fps word highlight polling via requestAnimationFrame while open & playing.
  // Only calls setState when (activeCueIndex, activeWordIndex) actually changes.
  useEffect(() => {
    if (!open || !isPlaying || !wordHighlight || cues.length === 0) {
      return;
    }

    let rafId = 0;
    let lastCue = -2;
    let lastWord = -2;

    const tick = () => {
      const time = audioRef?.current ? audioRef.current.currentTime : currentTimeSec;
      const cIdx = findActivePodcastCueIndex(cues, time);
      const wIdx =
        cIdx >= 0 ? findActivePodcastWordIndex(cues[cIdx], time) : -1;

      if (cIdx !== lastCue || wIdx !== lastWord) {
        lastCue = cIdx;
        lastWord = wIdx;
        setRafPosition({ cueIdx: cIdx, wordIdx: wIdx });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [open, isPlaying, wordHighlight, audioRef, cues, currentTimeSec]);

  const activeIndex =
    wordHighlight && isPlaying && rafPosition ? rafPosition.cueIdx : propCueIdx;
  const activeWordIndex = !wordHighlight
    ? -1
    : isPlaying && rafPosition
      ? rafPosition.wordIdx
      : propWordIdx;

  const handleToggleWordHighlight = useCallback(() => {
    setWordHighlight((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(WORD_HIGHLIGHT_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage quota or private-mode errors
      }
      return next;
    });
  }, []);

  // Pause auto-scroll while inspecting a word card or selecting a phrase
  useEffect(() => {
    if (
      !open ||
      !autoScroll ||
      activeIndex < 0 ||
      lookup.showTranslator ||
      smartSelectActive
    ) {
      return;
    }
    activeCueRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [open, autoScroll, activeIndex, lookup.showTranslator, smartSelectActive]);

  const triggerWordLookupWithAutoPause = useCallback(
    (phrase: string, cueText: string) => {
      const isCurrentlyPlaying = Boolean(
        isPlaying && (!audioRef?.current || !audioRef.current.paused)
      );
      wasPlayingBeforeLookupRef.current = isCurrentlyPlaying;
      if (isCurrentlyPlaying) {
        onPauseAudio?.();
      }
      void lookup.lookupChunk(phrase, cueText);
    },
    [audioRef, isPlaying, lookup, onPauseAudio]
  );

  const handleCloseLookup = useCallback(() => {
    lookup.closeLookup();
    if (wasPlayingBeforeLookupRef.current) {
      wasPlayingBeforeLookupRef.current = false;
      onResumeAudio?.();
    }
  }, [lookup, onResumeAudio]);

  const handleWordClick = useCallback(
    (cue: PodcastCue, tokenIdx: number, coreWord: string) => {
      if (smartSelectActive) {
        setPhraseSelection((prev) => {
          if (!prev || prev.cueId !== cue.id) {
            return { cueId: cue.id, startIdx: tokenIdx, endIdx: tokenIdx };
          }
          return {
            cueId: cue.id,
            startIdx: Math.min(prev.startIdx, tokenIdx),
            endIdx: Math.max(prev.startIdx, tokenIdx),
          };
        });
        return;
      }

      triggerWordLookupWithAutoPause(coreWord, cue.text);
    },
    [smartSelectActive, triggerWordLookupWithAutoPause]
  );

  const selectedPhraseInfo = useMemo(() => {
    if (!phraseSelection) return null;
    const cue = cues.find((c) => c.id === phraseSelection.cueId);
    if (!cue) return null;
    const tokens =
      cue.words && cue.words.length > 0
        ? cue.words.map((w) => w[0])
        : cue.text.trim().split(/\s+/).filter(Boolean);
    const rawSlice = tokens
      .slice(phraseSelection.startIdx, phraseSelection.endIdx + 1)
      .join(" ");
    const cleaned = rawSlice
      .replace(/^[^A-Za-z0-9À-ÖØ-öø-ÿ]+|[^A-Za-z0-9À-ÖØ-öø-ÿ]+$/g, "")
      .trim();
    return cleaned ? { text: cleaned, cueText: cue.text } : null;
  }, [cues, phraseSelection]);

  const handleTranslateCue = useCallback(
    async (cue: PodcastCue) => {
      if (translations[cue.id]) return;
      if (isGuest) {
        toast.info(t("podcasts.signInToTranslate"));
        openModal();
        return;
      }

      setTranslatingCueId(cue.id);
      try {
        const res = await fetch("/api/ai/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chunk: cue.text.slice(0, 480) }),
        });

        if (res.status === 401) {
          toast.info(t("podcasts.signInToTranslate"));
          openModal();
          return;
        }

        if (!res.ok) {
          toast.error(t("podcasts.translateFailed"));
          return;
        }

        const data = (await res.json()) as { translationAr?: string };
        const cleaned = sanitizeArabicTranslation(data.translationAr ?? "");
        if (cleaned) {
          setTranslations((prev) => ({ ...prev, [cue.id]: cleaned }));
        } else {
          toast.error(t("podcasts.translateFailed"));
        }
      } catch {
        toast.error(t("podcasts.translateFailed"));
      } finally {
        setTranslatingCueId(null);
      }
    },
    [isGuest, openModal, t, translations]
  );

  const handleOpenSave = useCallback(
    (cue: PodcastCue) => {
      setSaveDraft({
        chunk: "",
        meaning: "",
        meaningAr: translations[cue.id] ?? "",
        example: cue.text,
      });
    },
    [translations]
  );

  const handleSaveCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveDraft) return;
    const chunk = saveDraft.chunk.trim();
    const meaning = saveDraft.meaning.trim();
    if (!chunk || !meaning) return;

    setSavingCard(true);
    try {
      const cleanedAr = sanitizeArabicTranslation(saveDraft.meaningAr);
      if (isGuest) {
        const db = getGuestDb();
        const existing = await db.guestCards.toArray();
        const targetKey = normalizeChunkKey(chunk);
        const alreadyExists = existing.some(
          (card) => normalizeChunkKey(card.chunk) === targetKey
        );
        if (alreadyExists) {
          toast.info(t("podcasts.cardExistsToast"));
          setSaveDraft(null);
          return;
        }
        const nowIso = new Date().toISOString();
        const fsrs = createNewCardFields();
        await db.guestCards.put({
          id: `podcast_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          chunk,
          meaning,
          meaningAr: cleanedAr || null,
          example: saveDraft.example.trim() || null,
          category: "Podcasts",
          wordType: "N/A",
          tense: "N/A",
          language: "en-US",
          fsrsState: fsrs.fsrsState,
          stability: fsrs.stability,
          difficulty: fsrs.difficulty,
          elapsedDays: fsrs.elapsedDays,
          scheduledDays: fsrs.scheduledDays,
          reps: fsrs.reps,
          lapses: fsrs.lapses,
          learningSteps: fsrs.learningSteps,
          due: fsrs.due.toISOString(),
          lastReview: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
        window.dispatchEvent(new CustomEvent("chunkmaster-due-changed"));
        toast.success(t("podcasts.cardSavedToast"));
        setSaveDraft(null);
        return;
      }

      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chunk,
          meaning,
          meaningAr: cleanedAr || undefined,
          example: saveDraft.example.trim() || undefined,
          category: "Podcasts",
          wordType: "N/A",
          language: "en-US",
        }),
      });

      if (!res.ok) {
        toast.error(t("common.actionFailed"));
        return;
      }

      const data = (await res.json()) as { alreadyExists?: boolean };
      if (data.alreadyExists) {
        toast.info(t("podcasts.cardExistsToast"));
      } else {
        window.dispatchEvent(new CustomEvent("chunkmaster-due-changed"));
        toast.success(t("podcasts.cardSavedToast"));
      }
      setSaveDraft(null);
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setSavingCard(false);
    }
  };

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="bottom"
          dir={isRTL ? "rtl" : "ltr"}
          showCloseButton={false}
          data-testid="podcast-script-sheet"
          className="data-[side=bottom]:h-[78svh] h-[78svh] max-h-[78svh] rounded-t-3xl border-t border-slate-200/90 bg-white text-slate-900 shadow-2xl dark:border-white/10 dark:bg-[#0b0c10] dark:text-zinc-100 p-0 gap-0 flex flex-col overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="mx-auto mt-2.5 mb-0.5 h-1 w-10 rounded-full bg-slate-300/80 dark:bg-white/20 shrink-0"
          />
          <SheetHeader className="px-5 pt-2.5 pb-3 border-b border-slate-200/80 bg-slate-50/75 backdrop-blur-sm dark:border-white/10 dark:bg-transparent shrink-0 text-start">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <SheetTitle className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                  <ScrollText className="size-4 text-blue-600 dark:text-sky-400 shrink-0" />
                  <span className="truncate">{t("podcasts.scriptTitle")}</span>
                </SheetTitle>
                <SheetDescription className="text-xs text-slate-500 dark:text-zinc-400 truncate mt-0.5">
                  {episodeTitle} —{" "}
                  {label(
                    "podcasts.scriptSubtitle",
                    "Follow along live or tap any word to learn.",
                    "تابع النص لحظة بلحظة أو اضغط على أي كلمة لتعلّمها."
                  )}
                </SheetDescription>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-testid="podcast-word-highlight-btn"
                  aria-pressed={wordHighlight}
                  aria-label={label(
                    "podcasts.wordHighlight",
                    "Word Highlight",
                    "تتبع الكلمات"
                  )}
                  title={label(
                    "podcasts.wordHighlight",
                    "Word Highlight",
                    "تتبع الكلمات"
                  )}
                  onClick={handleToggleWordHighlight}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer shrink-0",
                    wordHighlight
                      ? "border-blue-200 bg-blue-50 text-blue-700 dark:border-sky-400/50 dark:bg-sky-500/15 dark:text-sky-200"
                      : "border-slate-200/90 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 dark:border-white/15 dark:bg-white/5 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-white/10"
                  )}
                >
                  <Highlighter className="size-3 shrink-0" />
                  <span className="hidden sm:inline">
                    {label(
                      "podcasts.wordHighlight",
                      "Word Highlight",
                      "تتبع الكلمات"
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  data-testid="podcast-smart-select-btn"
                  aria-pressed={smartSelectActive}
                  aria-label={label(
                    "podcasts.selectPhrase",
                    "Select Phrase",
                    "تحديد عبارة"
                  )}
                  title={label(
                    "podcasts.selectPhrase",
                    "Select Phrase",
                    "تحديد عبارة"
                  )}
                  onClick={() => {
                    setSmartSelectActive((prev) => {
                      const next = !prev;
                      if (!next) setPhraseSelection(null);
                      return next;
                    });
                  }}
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer shrink-0",
                    smartSelectActive
                      ? "border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-400/50 dark:bg-sky-500/20 dark:text-sky-200"
                      : "border-slate-200/90 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 dark:border-white/15 dark:bg-white/5 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-white/10"
                  )}
                >
                  <Sparkles className="size-3 shrink-0" />
                  <span className="hidden sm:inline">
                    {label(
                      "podcasts.selectPhrase",
                      "Select Phrase",
                      "تحديد عبارة"
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  aria-pressed={autoScroll}
                  onClick={() => setAutoScroll((prev) => !prev)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer shrink-0",
                    autoScroll
                      ? "border-blue-200 bg-blue-50 text-blue-700 dark:border-sky-400/50 dark:bg-sky-500/15 dark:text-sky-200"
                      : "border-slate-200/90 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 dark:border-white/15 dark:bg-white/5 dark:text-zinc-400 dark:hover:text-zinc-200 dark:hover:bg-white/10"
                  )}
                >
                  {label("podcasts.autoScroll", "Auto-scroll", "تمرير تلقائي")}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenChange(false)}
                  aria-label={t("common.cancel")}
                  className="size-8 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-zinc-400 dark:hover:text-white dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-zinc-400/90 mt-1.5">
              {smartSelectActive
                ? label(
                    "podcasts.selectPhraseHint",
                    "Tap the first and last word in a line to look up a phrase.",
                    "اضغط على أول وآخر كلمة في السطر للبحث عن عبارة كاملة."
                  )
                : label(
                    "podcasts.tapWordHint",
                    "Tap any word to see its card & save it. Tap the timestamp to jump.",
                    "اضغط على أي كلمة لعرض بطاقتها وحفظها، واضغط على الوقت للانتقال."
                  )}
            </p>
          </SheetHeader>

          <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 space-y-2 bg-slate-50/45 dark:bg-transparent">
            {loading && (
              <div className="space-y-3 py-2" data-testid="podcast-script-loading">
                {Array.from({ length: 7 }).map((_, i) => (
                  <div key={i} className="space-y-1.5">
                    <Skeleton className="h-3 w-12 bg-muted dark:bg-white/10" />
                    <Skeleton className="h-5 w-full bg-muted dark:bg-white/10" />
                  </div>
                ))}
              </div>
            )}

            {!loading && loadFailed && (
              <p className="text-sm text-muted-foreground dark:text-zinc-400 text-center py-10">
                {t("podcasts.scriptEmpty")}
              </p>
            )}

            {!loading &&
              !loadFailed &&
              cues.map((cue, index) => {
                const isActive = index === activeIndex;
                const cueSelected =
                  smartSelectActive && phraseSelection?.cueId === cue.id;
                return (
                  <PodcastCueRow
                    key={cue.id}
                    cue={cue}
                    isActive={isActive}
                    activeWordIndex={
                      isActive && wordHighlight ? activeWordIndex : -1
                    }
                    wordHighlightEnabled={wordHighlight}
                    translatedAr={translations[cue.id]}
                    isTranslating={translatingCueId === cue.id}
                    smartSelectActive={smartSelectActive}
                    selectedStart={cueSelected ? phraseSelection.startIdx : -1}
                    selectedEnd={cueSelected ? phraseSelection.endIdx : -1}
                    activeCueRef={isActive ? activeCueRef : null}
                    jumpToLabel={label(
                      "podcasts.jumpToTime",
                      "Jump to {time}",
                      "الانتقال إلى {time}",
                      { time: formatPodcastClock(cue.startSec) }
                    )}
                    translateLineLabel={t("podcasts.translateLine")}
                    saveWordLabel={t("podcasts.saveWord")}
                    onSeek={onSeek}
                    onWordClick={handleWordClick}
                    onTranslateCue={(c) => void handleTranslateCue(c)}
                    onOpenSave={handleOpenSave}
                  />
                );
              })}
          </div>

          {smartSelectActive && selectedPhraseInfo && (
            <div
              data-testid="podcast-phrase-bar"
              className="shrink-0 border-t border-blue-200/80 bg-white/95 backdrop-blur-md shadow-[0_-8px_24px_-12px_rgba(37,99,235,0.15)] dark:border-sky-400/25 dark:bg-[#12131a] dark:shadow-none px-4 py-3 flex items-center justify-between gap-3"
            >
              <span
                dir="ltr"
                className="text-xs sm:text-sm font-semibold text-blue-950 dark:text-sky-100 truncate min-w-0 flex-1"
              >
                &ldquo;{selectedPhraseInfo.text}&rdquo;
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setPhraseSelection(null)}
                  className="text-muted-foreground hover:text-foreground hover:bg-muted dark:text-zinc-300 dark:hover:text-white dark:hover:bg-white/10 h-8 px-2.5 text-xs cursor-pointer"
                >
                  {label("podcasts.clearSelection", "Clear", "مسح")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  data-testid="podcast-translate-phrase-btn"
                  onClick={() => {
                    const { text, cueText } = selectedPhraseInfo;
                    setPhraseSelection(null);
                    triggerWordLookupWithAutoPause(text, cueText);
                  }}
                  className="bg-blue-600 hover:bg-blue-500 text-white h-8 px-3 text-xs font-semibold rounded-full cursor-pointer"
                >
                  {label(
                    "podcasts.translatePhrase",
                    "Look up phrase",
                    "ترجمة العبارة"
                  )}
                </Button>
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Sibling Word/Phrase Lookup Card Sheet (shared with /reading) */}
      <Sheet
        open={lookup.showTranslator}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            handleCloseLookup();
          }
        }}
      >
        <SheetContent
          side={isRTL ? "left" : "right"}
          dir={isRTL ? "rtl" : "ltr"}
          showCloseButton={false}
          data-testid="podcast-word-lookup-sheet"
          className="w-full sm:max-w-md bg-card p-6 flex flex-col justify-between gap-0 z-[60]"
        >
          <SheetHeader className="sr-only">
            <SheetTitle>
              {label("podcasts.wordLookupTitle", "Word lookup", "بطاقة الكلمة")}
            </SheetTitle>
            <SheetDescription>{lookup.lookupWord}</SheetDescription>
          </SheetHeader>

          <WordLookupCardContent
            lookupWord={lookup.lookupWord}
            lookupData={lookup.lookupData}
            loadingLookup={lookup.loadingLookup}
            savingCard={lookup.savingCard}
            isSavedInLibrary={lookup.isSavedInLibrary}
            errorMsg={lookup.errorMsg}
            authRequired={lookup.authRequired}
            onClose={handleCloseLookup}
            onAddToLibrary={lookup.handleAddToLibrary}
          />
        </SheetContent>
      </Sheet>

      <Dialog
        open={Boolean(saveDraft)}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSaveDraft(null);
        }}
      >
        <DialogContent
          dir={isRTL ? "rtl" : "ltr"}
          className="sm:max-w-md rounded-2xl"
        >
          <DialogHeader>
            <DialogTitle>{t("podcasts.saveModalTitle")}</DialogTitle>
            <DialogDescription className="sr-only">
              {t("podcasts.saveModalTitle")}
            </DialogDescription>
          </DialogHeader>

          {saveDraft && (
            <form onSubmit={handleSaveCard} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="podcast-chunk">{t("podcasts.chunkLabel")}</Label>
                <Input
                  id="podcast-chunk"
                  dir="ltr"
                  value={saveDraft.chunk}
                  onChange={(e) =>
                    setSaveDraft((prev) =>
                      prev ? { ...prev, chunk: e.target.value } : null
                    )
                  }
                  placeholder="e.g. plant a seed"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="podcast-meaning">
                  {t("podcasts.meaningEnLabel")}
                </Label>
                <Input
                  id="podcast-meaning"
                  dir="ltr"
                  value={saveDraft.meaning}
                  onChange={(e) =>
                    setSaveDraft((prev) =>
                      prev ? { ...prev, meaning: e.target.value } : null
                    )
                  }
                  placeholder="Short clear definition"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label>{t("podcasts.meaningArLabel")}</Label>
                <ArabicHint
                  meaningAr={saveDraft.meaningAr}
                  showToggleWhenEmpty
                  className="w-full"
                >
                  <Input
                    dir="rtl"
                    lang="ar"
                    value={saveDraft.meaningAr}
                    onChange={(e) =>
                      setSaveDraft((prev) =>
                        prev ? { ...prev, meaningAr: e.target.value } : null
                      )
                    }
                    placeholder="المعنى بالعربية"
                  />
                </ArabicHint>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="podcast-example">
                  {t("podcasts.exampleLabel")}
                </Label>
                <Input
                  id="podcast-example"
                  dir="ltr"
                  value={saveDraft.example}
                  onChange={(e) =>
                    setSaveDraft((prev) =>
                      prev ? { ...prev, example: e.target.value } : null
                    )
                  }
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setSaveDraft(null)}
                >
                  {t("common.cancel")}
                </Button>
                <Button type="submit" disabled={savingCard}>
                  {savingCard && (
                    <Loader2 className="size-4 animate-spin me-1.5" />
                  )}
                  {t("podcasts.saveCardBtn")}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
