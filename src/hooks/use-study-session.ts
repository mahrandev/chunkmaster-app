import { useState, useEffect, useCallback, useRef } from "react";
import { toast } from "sonner";
import { speak, prefetchTts, unlockTtsAudio } from "@/lib/tts";
import { getTtsAccent, type TtsAccent } from "@/lib/tts-accent";
import { RATING_AGAIN, RATING_HARD, RATING_GOOD, RATING_EASY } from "@/lib/srs";
import { assignCardReviewModes, resolveStudyConfig } from "@/lib/study-utils";
import type {
  CardData,
  SingleCardReviewMode,
  StudyMode,
  StudySessionConfig,
} from "@/types";
import { useTranslation } from "@/hooks/use-translation";
import type { Achievement } from "@/components/shared/achievement-modal";

export type Phase = "setup" | "session" | "done";

export interface CategoryInfo {
  name: string;
  total: number;
  due: number;
}

export type StudyCard = Pick<
  CardData,
  | "id"
  | "chunk"
  | "ipa"
  | "meaning"
  | "meaningAr"
  | "example"
  | "category"
  | "wordType"
  | "tense"
  | "conclusions"
  | "language"
  | "imageRef"
  | "imageUrl"
  | "audioUrl"
  | "fsrsState"
  | "stability"
  | "difficulty"
  | "elapsedDays"
  | "scheduledDays"
  | "reps"
  | "lapses"
  | "learningSteps"
  | "due"
  | "lastReview"
  | "createdAt"
  | "updatedAt"
>;

export type StudyCardUpdates = Partial<
  Pick<StudyCard, "chunk" | "meaning" | "meaningAr" | "example" | "conclusions" | "ipa" | "wordType">
>;

interface StudyReviewResult {
  card?: StudyCard;
  reviewLogId?: string;
  xpAwarded?: number;
  newlyUnlockedAchievements?: Achievement[];
}

interface StudyReviewContext {
  mode: StudySessionConfig["mode"];
  durationMinutes?: number;
}

export interface StudyUndoContext {
  card: StudyCard;
  reviewLogId?: string;
  wasCorrect: boolean;
  durationMinutes: number;
}

export interface StudyDataAdapter {
  fetchCards: (config: StudySessionConfig) => Promise<StudyCard[]>;
  submitReview: (
    card: StudyCard,
    rating: number,
    context: StudyReviewContext
  ) => Promise<StudyReviewResult | null>;
  undoReview?: (context: StudyUndoContext) => Promise<{ card?: StudyCard } | void>;
  updateCard?: (cardId: string, updates: StudyCardUpdates) => Promise<{ card?: StudyCard } | void>;
  loadCategories?: () => Promise<{ categories: CategoryInfo[]; total: number; due: number; rescue?: number }>;
}

interface UndoSnapshot {
  previousCard: StudyCard;
  previousCardsQueue: StudyCard[];
  previousCardModes: Record<string, SingleCardReviewMode>;
  previousIndex: number;
  previousCorrectCount: number;
  previousMissedCards: StudyCard[];
  rating: number;
  durationMinutes: number;
  xpAwarded: number;
  reviewLogId?: string;
  dueDelta: number;
  addedToStillDue: boolean;
}

interface UseStudySessionOptions {
  adapter: StudyDataAdapter;
  initialCategories?: CategoryInfo[];
  initialTotalCards?: number;
  initialDueCards?: number;
  initialRescueCards?: number;
}

export function useStudySession({
  adapter,
  initialCategories = [],
  initialTotalCards = 0,
  initialDueCards = 0,
  initialRescueCards = 0,
}: UseStudySessionOptions) {
  const { t } = useTranslation();
  const [phase, setPhase] = useState<Phase>("setup");
  const [config, setConfig] = useState<StudySessionConfig>(() => {
    if (typeof window !== "undefined") {
      const saved = localStorage.getItem("chunkmaster_study_config");
      if (saved) {
        try {
          return resolveStudyConfig(JSON.parse(saved));
        } catch {}
      }
    }
    return resolveStudyConfig(null);
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      localStorage.setItem("chunkmaster_study_config", JSON.stringify(config));
    }
  }, [config]);

  const [categories, setCategories] = useState<CategoryInfo[]>(initialCategories);
  const [totals, setTotals] = useState({
    total: initialTotalCards,
    due: initialDueCards,
    rescue: initialRescueCards,
  });

  const [cards, setCards] = useState<StudyCard[]>([]);
  const [cardModes, setCardModes] = useState<Record<string, SingleCardReviewMode>>({});
  const [activeSessionMode, setActiveSessionMode] = useState<StudyMode>("due");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(adapter.loadCategories));
  const [correctCount, setCorrectCount] = useState(0);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);
  const [isUndoing, setIsUndoing] = useState(false);
  const [isContextOpen, setIsContextOpen] = useState(false);
  const [isQuitModalOpen, setIsQuitModalOpen] = useState(false);
  const [unlockedAchievements, setUnlockedAchievements] = useState<Achievement[]>([]);
  const [missedCards, setMissedCards] = useState<StudyCard[]>([]);
  const [sessionElapsedSeconds, setSessionElapsedSeconds] = useState(0);
  const [sessionXpEarned, setSessionXpEarned] = useState(0);
  const [undoSnapshot, setUndoSnapshot] = useState<UndoSnapshot | null>(null);
  const [preferredAccent, setPreferredAccent] = useState<TtsAccent>(() => getTtsAccent());

  useEffect(() => {
    const syncAccent = () => setPreferredAccent(getTtsAccent());
    window.addEventListener("chunkmaster-tts-settings-changed", syncAccent);
    return () => window.removeEventListener("chunkmaster-tts-settings-changed", syncAccent);
  }, []);

  const startTimeRef = useRef<number>(0);
  const cardShownAtRef = useRef<number>(0);
  const stillDueInSessionRef = useRef<Set<string>>(new Set());

  // Refresh cardShownAt whenever card changes or session begins
  useEffect(() => {
    if (phase === "session") {
      cardShownAtRef.current = Date.now();
    }
  }, [phase, currentIndex]);

  // Pre-fetch neural TTS for the upcoming card in the queue
  useEffect(() => {
    if (phase !== "session") return;
    const nextCard = cards[currentIndex + 1];
    if (nextCard && cardModes[nextCard.id] !== "meaning_to_word" && typeof prefetchTts === "function") {
      void prefetchTts(nextCard.chunk, preferredAccent);
    }
  }, [phase, cards, currentIndex, preferredAccent, cardModes]);

  const initialCategoriesKey = initialCategories.map((c) => c.name).join("|");
  const hasCheckedMountCategory = useRef(false);

  // Reset stale saved category filter (e.g., if a Journey book was removed)
  useEffect(() => {
    if (adapter.loadCategories) return;
    if (!hasCheckedMountCategory.current || initialCategoriesKey.length > 0) {
      hasCheckedMountCategory.current = true;
      setConfig((prev) =>
        prev.category !== "All" && !initialCategories.some((c) => c.name === prev.category)
          ? { ...prev, category: "All" }
          : prev
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adapter.loadCategories, initialCategoriesKey]);

  // Load categories if adapter supports it (Guest mode)
  useEffect(() => {
    if (adapter.loadCategories) {
      adapter
        .loadCategories()
        .then((res) => {
          setCategories(res.categories);
          setTotals({
            total: res.total,
            due: res.due,
            rescue: res.rescue ?? 0,
          });
          setConfig((prev) =>
            prev.category !== "All" && !res.categories.some((c) => c.name === prev.category)
              ? { ...prev, category: "All" }
              : prev
          );
        })
        .catch(() => {
          toast.error(t("study.failedLoadCategories"));
        })
        .finally(() => {
          setIsLoading(false);
        });
    }
  }, [adapter, t]);

  const reloadCategoriesIfGuest = useCallback(() => {
    if (adapter.loadCategories) {
      adapter
        .loadCategories()
        .then((res) => {
          setCategories(res.categories);
          setTotals({
            total: res.total,
            due: res.due,
            rescue: res.rescue ?? 0,
          });
        })
        .catch(() => {});
    }
  }, [adapter]);

  const startSession = async (modeOverride?: StudyMode) => {
    if (typeof unlockTtsAudio === "function") {
      unlockTtsAudio();
    }
    setIsLoading(true);
    try {
      const sessionMode: StudyMode = modeOverride ?? config.mode ?? "due";
      const effectiveConfig: StudySessionConfig = {
        ...config,
        mode: sessionMode,
        wordType: "All",
      };
      const fetchedCards = await adapter.fetchCards(effectiveConfig);
      if (fetchedCards.length === 0) {
        toast.info(t("study.noCardsFound"));
        return;
      }
      const method = config.reviewMethod ?? "flashcard";
      const assignedModes = assignCardReviewModes(
        fetchedCards.map((c) => c.id),
        method
      );
      setActiveSessionMode(sessionMode);
      setCards(fetchedCards);
      setCardModes(assignedModes);
      setCurrentIndex(0);
      setCorrectCount(0);
      setMissedCards([]);
      setSessionXpEarned(0);
      setSessionElapsedSeconds(0);
      setUndoSnapshot(null);
      stillDueInSessionRef.current.clear();
      setIsFlipped(false);
      setPhase("session");
      const now = Date.now();
      startTimeRef.current = now;
      cardShownAtRef.current = now;
      const firstMode = assignedModes[fetchedCards[0].id] ?? "flashcard";
      if (firstMode !== "meaning_to_word") {
        speak(fetchedCards[0].chunk, getTtsAccent());
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("study.failedLoadCards"));
    } finally {
      setIsLoading(false);
    }
  };

  const startMissedCardsSession = useCallback(() => {
    if (missedCards.length === 0) return;
    const queue = [...missedCards];
    const method = config.reviewMethod ?? "flashcard";
    const assignedModes = assignCardReviewModes(
      queue.map((c) => c.id),
      method
    );
    setCards(queue);
    setCardModes(assignedModes);
    setCurrentIndex(0);
    setCorrectCount(0);
    setMissedCards([]);
    setSessionXpEarned(0);
    setSessionElapsedSeconds(0);
    setUndoSnapshot(null);
    stillDueInSessionRef.current.clear();
    setIsFlipped(false);
    setIsContextOpen(false);
    setPhase("session");
    const now = Date.now();
    startTimeRef.current = now;
    cardShownAtRef.current = now;
    const firstMode = queue[0] ? (assignedModes[queue[0].id] ?? "flashcard") : "flashcard";
    if (firstMode !== "meaning_to_word" && queue[0]) {
      speak(queue[0].chunk, getTtsAccent());
    }
  }, [missedCards, config.reviewMethod]);

  const submitRating = useCallback(
    async (rating: number) => {
      if (isSubmittingReview || isUndoing || currentIndex >= cards.length) return;
      const card = cards[currentIndex];
      setIsSubmittingReview(true);

      const wasDue = new Date(card.due).getTime() <= Date.now();
      const wasInStillDue = stillDueInSessionRef.current.has(card.id);
      const effectivelyDue = wasDue || wasInStillDue;

      const elapsedMs = cardShownAtRef.current > 0 ? Date.now() - cardShownAtRef.current : 3000;
      const durationMinutes = Math.min(1.0, Math.max(0.02, Number((elapsedMs / 60000).toFixed(3))));

      try {
        const res = await adapter.submitReview(card, rating, {
          mode: activeSessionMode,
          durationMinutes,
        });
        let dueDelta = 0;
        let addedToStillDue = false;
        if (activeSessionMode !== "all") {
          if (rating === RATING_AGAIN) {
            if (wasDue && !wasInStillDue) {
              stillDueInSessionRef.current.add(card.id);
              addedToStillDue = true;
            }
          } else if (effectivelyDue) {
            stillDueInSessionRef.current.delete(card.id);
            dueDelta = -1;
            if (typeof window !== "undefined") {
              window.dispatchEvent(new CustomEvent("chunkmaster-due-changed", { detail: { delta: -1 } }));
            }
          }
        }
        const reviewedCard = res?.card ?? card;
        const isCorrect = rating >= RATING_HARD;
        const xpAwarded = res?.xpAwarded ?? 0;

        const snapshot: UndoSnapshot = {
          previousCard: card,
          previousCardsQueue: cards,
          previousCardModes: cardModes,
          previousIndex: currentIndex,
          previousCorrectCount: correctCount,
          previousMissedCards: missedCards,
          rating,
          durationMinutes,
          xpAwarded,
          reviewLogId: res?.reviewLogId,
          dueDelta,
          addedToStillDue,
        };
        setUndoSnapshot(snapshot);

        if (isCorrect) setCorrectCount((c) => c + 1);
        if (xpAwarded > 0) setSessionXpEarned((x) => x + xpAwarded);
        if (rating <= RATING_HARD) {
          setMissedCards((prev) =>
            prev.some((c) => c.id === reviewedCard.id) ? prev : [...prev, reviewedCard]
          );
        }

        const newlyUnlockedAchievements = res?.newlyUnlockedAchievements;
        if (newlyUnlockedAchievements && newlyUnlockedAchievements.length > 0) {
          setUnlockedAchievements((prev) => [...prev, ...newlyUnlockedAchievements]);
        }

        const nextCards = rating === RATING_AGAIN ? [...cards, reviewedCard] : cards;
        const nextIndex = currentIndex + 1;
        setCards(nextCards);
        setIsContextOpen(false);

        if (nextIndex >= nextCards.length) {
          const elapsedSec =
            startTimeRef.current > 0
              ? Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000))
              : 0;
          setSessionElapsedSeconds(elapsedSec);
          setPhase("done");
        } else {
          const nextCard = nextCards[nextIndex];
          const nextMode = cardModes[nextCard.id] ?? "flashcard";
          setCurrentIndex(nextIndex);
          setIsFlipped(false);
          if (nextMode !== "meaning_to_word") {
            speak(nextCard.chunk, getTtsAccent());
          }
        }
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : t("study.failedSaveReview"));
      } finally {
        setIsSubmittingReview(false);
      }
    },
    [
      activeSessionMode,
      adapter,
      cardModes,
      cards,
      correctCount,
      currentIndex,
      isSubmittingReview,
      isUndoing,
      missedCards,
      t,
    ]
  );

  const undoLastRating = useCallback(async () => {
    if (!undoSnapshot || isUndoing || isSubmittingReview) return;
    setIsUndoing(true);
    try {
      let restoredCard = undoSnapshot.previousCard;
      if (adapter.undoReview && activeSessionMode !== "all") {
        const res = await adapter.undoReview({
          card: undoSnapshot.previousCard,
          reviewLogId: undoSnapshot.reviewLogId,
          wasCorrect: undoSnapshot.rating >= RATING_HARD,
          durationMinutes: undoSnapshot.durationMinutes,
        });
        if (res && res.card) {
          restoredCard = res.card;
        }
      }
      if (activeSessionMode !== "all") {
        if (undoSnapshot.addedToStillDue) {
          stillDueInSessionRef.current.delete(undoSnapshot.previousCard.id);
        } else if (
          undoSnapshot.dueDelta === -1 &&
          new Date(restoredCard.due).getTime() > Date.now()
        ) {
          stillDueInSessionRef.current.add(undoSnapshot.previousCard.id);
        }
      }
      if (undoSnapshot.dueDelta !== 0 && typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("chunkmaster-due-changed", { detail: { delta: -undoSnapshot.dueDelta } })
        );
      }

      const restoredQueue = undoSnapshot.previousCardsQueue.map((c, idx) =>
        idx === undoSnapshot.previousIndex ? restoredCard : c
      );

      setCards(restoredQueue);
      setCardModes(undoSnapshot.previousCardModes);
      setCurrentIndex(undoSnapshot.previousIndex);
      setCorrectCount(undoSnapshot.previousCorrectCount);
      setMissedCards(undoSnapshot.previousMissedCards);
      if (undoSnapshot.xpAwarded > 0) {
        setSessionXpEarned((x) => Math.max(0, x - undoSnapshot.xpAwarded));
      }
      setPhase("session");
      setIsFlipped(true);
      setIsContextOpen(false);
      setUndoSnapshot(null);
      toast.info(t("study.undoSuccess"));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("study.undoError"));
    } finally {
      setIsUndoing(false);
    }
  }, [activeSessionMode, adapter, isSubmittingReview, isUndoing, t, undoSnapshot]);

  const updateSessionCard = useCallback(
    async (cardId: string, updates: StudyCardUpdates): Promise<boolean> => {
      try {
        let updatedCardFromAdapter: StudyCard | undefined;
        if (adapter.updateCard) {
          const res = await adapter.updateCard(cardId, updates);
          if (res && res.card) {
            updatedCardFromAdapter = res.card;
          }
        }

        const applyUpdate = (list: StudyCard[]) =>
          list.map((c) => {
            if (c.id !== cardId) return c;
            return updatedCardFromAdapter ? { ...c, ...updatedCardFromAdapter } : { ...c, ...updates };
          });

        setCards(applyUpdate);
        setMissedCards(applyUpdate);
        setUndoSnapshot((prev) =>
          prev && prev.previousCard.id === cardId
            ? {
                ...prev,
                previousCard: updatedCardFromAdapter
                  ? { ...prev.previousCard, ...updatedCardFromAdapter }
                  : { ...prev.previousCard, ...updates },
                previousCardsQueue: applyUpdate(prev.previousCardsQueue),
              }
            : prev
        );
        toast.success(t("study.cardUpdated"));
        return true;
      } catch (err: unknown) {
        toast.error(err instanceof Error ? err.message : t("common.actionFailed"));
        return false;
      }
    },
    [adapter, t]
  );

  const quitSession = () => {
    setIsQuitModalOpen(true);
  };

  const confirmQuitSession = () => {
    setIsQuitModalOpen(false);
    setPhase("setup");
    setCards([]);
    setCurrentIndex(0);
    setCorrectCount(0);
    setMissedCards([]);
    setSessionXpEarned(0);
    setUndoSnapshot(null);
    stillDueInSessionRef.current.clear();
    setIsFlipped(false);
    setIsContextOpen(false);
    reloadCategoriesIfGuest();
  };

  const resetSession = () => {
    setPhase("setup");
    setCards([]);
    setCurrentIndex(0);
    setCorrectCount(0);
    setMissedCards([]);
    setSessionXpEarned(0);
    setSessionElapsedSeconds(0);
    setUndoSnapshot(null);
    stillDueInSessionRef.current.clear();
    setIsFlipped(false);
    setIsContextOpen(false);
    setUnlockedAchievements([]);
    reloadCategoriesIfGuest();
  };

  const currentCard = cards[currentIndex];
  const currentCardMode: SingleCardReviewMode = currentCard
    ? (cardModes[currentCard.id] ?? "flashcard")
    : "flashcard";

  // Keyboard shortcuts
  useEffect(() => {
    if (phase !== "session") return;
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (undoSnapshot && !isUndoing && !isSubmittingReview) {
          e.preventDefault();
          void undoLastRating();
        }
        return;
      }
      if (e.code === "Space") {
        if (currentCardMode !== "flashcard") return;
        e.preventDefault();
        setIsFlipped(true);
      }
      if (!isFlipped || isSubmittingReview || isUndoing) return;
      if (e.key === "1") submitRating(RATING_AGAIN);
      if (e.key === "2") submitRating(RATING_HARD);
      if (e.key === "3") submitRating(RATING_GOOD);
      if (e.key === "4") submitRating(RATING_EASY);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [phase, currentCardMode, isFlipped, isSubmittingReview, isUndoing, undoSnapshot, submitRating, undoLastRating]);

  const progress = cards.length > 0 ? (currentIndex / cards.length) * 100 : 0;
  const successRate = cards.length > 0 ? Math.round((correctCount / cards.length) * 100) : 0;

  return {
    phase,
    setPhase,
    config,
    setConfig,
    categories,
    totalCards: totals.total,
    dueCards: totals.due,
    rescueCards: totals.rescue,
    cards,
    cardModes,
    currentCardMode,
    activeSessionMode,
    currentIndex,
    currentCard,
    isFlipped,
    setIsFlipped,
    isLoading,
    isSubmittingReview,
    isUndoing,
    canUndo: Boolean(undoSnapshot),
    correctCount,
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
  };
}
