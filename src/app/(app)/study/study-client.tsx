"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useStudySession, type StudyDataAdapter } from "@/hooks/use-study-session";
import { Button } from "@/components/ui/button";
import { AchievementModal } from "@/components/shared/achievement-modal";
import type { Achievement } from "@/components/shared/achievement-modal";
import { Progress } from "@/components/ui/progress";
import { ContextModal } from "@/components/shared/context-modal";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CANONICAL_WORD_TYPES,
  formatWordTypeOptionLabel,
  normalizeWordType,
} from "@/lib/word-type";
import { X, Undo2, Loader2 } from "lucide-react";
import { RATING_AGAIN, RATING_HARD, RATING_GOOD, RATING_EASY, getAllIntervalLabels, calculateNextReview, type Rating } from "@/lib/srs";
import { normalizeSpellingAnswer } from "@/lib/study-utils";
import { useTranslation } from "@/hooks/use-translation";
import { AiTutorModal } from "@/components/shared/ai-tutor-modal";

import { StudySetupScreen } from "./components/study-setup-screen";
import { StudyDoneScreen } from "./components/study-done-screen";
import { StudyFlashcard } from "./components/study-flashcard";

import type { StudyMode } from "@/types";

interface CategoryInfo {
  name: string;
  total: number;
  due: number;
}

interface StudyClientProps {
  isGuest?: boolean;
  categories?: CategoryInfo[];
  totalCards?: number;
  dueCards?: number;
  rescueCards?: number;
}

function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}

export function StudyClient({
  isGuest = false,
  categories: initialCategories = [],
  totalCards: initialTotalCards = 0,
  dueCards: initialDueCards = 0,
  rescueCards: initialRescueCards = 0,
}: StudyClientProps) {
  const { t, isRTL } = useTranslation();

  const adapter = useMemo<StudyDataAdapter>(() => {
    if (isGuest) {
      return {
        loadCategories: async () => {
          const { getGuestDb } = await import("@/lib/db/guest-db");
          const db = getGuestDb();
          const allCards = await db.guestCards.toArray();
          const now = new Date();

          let total = 0;
          let due = 0;
          let rescue = 0;
          const catMap: Record<string, { total: number; due: number }> = {};

          for (const c of allCards) {
            total++;
            const isDue = new Date(c.due) <= now;
            if (isDue) due++;
            if (c.lapses > 0 || c.difficulty >= 7 || (c.reps > 0 && c.stability < 10)) {
              rescue++;
            }

            if (c.category) {
              if (!catMap[c.category]) {
                catMap[c.category] = { total: 0, due: 0 };
              }
              catMap[c.category].total++;
              if (isDue) catMap[c.category].due++;
            }
          }

          const sortedCats = Object.keys(catMap)
            .sort()
            .map((name) => ({
              name,
              total: catMap[name].total,
              due: catMap[name].due,
            }));

          return {
            categories: sortedCats,
            total,
            due,
            rescue,
          };
        },
        fetchCards: async (config) => {
          const { getGuestDb } = await import("@/lib/db/guest-db");
          const db = getGuestDb();

          const now = new Date();
          const query = db.guestCards.toCollection();
          const allCards = await query.toArray();

          const filtered = allCards.filter((c) => {
            if (config.mode === "due" && new Date(c.due) > now) return false;
            if (
              config.mode === "rescue" &&
              !(c.lapses > 0 || c.difficulty >= 7 || (c.reps > 0 && c.stability < 10))
            ) {
              return false;
            }
            if (config.category !== "All" && c.category !== config.category) return false;
            if (config.wordType !== "All" && c.wordType !== config.wordType) return false;
            return true;
          });

          const limit = config.sessionLimit ?? 0;
          return limit > 0 ? filtered.slice(0, limit) : filtered;
        },
        submitReview: async (card, rating, context) => {
          if (context.mode === "all") {
            return { card };
          }

          const { getGuestDb } = await import("@/lib/db/guest-db");
          const db = getGuestDb();
          const isCorrect = rating >= RATING_HARD;
          const durationMinutes = context.durationMinutes ?? 0.05;
          const next = calculateNextReview(
            {
              fsrsState: card.fsrsState,
              stability: card.stability,
              difficulty: card.difficulty,
              elapsedDays: card.elapsedDays,
              scheduledDays: card.scheduledDays,
              reps: card.reps,
              lapses: card.lapses,
              learningSteps: card.learningSteps,
              due: new Date(card.due),
              lastReview: card.lastReview ? new Date(card.lastReview) : null,
            },
            rating as Rating
          );
          const updatedFields = {
            fsrsState: next.card.fsrsState,
            stability: next.card.stability,
            difficulty: next.card.difficulty,
            elapsedDays: next.card.elapsedDays,
            scheduledDays: next.card.scheduledDays,
            reps: next.card.reps,
            lapses: next.card.lapses,
            learningSteps: next.card.learningSteps,
            due: next.card.due.toISOString(),
            lastReview: next.card.lastReview ? next.card.lastReview.toISOString() : null,
            updatedAt: new Date().toISOString(),
          };
          await db.guestCards.update(card.id, updatedFields);

          // Update daily stats
          const today = todayStr();
          const existing = await db.guestStats.get(today);
          if (existing) {
            await db.guestStats.update(today, {
              cardsStudied: existing.cardsStudied + 1,
              correctCount: existing.correctCount + (isCorrect ? 1 : 0),
              sessionMinutes: Number(((existing.sessionMinutes || 0) + durationMinutes).toFixed(3)),
            });
          } else {
            await db.guestStats.put({
              date: today,
              cardsStudied: 1,
              correctCount: isCorrect ? 1 : 0,
              sessionMinutes: durationMinutes,
            });
          }
          return { card: { ...card, ...updatedFields } };
        },
        undoReview: async ({ card, wasCorrect, durationMinutes }) => {
          const { getGuestDb } = await import("@/lib/db/guest-db");
          const db = getGuestDb();
          await db.guestCards.update(card.id, {
            fsrsState: card.fsrsState,
            stability: card.stability,
            difficulty: card.difficulty,
            elapsedDays: card.elapsedDays,
            scheduledDays: card.scheduledDays,
            reps: card.reps,
            lapses: card.lapses,
            learningSteps: card.learningSteps,
            due: typeof card.due === "string" ? card.due : card.due.toISOString(),
            lastReview: card.lastReview
              ? typeof card.lastReview === "string"
                ? card.lastReview
                : card.lastReview.toISOString()
              : null,
            updatedAt: new Date().toISOString(),
          });

          const today = todayStr();
          const existing = await db.guestStats.get(today);
          if (existing) {
            await db.guestStats.update(today, {
              cardsStudied: Math.max(0, existing.cardsStudied - 1),
              correctCount: Math.max(0, existing.correctCount - (wasCorrect ? 1 : 0)),
              sessionMinutes: Math.max(0, Number(((existing.sessionMinutes || 0) - durationMinutes).toFixed(3))),
            });
          }
          return { card };
        },
        updateCard: async (cardId, updates) => {
          const { getGuestDb } = await import("@/lib/db/guest-db");
          const db = getGuestDb();
          await db.guestCards.update(cardId, {
            ...updates,
            updatedAt: new Date().toISOString(),
          });
          const updated = await db.guestCards.get(cardId);
          return { card: updated };
        },
      };
    }

    return {
      fetchCards: async (config) => {
        const params = new URLSearchParams({
          mode: config.mode,
          ...(config.category !== "All" && { category: config.category }),
          ...(config.wordType && config.wordType !== "All" && { wordType: config.wordType }),
          ...(config.sessionLimit !== undefined && {
            limit: String(config.sessionLimit === 0 ? 200 : config.sessionLimit),
          }),
        });
        const res = await fetch(`/api/cards/due?${params}`);
        const data = await res.json();
        return data.cards || [];
      },
      submitReview: async (card, rating, context) => {
        if (context.mode === "all") {
          return { card };
        }

        const res = await fetch("/api/cards/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cardId: card.id,
            rating,
            mode: context.mode,
            durationMinutes: context.durationMinutes ?? 0.05,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || "Failed to save review");
        }
        return data;
      },
      undoReview: async ({ card, reviewLogId, wasCorrect, durationMinutes }) => {
        const res = await fetch("/api/cards/review/undo", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cardId: card.id,
            reviewLogId,
            wasCorrect,
            durationMinutes,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || "Failed to undo review");
        }
        return data;
      },
      updateCard: async (cardId, updates) => {
        const res = await fetch(`/api/cards/${cardId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(updates),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || "Failed to update card");
        }
        return data;
      },
    };
  }, [isGuest]);

  const {
    phase,
    config,
    setConfig,
    categories,
    totalCards,
    dueCards,
    rescueCards,
    cards,
    currentCardMode,
    activeSessionMode,
    currentIndex,
    currentCard,
    isFlipped,
    setIsFlipped,
    isLoading,
    isSubmittingReview,
    isUndoing,
    canUndo,
    successRate,
    progress,
    missedCards,
    sessionElapsedSeconds,
    sessionXpEarned,
    startSession,
    startMissedCardsSession,
    submitRating,
    undoLastRating,
    updateSessionCard,
    quitSession,
    confirmQuitSession,
    isQuitModalOpen,
    setIsQuitModalOpen,
    resetSession,
    isContextOpen,
    setIsContextOpen,
    unlockedAchievements,
    setUnlockedAchievements,
  } = useStudySession({
    adapter,
    initialCategories,
    initialTotalCards,
    initialDueCards,
    initialRescueCards,
  });

  const activePracticeMode =
    currentCardMode === "flashcard" ? "flashcard" : "writing";

  const handleStartSessionClick = useCallback(
    (modeOverride?: StudyMode) => {
      void startSession(modeOverride);
    },
    [startSession]
  );

  const handleRatingClick = useCallback(
    async (rating: Rating) => {
      await submitRating(rating);
    },
    [submitRating]
  );

  // Trigger achievements check when phase shifts to "done"
  useEffect(() => {
    if (phase === "done" && !isGuest) {
      fetch("/api/achievements/check", { method: "POST" })
        .then((res) => res.json())
        .then((data: { newlyUnlocked?: Achievement[] }) => {
          const newlyUnlockedAchievements = data?.newlyUnlocked;
          if (newlyUnlockedAchievements && newlyUnlockedAchievements.length > 0) {
            setUnlockedAchievements((prev) => [...prev, ...newlyUnlockedAchievements]);
          }
        })
        .catch((err) => console.error("Failed to check achievements on session end:", err));
    }
  }, [phase, isGuest, setUnlockedAchievements]);

  const card = currentCard;

  const [typedAnswer, setTypedAnswer] = useState("");
  const [isAnswerChecked, setIsAnswerChecked] = useState(false);
  const [isSpellingCorrect, setIsSpellingCorrect] = useState<boolean | null>(null);
  const [isAiTutorOpen, setIsAiTutorOpen] = useState(false);

  // Quick Edit Modal state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editMeaning, setEditMeaning] = useState("");
  const [editExample, setEditExample] = useState("");
  const [editConclusions, setEditConclusions] = useState("");
  const [editWordType, setEditWordType] = useState("N/A");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Reset spelling inputs when moving to the next card or starting a fresh session/missed queue
  const [prevIndex, setPrevIndex] = useState(currentIndex);
  const [prevCardsRef, setPrevCardsRef] = useState(cards);
  if (currentIndex !== prevIndex || cards !== prevCardsRef) {
    setPrevIndex(currentIndex);
    setPrevCardsRef(cards);
    setTypedAnswer("");
    setIsAnswerChecked(false);
    setIsSpellingCorrect(null);
    setIsAiTutorOpen(false);
    setIsEditModalOpen(false);
  }

  const handleCheckSpelling = useCallback(
    (answer: string) => {
      if (!card) return;
      setTypedAnswer(answer);
      const cleanGuess = normalizeSpellingAnswer(answer);
      const cleanTarget = normalizeSpellingAnswer(card.chunk);

      const isCorrect = cleanGuess === cleanTarget;
      setIsSpellingCorrect(isCorrect);
      setIsAnswerChecked(true);
      setIsFlipped(true);
    },
    [card, setIsFlipped]
  );

  const openQuickEditModal = useCallback(() => {
    if (!card) return;
    setEditMeaning(card.meaning ?? "");
    setEditExample(card.example ?? "");
    setEditConclusions(card.conclusions ?? "");
    setEditWordType(normalizeWordType(card.wordType));
    setIsEditModalOpen(true);
  }, [card]);

  const handleSaveQuickEdit = async () => {
    if (!card || !editMeaning.trim()) return;
    setIsSavingEdit(true);
    try {
      const ok = await updateSessionCard(card.id, {
        meaning: editMeaning.trim(),
        example: editExample.trim() || null,
        conclusions: editConclusions.trim() || null,
        wordType: normalizeWordType(editWordType),
      });
      if (ok) {
        setIsEditModalOpen(false);
      }
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleSaveAiNoteToCard = useCallback(
    async (noteText: string): Promise<boolean> => {
      if (!card || !noteText.trim()) return false;
      const existing = (card.conclusions ?? "").trim();
      const cleanNote = noteText.trim().slice(0, 1200);
      const combined = existing
        ? `${existing}\n\n---\n${cleanNote}`.slice(0, 4000)
        : cleanNote;
      return updateSessionCard(card.id, { conclusions: combined });
    },
    [card, updateSessionCard]
  );

  // ─── SETUP SCREEN ─────────────────────────────────────────────
  if (phase === "setup") {
    return (
      <StudySetupScreen
        categories={categories}
        config={config}
        setConfig={setConfig}
        totalCards={totalCards}
        dueCards={dueCards}
        rescueCards={rescueCards}
        isLoading={isLoading}
        onStartSession={handleStartSessionClick}
      />
    );
  }

  // ─── DONE SCREEN ──────────────────────────────────────────────
  if (phase === "done") {
    return (
      <StudyDoneScreen
        cardsCount={cards.length}
        successRate={successRate}
        sessionElapsedSeconds={sessionElapsedSeconds}
        sessionXpEarned={sessionXpEarned}
        missedCards={missedCards}
        onReviewMissed={startMissedCardsSession}
        onStudyAgain={resetSession}
      />
    );
  }

  // ─── STUDY SESSION ────────────────────────────────────────────

  return (
    <div className="space-y-4 max-w-3xl mx-auto font-outfit pb-24 md:pb-8">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">
          {t("study.cardOf", { current: currentIndex + 1, total: cards.length })}
        </span>
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            disabled={!canUndo || isUndoing || isSubmittingReview}
            onClick={() => void undoLastRating()}
            title={`${t("study.undo")} (Ctrl+Z)`}
            className="text-muted-foreground hover:text-foreground h-8 px-2.5 text-xs cursor-pointer disabled:opacity-40"
          >
            {isUndoing ? (
              <Loader2 className="size-3.5 mr-1 animate-spin" />
            ) : (
              <Undo2 className="size-3.5 mr-1" />
            )}
            {t("study.undo")}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={quitSession}
            className="text-muted-foreground hover:text-foreground h-8 px-2 text-xs cursor-pointer"
          >
            <X className="size-4 mr-1" /> {isRTL ? "خروج" : "Quit"}
          </Button>
        </div>
      </div>

      {/* Progress bar */}
      <Progress value={progress} className="h-1 bg-muted" />

      {/* Flashcard container */}
      {card && (
        <StudyFlashcard
          key={card.id + "-" + currentIndex}
          card={card}
          isFlipped={isFlipped}
          setIsFlipped={setIsFlipped}
          activePracticeMode={activePracticeMode}
          reviewMode={currentCardMode}
          cardDirection={config.cardDirection ?? "normal"}
          isAnswerChecked={isAnswerChecked}
          isSpellingCorrect={isSpellingCorrect}
          typedAnswer={typedAnswer}
          setIsContextOpen={setIsContextOpen}
          setIsAiTutorOpen={setIsAiTutorOpen}
          onCheckSpelling={handleCheckSpelling}
          onEditCard={openQuickEditModal}
        />
      )}

      {/* Sticky Rating Buttons with Shortcut Badges */}
      {isFlipped && card && (() => {
        const intervalLabels = activeSessionMode === "all" ? null : getAllIntervalLabels(card);
        return (
          <div
            className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-3 z-20 grid grid-cols-4 gap-2 p-2 rounded-2xl bg-background/85 backdrop-blur-md border border-border/60 shadow-lg"
            data-testid="study-ratings"
          >
            {[
              { rating: RATING_AGAIN, keyNum: "1", labelKey: "again", color: "text-red-500", bg: "hover:bg-red-500/10 border-red-500/20" },
              { rating: RATING_HARD, keyNum: "2", labelKey: "hard", color: "text-orange-500", bg: "hover:bg-orange-500/10 border-orange-500/20" },
              { rating: RATING_GOOD, keyNum: "3", labelKey: "good", color: "text-emerald-500", bg: "hover:bg-emerald-500/10 border-emerald-500/20" },
              { rating: RATING_EASY, keyNum: "4", labelKey: "easy", color: "text-blue-500", bg: "hover:bg-blue-500/10 border-blue-500/20" },
            ].map(({ rating, keyNum, labelKey, color, bg }) => (
              <button
                key={rating}
                onClick={() => handleRatingClick(rating)}
                disabled={isSubmittingReview || isUndoing}
                className={`relative min-h-12 flex flex-col items-center gap-0.5 py-2.5 px-2 rounded-xl border border-border bg-card ${bg} transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed`}
              >
                <span className="hidden sm:inline-flex items-center justify-center absolute top-1.5 right-1.5 text-[9px] font-mono text-muted-foreground/70 bg-muted/70 px-1 rounded">
                  {keyNum}
                </span>
                <span className={`text-sm font-semibold ${color}`}>{t(`study.${labelKey}`)}</span>
                <span className="text-[10px] text-muted-foreground">
                  {activeSessionMode === "all" ? (isRTL ? "تدريب" : "Practice") : intervalLabels?.[rating]}
                </span>
              </button>
            ))}
          </div>
        );
      })()}

      {!isFlipped && (
        <p className="text-center text-xs text-muted-foreground">
          {activePracticeMode === "writing"
            ? isRTL
              ? "اكتب إجابتك واضغط Enter للتحقق"
              : "Type your answer and press Enter to check"
            : isRTL
              ? "لوحة المفاتيح: Space = قلب · 1 مجدداً · 2 صعب · 3 جيد · 4 سهل · Ctrl+Z تراجع"
              : "Keyboard: Space = flip · 1 Again · 2 Hard · 3 Good · 4 Easy · Ctrl+Z Undo"}
        </p>
      )}

      {/* Styled Quit Confirmation Modal */}
      <Dialog open={isQuitModalOpen} onOpenChange={setIsQuitModalOpen}>
        <DialogContent className="max-w-sm rounded-2xl font-outfit">
          <DialogHeader>
            <DialogTitle>{t("study.quitModalTitle")}</DialogTitle>
            <DialogDescription>{t("study.quitModalDesc")}</DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsQuitModalOpen(false)}
              className="cursor-pointer"
            >
              {t("study.stayInSession")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmQuitSession}
              className="cursor-pointer"
            >
              {t("study.confirmQuit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Quick In-Session Card Edit Modal */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-lg rounded-2xl font-outfit" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>
              {t("study.editCardTitle")} — <span dir="ltr" className="text-blue-500">{card?.chunk}</span>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="quick-edit-meaning" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t("study.meaning")}
              </Label>
              <Textarea
                id="quick-edit-meaning"
                rows={2}
                value={editMeaning}
                onChange={(e) => setEditMeaning(e.target.value)}
                className="resize-none"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-edit-example" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t("study.example")}
              </Label>
              <Textarea
                id="quick-edit-example"
                dir="ltr"
                rows={2}
                value={editExample}
                onChange={(e) => setEditExample(e.target.value)}
                className="resize-none"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-edit-word-type" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t("cards.type")}
              </Label>
              <Select value={editWordType} onValueChange={setEditWordType}>
                <SelectTrigger id="quick-edit-word-type" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="N/A">
                    {isRTL ? "غير محدد / عبارة" : "N/A / Unspecified"}
                  </SelectItem>
                  {CANONICAL_WORD_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {formatWordTypeOptionLabel(type, isRTL)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-edit-notes" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {t("study.notesLabel")}
              </Label>
              <Textarea
                id="quick-edit-notes"
                rows={3}
                value={editConclusions}
                onChange={(e) => setEditConclusions(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsEditModalOpen(false)}
              className="cursor-pointer"
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              disabled={!editMeaning.trim() || isSavingEdit}
              onClick={() => void handleSaveQuickEdit()}
              className="cursor-pointer"
            >
              {isSavingEdit && <Loader2 className="size-4 mr-2 animate-spin" />}
              {t("study.saveChanges")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {card && (
        <ContextModal
          isOpen={isContextOpen}
          onClose={() => setIsContextOpen(false)}
          chunk={card.chunk}
        />
      )}

      {card && (
        <AiTutorModal
          isOpen={isAiTutorOpen}
          onClose={() => setIsAiTutorOpen(false)}
          chunk={card.chunk}
          isGuest={isGuest}
          onSaveToCardNotes={handleSaveAiNoteToCard}
        />
      )}

      <AchievementModal
        achievement={unlockedAchievements[0] || null}
        isOpen={unlockedAchievements.length > 0}
        onClose={() => setUnlockedAchievements((prev) => prev.slice(1))}
      />
    </div>
  );
}
