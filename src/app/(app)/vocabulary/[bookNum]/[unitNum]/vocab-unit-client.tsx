"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import {
  buildVocabUnitId,
  type CurriculumLevel,
  type EssentialBookNumber,
} from "@/data/curriculum-levels";
import {
  countEssentialBookCardsFromCategories,
  mergeUserCompletions,
} from "@/lib/completions-merge";
import type { EssentialMainWord } from "@/types/vocabulary";
import {
  buildVocabUnitQuiz,
  formatVocabCardMeaning,
  getVocabUnitCategory,
} from "@/lib/vocabulary-quiz";
import { createNewCardFields } from "@/lib/srs";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { trackEvent } from "@/lib/analytics";
import { useTranslation } from "@/hooks/use-translation";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import { normalizeWordType } from "@/lib/word-type";
import { WordDetailModal } from "@/components/shared/word-detail-modal";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  FocusedCourseExam,
  type CourseExamQuestion,
  type CourseExamResult,
} from "@/components/tests/focused-course-exam";

interface VocabUnitClientProps {
  bookNum: EssentialBookNumber;
  unitNum: number;
  level: CurriculumLevel;
  words: EssentialMainWord[];
  initialSavedChunks: string[];
  initialCompleted?: boolean;
  isGuest: boolean;
}

export function VocabUnitClient({
  bookNum,
  unitNum,
  level,
  words,
  initialSavedChunks,
  initialCompleted = false,
  isGuest,
}: VocabUnitClientProps) {
  const { t, isRTL } = useTranslation();
  const [savedChunks, setSavedChunks] = useState<string[]>(initialSavedChunks);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [savingWordId, setSavingWordId] = useState<string | null>(null);
  const [savingBulk, setSavingBulk] = useState(false);
  const [examOpen, setExamOpen] = useState(false);
  const [unitPassed, setUnitPassed] = useState(initialCompleted);
  const [prevInitialCompleted, setPrevInitialCompleted] = useState(initialCompleted);
  if (initialCompleted !== prevInitialCompleted) {
    setPrevInitialCompleted(initialCompleted);
    setUnitPassed(initialCompleted);
  }

  const unitCategory = useMemo(() => getVocabUnitCategory(bookNum), [bookNum]);
  const unitId = useMemo(
    () => buildVocabUnitId(bookNum, unitNum),
    [bookNum, unitNum]
  );

  const savedSet = useMemo(
    () => new Set(savedChunks.map((c) => normalizeChunkKey(c)).filter(Boolean)),
    [savedChunks]
  );

  // Sync guest Dexie saved cards on mount
  useEffect(() => {
    if (!isGuest) return;
    let active = true;
    import("@/lib/db/guest-db")
      .then(async ({ getGuestDb }) => {
        const db = getGuestDb();
        const unitWordsLower = new Set(
          words.map((w) => normalizeChunkKey(w.word)).filter(Boolean)
        );
        const candidateCards =
          typeof db.guestCards.toArray === "function"
            ? await db.guestCards.toArray()
            : [];
        if (!active) return;
        const matched = candidateCards
          .map((c) => normalizeChunkKey(c.chunk))
          .filter((chunk) => unitWordsLower.has(chunk));
        setSavedChunks(Array.from(new Set(matched)));

        const completionsTable = (
          db as unknown as {
            guestLessonCompletions?: {
              get: (id: string) => Promise<unknown>;
              toArray?: () => Promise<
                Array<{
                  contentType: "VOCAB_UNIT" | "SHADOWING" | "LISTENING";
                  contentId: string;
                  level: CurriculumLevel;
                  score?: number | null;
                  completedAt: string;
                }>
              >;
            };
          }
        ).guestLessonCompletions;

        const maybeJourneyTable = (
          db as unknown as {
            guestJourneyProgress?: {
              toArray: () => Promise<
                Array<{ level: string; progress: number }>
              >;
            };
          }
        ).guestJourneyProgress;

        const foundCompletion =
          completionsTable && typeof completionsTable.get === "function"
            ? await completionsTable.get(`VOCAB_UNIT:${unitId}`)
            : null;
        if (active && foundCompletion) {
          setUnitPassed(true);
          return;
        }

        if (maybeJourneyTable && typeof maybeJourneyTable.toArray === "function") {
          const [journeyRows, allGuestCards] = await Promise.all([
            maybeJourneyTable.toArray(),
            typeof db.guestCards.toArray === "function"
              ? db.guestCards.toArray()
              : Promise.resolve([]),
          ]);
          const { bookCardCounts, cefrCardCounts } =
            countEssentialBookCardsFromCategories(
              allGuestCards.map((c) => ({ category: c.category }))
            );
          const { completions } = mergeUserCompletions([], [], {
            journeyProgress: journeyRows,
            bookCardCounts,
            cefrCardCounts,
          });
          if (
            active &&
            completions.some(
              (c) => c.contentType === "VOCAB_UNIT" && c.contentId === unitId
            )
          ) {
            setUnitPassed(true);
          }
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isGuest, words, unitId]);

  const activeWord =
    selectedIndex !== null ? (words[selectedIndex] ?? null) : null;

  const remainingWords = useMemo(
    () => words.filter((w) => !savedSet.has(normalizeChunkKey(w.word))),
    [words, savedSet]
  );

  const quizQuestions: CourseExamQuestion[] = useMemo(
    () =>
      buildVocabUnitQuiz(words).map((q) => ({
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

  const handleSaveWord = async (entry: EssentialMainWord) => {
    const key = normalizeChunkKey(entry.word);
    if (!key || savedSet.has(key) || savingWordId) return;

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
        const existingMatch = allCards.find(
          (c) => normalizeChunkKey(c.chunk) === key
        );
        const alreadyExists = Boolean(existingMatch);

        if (!alreadyExists) {
          const now = new Date().toISOString();
          const baseSrs = createNewCardFields();
          await db.guestCards.add({
            id: generateGuestId(),
            chunk: entry.word,
            ipa: entry.ipa ?? undefined,
            meaning,
            meaningAr,
            example: entry.example_clean || undefined,
            category: unitCategory,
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

        setSavedChunks((prev) =>
          prev.includes(key) ? prev : [...prev, key]
        );
        return;
      }

      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chunk: entry.word,
          ipa: entry.ipa ?? null,
          meaning,
          meaningAr,
          example: entry.example_clean || null,
          category: unitCategory,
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
      setSavedChunks((prev) =>
        prev.includes(key) ? prev : [...prev, key]
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("cards.saveError"));
    } finally {
      setSavingWordId(null);
    }
  };

  const handleSaveRemainingBulk = async () => {
    if (remainingWords.length === 0 || savingBulk) return;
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

        const toInsert: EssentialMainWord[] = [];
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
              ipa: entry.ipa ?? undefined,
              meaning: formatVocabCardMeaning(entry.meaning_clean),
              meaningAr: entry.meaningAr?.trim() || null,
              example: entry.example_clean || undefined,
              category: unitCategory,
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

        const newlyAdded = remainingWords
          .map((w) => normalizeChunkKey(w.word))
          .filter(Boolean);
        setSavedChunks((prev) => Array.from(new Set([...prev, ...newlyAdded])));
        toast.success(
          t("vocabulary.remainingSaved", { count: toInsert.length })
        );
        return;
      }

      const payloadCards = remainingWords.slice(0, 30).map((entry) => ({
        chunk: entry.word,
        ipa: entry.ipa ?? null,
        meaning: formatVocabCardMeaning(entry.meaning_clean),
        meaningAr: entry.meaningAr?.trim() || null,
        example: entry.example_clean || null,
        category: unitCategory,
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

      const allAttempted = payloadCards
        .map((c) => normalizeChunkKey(c.chunk))
        .filter(Boolean);
      setSavedChunks((prev) => Array.from(new Set([...prev, ...allAttempted])));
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
          const completionsTable = db.guestLessonCompletions;
          if (completionsTable && typeof completionsTable.put === "function") {
            const nowIso = new Date().toISOString();
            const existing =
              typeof completionsTable.get === "function"
                ? await completionsTable.get(`VOCAB_UNIT:${unitId}`)
                : undefined;
            const preservedScore = Math.max(
              typeof existing?.score === "number" ? existing.score : 0,
              result.score
            );
            await completionsTable.put({
              id: `VOCAB_UNIT:${unitId}`,
              contentType: "VOCAB_UNIT",
              contentId: unitId,
              level,
              score: preservedScore,
              completedAt: existing?.completedAt ?? nowIso,
              updatedAt: nowIso,
            });
          }
          setUnitPassed(true);
          trackEvent("vocab_unit_completed", {
            unitId,
            bookNum,
            score: result.score,
          });
          trackEvent("lesson_completed_100", {
            contentType: "VOCAB_UNIT",
            contentId: unitId,
            level,
            isGuest: true,
          });
          toast.success(t("vocabulary.unitCompletedToast"));
          return;
        }

        const res = await fetch("/api/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contentType: "VOCAB_UNIT",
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
        trackEvent("vocab_unit_completed", {
          unitId,
          bookNum,
          score: result.score,
        });
        trackEvent("lesson_completed_100", {
          contentType: "VOCAB_UNIT",
          contentId: unitId,
          level,
          isGuest: false,
        });
        toast.success(
          (json.xpAwarded ?? 0) > 0
            ? `${t("vocabulary.unitCompletedToast")} (+${json.xpAwarded} XP)`
            : t("vocabulary.unitCompletedToast")
        );
      } catch {
        toast.error(t("common.actionFailed"));
      }
    })();
  };

  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const PrevIcon = isRTL ? ArrowRight : ArrowLeft;
  const NextIcon = isRTL ? ArrowLeft : ArrowRight;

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
          <Link prefetch={false} href={`/vocabulary?level=${level}`}>
            <BackIcon className="size-4" />
            <span>{t("vocabulary.backToUnits")}</span>
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          {unitNum > 1 && (
            <Button asChild variant="outline" size="sm" className="h-8 text-xs rounded-lg gap-1">
              <Link prefetch={false} href={`/vocabulary/${bookNum}/${unitNum - 1}`}>
                <PrevIcon className="size-3.5" />
                <span>{t("vocabulary.prevUnit")}</span>
              </Link>
            </Button>
          )}
          {unitNum < 30 && (
            <Button asChild variant="outline" size="sm" className="h-8 text-xs rounded-lg gap-1">
              <Link prefetch={false} href={`/vocabulary/${bookNum}/${unitNum + 1}`}>
                <span>{t("vocabulary.nextUnit")}</span>
                <NextIcon className="size-3.5" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Unit Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/25 text-xs font-bold">
              {level}
            </Badge>
            <span className="text-xs font-semibold text-muted-foreground">
              {t("vocabulary.bookLabel", { book: bookNum })}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground">
            {t("vocabulary.unitTitle", { book: bookNum, unit: unitNum })}
          </h1>
          <p className="text-xs text-muted-foreground">
            {t("vocabulary.tapWordHint")}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {unitPassed && (
            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold gap-1">
              <CheckCircle2 className="size-3.5" />
              <span>100% ✓</span>
            </Badge>
          )}
          <Badge variant="secondary" className="text-xs font-bold tabular-nums">
            <bdi dir="ltr">{savedSet.size} / {words.length} FSRS</bdi>
          </Badge>
        </div>
      </div>

      {/* Compact Word-Under-Word List */}
      <Card className="border border-border/60 bg-card rounded-2xl overflow-hidden shadow-sm">
        <div className="divide-y divide-border/50">
          {words.map((entry, idx) => {
            const isSaved = savedSet.has(normalizeChunkKey(entry.word));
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
                  {isSaved && (
                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-[10px] font-bold gap-1 shrink-0">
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
                {t("vocabulary.unitTestTitle")}
              </h2>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t("vocabulary.unitTestDesc")}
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

      {/* Word Detail Modal */}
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
              {level}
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
                savedSet.has(normalizeChunkKey(activeWord.word)) ||
                savingWordId === activeWord.id
              }
              onClick={() => void handleSaveWord(activeWord)}
              className="h-9 rounded-xl bg-blue-600 text-white hover:bg-blue-500 text-xs font-bold gap-1.5 cursor-pointer"
            >
              {savingWordId === activeWord.id ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : savedSet.has(normalizeChunkKey(activeWord.word)) ? (
                <BookmarkCheck className="size-3.5" />
              ) : (
                <BookmarkPlus className="size-3.5" />
              )}
              <span>
                {savedSet.has(normalizeChunkKey(activeWord.word))
                  ? t("vocabulary.savedToFsrs")
                  : t("vocabulary.saveToFsrs")}
              </span>
            </Button>
          }
        />
      )}

      {/* Dedicated Full-Focus Unit Quiz Overlay */}
      {examOpen && (
        <FocusedCourseExam
          title={t("vocabulary.unitTestOverlayTitle", {
            book: bookNum,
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
                  disabled={savingBulk}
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
