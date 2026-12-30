"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Plus,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import {
  CAREER_UNITS_PER_TRACK,
  type CareerTopicLabel,
  type CareerTrackSummary,
  type CareerWordEntry,
} from "@/lib/career-units";
import {
  buildVocabUnitQuiz,
  formatVocabCardMeaning,
} from "@/lib/vocabulary-quiz";
import { createNewCardFields } from "@/lib/srs";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import { normalizeWordType } from "@/lib/word-type";
import { trackEvent } from "@/lib/analytics";
import { useTranslation } from "@/hooks/use-translation";
import { useSavedChunksLookup } from "@/hooks/use-saved-chunks-lookup";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { WordDetailModal } from "@/components/shared/word-detail-modal";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { CareerTrackIcon } from "@/components/career/career-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  FocusedCourseExam,
  type CourseExamQuestion,
  type CourseExamResult,
} from "@/components/tests/focused-course-exam";
import type { EssentialWord } from "@/types";
import { cn } from "@/lib/utils";

interface CareerUnitClientProps {
  track: CareerTrackSummary;
  unitNum: number;
  unitId: string;
  topic: CareerTopicLabel;
  words: CareerWordEntry[];
}

export function CareerUnitClient({
  track,
  unitNum,
  unitId,
  topic,
  words,
}: CareerUnitClientProps) {
  const { t, isRTL } = useTranslation();
  const { status: sessionStatus } = useSession();
  const isGuest = sessionStatus !== "authenticated";
  const isSessionLoading = sessionStatus === "loading";

  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [savingWordId, setSavingWordId] = useState<string | null>(null);
  const [savingBulk, setSavingBulk] = useState(false);
  const [examOpen, setExamOpen] = useState(false);
  const [unitPassed, setUnitPassed] = useState(false);
  const [localSavedKeys, setLocalSavedKeys] = useState<string[]>([]);

  const unitWordStrings = useMemo(
    () => (isSessionLoading ? [] : words.map((w) => w.word)),
    [isSessionLoading, words]
  );
  const { isSaved: isSavedInLookup, markAsSaved } = useSavedChunksLookup(
    unitWordStrings,
    isGuest
  );

  const localSavedSet = useMemo(
    () => new Set(localSavedKeys),
    [localSavedKeys]
  );

  const isWordSaved = (word: string) => {
    const key = normalizeChunkKey(word);
    return Boolean(key && (localSavedSet.has(key) || isSavedInLookup(word)));
  };

  // Load completion state once session resolves
  useEffect(() => {
    if (sessionStatus === "loading") return;
    let active = true;

    if (sessionStatus === "unauthenticated") {
      import("@/lib/db/guest-db")
        .then(async ({ getGuestDb }) => {
          const db = getGuestDb();
          const row =
            typeof db.guestLessonCompletions?.get === "function"
              ? await db.guestLessonCompletions.get(`CAREER_UNIT:${unitId}`)
              : null;
          if (active && row) {
            setUnitPassed(true);
          }
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }

    const controller = new AbortController();
    fetch(
      `/api/career/progress?trackSlug=${encodeURIComponent(track.topicSlug)}`,
      { signal: controller.signal }
    )
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ completedUnitIds?: string[] }>)
          : null
      )
      .then((json) => {
        if (!active || !json) return;
        if ((json.completedUnitIds ?? []).includes(unitId)) {
          setUnitPassed(true);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
      controller.abort();
    };
  }, [sessionStatus, track.topicSlug, unitId]);

  const savedCount = useMemo(
    () =>
      words.reduce(
        (sum, entry) => sum + (isWordSaved(entry.word) ? 1 : 0),
        0
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [words, localSavedSet, isSavedInLookup]
  );

  const remainingWords = useMemo(
    () => words.filter((entry) => !isWordSaved(entry.word)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [words, localSavedSet, isSavedInLookup]
  );

  const activeWord =
    selectedIndex !== null ? (words[selectedIndex] ?? null) : null;

  const quizQuestions: CourseExamQuestion[] = useMemo(
    () =>
      buildVocabUnitQuiz(words as unknown as EssentialWord[]).map((q) => ({
        id: q.id,
        questionEn: q.questionEn,
        questionAr: q.questionAr,
        options: q.options,
        correctIndex: q.correctIndex,
        explanationEn: q.explanationEn,
        explanationAr: q.explanationAr,
      })),
    [words]
  );

  const handleSaveWord = async (entry: CareerWordEntry) => {
    const key = normalizeChunkKey(entry.word);
    if (isSessionLoading || !key || isWordSaved(entry.word) || savingWordId) {
      return;
    }

    setSavingWordId(entry.id);
    const meaning = formatVocabCardMeaning(entry.meaning_clean);
    const meaningAr = entry.meaningAr?.trim() || null;

    try {
      if (isGuest) {
        const { getGuestDb, generateGuestId } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        const allCards =
          typeof db.guestCards.toArray === "function"
            ? await db.guestCards.toArray()
            : [];
        const alreadyExists = allCards.some(
          (card) => normalizeChunkKey(card.chunk) === key
        );

        if (!alreadyExists) {
          const now = new Date().toISOString();
          const baseSrs = createNewCardFields();
          await db.guestCards.add({
            id: generateGuestId(),
            chunk: entry.word,
            ipa: entry.ipa || undefined,
            meaning,
            meaningAr,
            example: entry.example_clean || undefined,
            category: track.categoryName,
            wordType: normalizeWordType(entry.wordType),
            tense: "N/A",
            conclusions: undefined,
            language: "en-US",
            imageRef: undefined,
            imageUrl: undefined,
            audioUrl: undefined,
            fsrsState: baseSrs.fsrsState,
            stability: baseSrs.stability,
            difficulty: baseSrs.difficulty,
            elapsedDays: baseSrs.elapsedDays,
            scheduledDays: baseSrs.scheduledDays,
            reps: baseSrs.reps,
            lapses: baseSrs.lapses,
            learningSteps: baseSrs.learningSteps,
            due: baseSrs.due.toISOString(),
            lastReview: null,
            createdAt: now,
            updatedAt: now,
          });
          window.dispatchEvent(
            new CustomEvent("chunkmaster-due-changed", { detail: { delta: 1 } })
          );
          toast.success(t("vocabulary.savedToFsrs"));
        } else {
          toast.info(t("vocabulary.alreadyInFsrs"));
        }

        setLocalSavedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
        markAsSaved(entry.word);
        return;
      }

      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chunk: entry.word,
          ipa: entry.ipa || null,
          meaning,
          meaningAr,
          example: entry.example_clean || null,
          category: track.categoryName,
          wordType: normalizeWordType(entry.wordType),
          tense: "N/A",
          language: "en-US",
        }),
      });

      if (!res.ok) {
        throw new Error(t("cards.saveError"));
      }

      const data = (await res.json().catch(() => ({}))) as {
        alreadyExists?: boolean;
      };

      if (res.status === 201 && !data.alreadyExists) {
        window.dispatchEvent(
          new CustomEvent("chunkmaster-due-changed", { detail: { delta: 1 } })
        );
        toast.success(t("vocabulary.savedToFsrs"));
      } else {
        toast.info(t("vocabulary.alreadyInFsrs"));
      }

      setLocalSavedKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
      markAsSaved(entry.word);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("cards.saveError"));
    } finally {
      setSavingWordId(null);
    }
  };

  const handleSaveRemainingBulk = async () => {
    if (isSessionLoading || remainingWords.length === 0 || savingBulk) return;
    setSavingBulk(true);

    try {
      if (isGuest) {
        const { getGuestDb, generateGuestId } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        const existingCards =
          typeof db.guestCards.toArray === "function"
            ? await db.guestCards.toArray()
            : [];
        const seenKeys = new Set(
          existingCards.map((c) => normalizeChunkKey(c.chunk)).filter(Boolean)
        );

        const toInsert: CareerWordEntry[] = [];
        for (const w of remainingWords) {
          const wordKey = normalizeChunkKey(w.word);
          if (!wordKey || seenKeys.has(wordKey)) continue;
          seenKeys.add(wordKey);
          toInsert.push(w);
        }

        if (toInsert.length > 0) {
          const now = new Date().toISOString();
          const baseSrs = createNewCardFields();
          await db.guestCards.bulkAdd(
            toInsert.map((entry) => ({
              id: generateGuestId(),
              chunk: entry.word,
              ipa: entry.ipa || undefined,
              meaning: formatVocabCardMeaning(entry.meaning_clean),
              meaningAr: entry.meaningAr?.trim() || null,
              example: entry.example_clean || undefined,
              category: track.categoryName,
              wordType: normalizeWordType(entry.wordType),
              tense: "N/A",
              conclusions: undefined,
              language: "en-US",
              imageRef: undefined,
              imageUrl: undefined,
              audioUrl: undefined,
              fsrsState: baseSrs.fsrsState,
              stability: baseSrs.stability,
              difficulty: baseSrs.difficulty,
              elapsedDays: baseSrs.elapsedDays,
              scheduledDays: baseSrs.scheduledDays,
              reps: baseSrs.reps,
              lapses: baseSrs.lapses,
              learningSteps: baseSrs.learningSteps,
              due: baseSrs.due.toISOString(),
              lastReview: null,
              createdAt: now,
              updatedAt: now,
            }))
          );
          window.dispatchEvent(
            new CustomEvent("chunkmaster-due-changed", {
              detail: { delta: toInsert.length },
            })
          );
        }

        const newlyAddedKeys = remainingWords
          .map((w) => normalizeChunkKey(w.word))
          .filter(Boolean);
        setLocalSavedKeys((prev) =>
          Array.from(new Set([...prev, ...newlyAddedKeys]))
        );
        for (const w of remainingWords) {
          markAsSaved(w.word);
        }
        toast.success(
          t("vocabulary.remainingSaved", { count: toInsert.length })
        );
        return;
      }

      const payloadCards = remainingWords.slice(0, 30).map((entry) => ({
        chunk: entry.word,
        ipa: entry.ipa || null,
        meaning: formatVocabCardMeaning(entry.meaning_clean),
        meaningAr: entry.meaningAr?.trim() || null,
        example: entry.example_clean || null,
        category: track.categoryName,
        wordType: normalizeWordType(entry.wordType),
        tense: "N/A",
        language: "en-US",
      }));

      const res = await fetch("/api/cards/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cards: payloadCards }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        addedCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || t("cards.saveError"));
      }

      const addedCount = json.addedCount ?? 0;
      if (addedCount > 0) {
        window.dispatchEvent(
          new CustomEvent("chunkmaster-due-changed", {
            detail: { delta: addedCount },
          })
        );
      }

      const allAttemptedKeys = payloadCards
        .map((c) => normalizeChunkKey(c.chunk))
        .filter(Boolean);
      setLocalSavedKeys((prev) =>
        Array.from(new Set([...prev, ...allAttemptedKeys]))
      );
      for (const c of payloadCards) {
        markAsSaved(c.chunk);
      }
      toast.success(t("vocabulary.remainingSaved", { count: addedCount }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("cards.saveError"));
    } finally {
      setSavingBulk(false);
    }
  };

  const handleExamComplete = (result: CourseExamResult) => {
    if (!result.passed) return;

    void (async () => {
      try {
        if (isGuest) {
          const { getGuestDb } = await import("@/lib/db/guest-db");
          const db = getGuestDb();
          if (typeof db.guestLessonCompletions?.put === "function") {
            const nowIso = new Date().toISOString();
            const existing =
              typeof db.guestLessonCompletions.get === "function"
                ? await db.guestLessonCompletions.get(`CAREER_UNIT:${unitId}`)
                : undefined;
            const preservedScore = Math.max(
              typeof existing?.score === "number" ? existing.score : 0,
              result.score
            );
            await db.guestLessonCompletions.put({
              id: `CAREER_UNIT:${unitId}`,
              contentType: "CAREER_UNIT",
              contentId: unitId,
              level: "CAREER",
              score: preservedScore,
              completedAt: existing?.completedAt ?? nowIso,
              updatedAt: nowIso,
            });
          }
          setUnitPassed(true);
          trackEvent("lesson_completed_100", {
            contentType: "CAREER_UNIT",
            contentId: unitId,
            level: "CAREER",
            isGuest: true,
          });
          toast.success(t("career.unitCompletedToast"));
          return;
        }

        const res = await fetch("/api/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contentType: "CAREER_UNIT",
            contentId: unitId,
            score: result.score,
          }),
        });
        if (!res.ok) {
          toast.error(t("common.actionFailed"));
          return;
        }
        const json = (await res.json().catch(() => ({}))) as {
          xpAwarded?: number;
        };
        setUnitPassed(true);
        trackEvent("lesson_completed_100", {
          contentType: "CAREER_UNIT",
          contentId: unitId,
          level: "CAREER",
          isGuest: false,
        });
        toast.success(
          (json.xpAwarded ?? 0) > 0
            ? `${t("career.unitCompletedToast")} (+${json.xpAwarded} XP)`
            : t("career.unitCompletedToast")
        );
      } catch {
        toast.error(t("common.actionFailed"));
      }
    })();
  };

  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const PrevIcon = isRTL ? ArrowRight : ArrowLeft;
  const NextIcon = isRTL ? ArrowLeft : ArrowRight;
  const trackTitle = isRTL ? track.titleAr : track.title;
  const topicTitle = isRTL ? topic.ar : topic.en;

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 font-outfit">
      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground text-xs font-semibold gap-1.5 px-0"
        >
          <Link prefetch={false} href={`/journey/${track.topicSlug}`}>
            <BackIcon className="size-4" />
            <span>{t("career.backToTrackUnits", { track: trackTitle })}</span>
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          {unitNum > 1 && (
            <Button asChild variant="outline" size="sm" className="h-8 text-xs rounded-lg gap-1">
              <Link prefetch={false} href={`/journey/${track.topicSlug}/${unitNum - 1}`}>
                <PrevIcon className="size-3.5" />
                <span>{t("vocabulary.prevUnit")}</span>
              </Link>
            </Button>
          )}
          {unitNum < CAREER_UNITS_PER_TRACK && (
            <Button asChild variant="outline" size="sm" className="h-8 text-xs rounded-lg gap-1">
              <Link prefetch={false} href={`/journey/${track.topicSlug}/${unitNum + 1}`}>
                <span>{t("vocabulary.nextUnit")}</span>
                <NextIcon className="size-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Unit Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/50 pb-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <CareerTrackIcon
            iconName={track.iconName}
            trackSlug={track.topicSlug}
            className="size-12 rounded-2xl shadow-md mt-0.5"
          />
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/25 text-xs font-bold">
                {trackTitle}
              </Badge>
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                {t("career.unitProgressLabel", {
                  unit: unitNum,
                  total: CAREER_UNITS_PER_TRACK,
                })}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground leading-tight">
              {topicTitle}
            </h1>
            <p className="text-xs text-muted-foreground">
              {t("career.tapWordHint")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {unitPassed && (
            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold gap-1">
              <CheckCircle2 className="size-3.5" />
              <span>100% ✓</span>
            </Badge>
          )}
          <Badge variant="secondary" className="text-xs font-bold tabular-nums">
            <bdi dir="ltr">{savedCount} / {words.length} FSRS</bdi>
          </Badge>
        </div>
      </div>

      {/* Compact Word-Under-Word List with Quick + Save */}
      <Card className="border border-border/60 bg-card rounded-2xl overflow-hidden shadow-sm">
        <div className="divide-y divide-border/50">
          {words.map((entry, idx) => {
            const saved = isWordSaved(entry.word);
            const isSavingThis = savingWordId === entry.id;

            return (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-muted/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setSelectedIndex(idx)}
                  className="flex-1 min-w-0 flex items-center gap-3 px-1 py-1 text-start cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <span className="w-6 text-xs font-bold text-muted-foreground tabular-nums shrink-0">
                    #{idx + 1}
                  </span>
                  <span
                    dir="ltr"
                    className="text-base font-bold text-foreground truncate"
                  >
                    {entry.word}
                  </span>
                  <WordTypeBadge
                    wordType={entry.wordType}
                    size="xs"
                    locale={isRTL ? "ar" : "en"}
                  />
                  {saved && (
                    <Badge className="hidden sm:inline-flex bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-[10px] font-bold gap-1 shrink-0">
                      <CheckCircle2 className="size-3" />
                      <span>FSRS</span>
                    </Badge>
                  )}
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  <ListenAccentButton
                    text={entry.word}
                    variant="ghost"
                    size="icon"
                    ariaLabel={`${t("study.listen")} ${entry.word}`}
                    className="size-8 rounded-lg cursor-pointer"
                  >
                    <Volume2 className="size-4 text-blue-600 dark:text-blue-400" />
                  </ListenAccentButton>

                  <Button
                    type="button"
                    variant={saved ? "ghost" : "outline"}
                    size="icon"
                    disabled={saved || isSavingThis || isSessionLoading}
                    aria-label={
                      saved
                        ? `${entry.word} — ${t("vocabulary.savedToFsrs")}`
                        : `${t("vocabulary.saveToFsrs")}: ${entry.word}`
                    }
                    data-testid={`quick-save-${entry.id}`}
                    onClick={() => void handleSaveWord(entry)}
                    className={cn(
                      "size-8 rounded-lg cursor-pointer",
                      saved
                        ? "text-emerald-600 dark:text-emerald-400 opacity-100"
                        : "hover:bg-blue-500/10 hover:text-blue-600 dark:hover:text-sky-400 hover:border-blue-500/35"
                    )}
                  >
                    {isSavingThis ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : saved ? (
                      <BookmarkCheck className="size-4" />
                    ) : (
                      <Plus className="size-4" />
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Bottom Unit Test Card */}
      <Card className="border border-blue-500/25 bg-blue-500/5 rounded-2xl shadow-sm">
        <CardContent className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="size-4.5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-extrabold text-foreground">
                {t("career.unitTestTitle")}
              </h2>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t("career.unitTestDesc")}
            </p>
          </div>

          <Button
            type="button"
            onClick={() => setExamOpen(true)}
            className="h-11 px-6 rounded-xl bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs shrink-0 cursor-pointer"
          >
            {t("vocabulary.startUnitTest")}
          </Button>
        </CardContent>
      </Card>

      {/* Shared Word Detail Modal */}
      {activeWord && selectedIndex !== null && (
        <WordDetailModal
          open
          onOpenChange={(open) => {
            if (!open) setSelectedIndex(null);
          }}
          word={activeWord.word}
          ipa={activeWord.ipa}
          meaning={formatVocabCardMeaning(activeWord.meaning_clean)}
          meaningAr={activeWord.meaningAr}
          example={activeWord.example_clean}
          wordType={activeWord.wordType}
          index={selectedIndex}
          total={words.length}
          topBadge={
            <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/25 text-[11px] font-bold">
              {trackTitle}
            </Badge>
          }
          canPrev={selectedIndex > 0}
          canNext={selectedIndex < words.length - 1}
          onPrev={() =>
            setSelectedIndex((prev) =>
              prev !== null ? Math.max(0, prev - 1) : 0
            )
          }
          onNext={() =>
            setSelectedIndex((prev) =>
              prev !== null ? Math.min(words.length - 1, prev + 1) : 0
            )
          }
          footerActions={
            <Button
              type="button"
              disabled={
                isWordSaved(activeWord.word) ||
                savingWordId === activeWord.id ||
                isSessionLoading
              }
              onClick={() => void handleSaveWord(activeWord)}
              className="h-9 rounded-xl bg-blue-600 text-white hover:bg-blue-500 text-xs font-bold gap-1.5 cursor-pointer"
            >
              {savingWordId === activeWord.id ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : isWordSaved(activeWord.word) ? (
                <BookmarkCheck className="size-3.5" />
              ) : (
                <BookmarkPlus className="size-3.5" />
              )}
              <span>
                {isWordSaved(activeWord.word)
                  ? t("vocabulary.savedToFsrs")
                  : t("vocabulary.saveToFsrs")}
              </span>
            </Button>
          }
        />
      )}

      {/* Full-Focus Unit Quiz Overlay */}
      {examOpen && (
        <FocusedCourseExam
          title={t("career.unitTestOverlayTitle", {
            track: trackTitle,
            unit: unitNum,
          })}
          questions={quizQuestions}
          passingScore={80}
          onComplete={handleExamComplete}
          onClose={() => setExamOpen(false)}
          renderPostResultActions={(result) =>
            result.passed && remainingWords.length > 0 ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
                <p className="text-xs text-foreground font-medium">
                  {t("vocabulary.saveRemainingDesc", {
                    count: remainingWords.length,
                  })}
                </p>
                <Button
                  type="button"
                  size="sm"
                  disabled={savingBulk || isSessionLoading}
                  onClick={() => void handleSaveRemainingBulk()}
                  className="h-9 rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 text-xs font-bold gap-1.5 shrink-0 cursor-pointer"
                >
                  {savingBulk ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <BookmarkPlus className="size-3.5" />
                  )}
                  <span>
                    {t("vocabulary.saveRemainingBtn", {
                      count: remainingWords.length,
                    })}
                  </span>
                </Button>
              </div>
            ) : null
          }
        />
      )}
    </div>
  );
}
