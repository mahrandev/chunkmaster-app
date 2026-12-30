// @vitest-environment happy-dom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RATING_AGAIN, RATING_GOOD, RATING_HARD } from "@/lib/srs";
import { speak, prefetchTts } from "@/lib/tts";
import { setTtsAccent } from "@/lib/tts-accent";
import {
  useStudySession,
  type StudyCard,
  type StudyDataAdapter,
} from "@/hooks/use-study-session";

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    isRTL: false,
  }),
}));

vi.mock("@/lib/tts", () => ({
  speak: vi.fn(),
  prefetchTts: vi.fn(),
  unlockTtsAudio: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    info: vi.fn(),
    success: vi.fn(),
  },
}));

const baseCard: StudyCard = {
  id: "card-1",
  chunk: "tenacity",
  ipa: null,
  meaning: "persistence",
  example: null,
  category: "General",
  wordType: "Noun",
  tense: "N/A",
  conclusions: null,
  language: "en-US",
  imageRef: null,
  imageUrl: null,
  audioUrl: null,
  fsrsState: 0,
  stability: 0,
  difficulty: 0,
  elapsedDays: 0,
  scheduledDays: 0,
  reps: 0,
  lapses: 0,
  learningSteps: 0,
  due: new Date("2024-01-01T00:00:00.000Z"),
  lastReview: null,
  createdAt: new Date("2024-01-01T00:00:00.000Z"),
  updatedAt: new Date("2024-01-01T00:00:00.000Z"),
};

function makeAdapter(overrides: Partial<StudyDataAdapter> = {}): StudyDataAdapter {
  return {
    fetchCards: vi.fn().mockResolvedValue([baseCard]),
    submitReview: vi.fn().mockResolvedValue({ card: { ...baseCard, reps: 1 } }),
    ...overrides,
  };
}

describe("useStudySession review submission", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("does not advance or count correctness when saving the review fails", async () => {
    const adapter = makeAdapter({
      submitReview: vi.fn().mockRejectedValue(new Error("save failed")),
    });
    const { result } = renderHook(() => useStudySession({ adapter }));

    await act(async () => {
      await result.current.startSession();
    });
    expect(result.current.phase).toBe("session");

    await act(async () => {
      await result.current.submitRating(RATING_GOOD);
    });

    expect(result.current.phase).toBe("session");
    expect(result.current.currentIndex).toBe(0);
    expect(result.current.correctCount).toBe(0);
  });

  it("requeues the updated card after Again instead of the stale in-memory card", async () => {
    const updatedCard = {
      ...baseCard,
      reps: 1,
      fsrsState: 1,
      due: new Date("2024-01-01T00:01:00.000Z"),
      lastReview: new Date("2024-01-01T00:00:00.000Z"),
    };
    const adapter = makeAdapter({
      submitReview: vi.fn().mockResolvedValue({ card: updatedCard }),
    });
    const { result } = renderHook(() => useStudySession({ adapter }));

    await act(async () => {
      await result.current.startSession();
    });

    await act(async () => {
      await result.current.submitRating(RATING_AGAIN);
    });

    expect(result.current.cards).toHaveLength(2);
    expect(result.current.cards[1]).toMatchObject({
      id: baseCard.id,
      reps: 1,
      fsrsState: 1,
    });
  });

  it("passes the active study mode to the review adapter", async () => {
    const adapter = makeAdapter();
    const { result } = renderHook(() => useStudySession({ adapter }));

    act(() => {
      result.current.setConfig((config) => ({ ...config, mode: "all" }));
    });
    await act(async () => {
      await result.current.startSession();
    });
    await act(async () => {
      await result.current.submitRating(RATING_GOOD);
    });

    expect(adapter.submitReview).toHaveBeenCalledWith(baseCard, RATING_GOOD, {
      mode: "all",
      durationMinutes: expect.any(Number),
    });
  });

  it("undoes the last rating, restores queue and card state, and calls undoReview adapter", async () => {
    const secondCard: StudyCard = {
      ...baseCard,
      id: "card-2",
      chunk: "resilience",
      meaning: "ability to recover",
    };
    const updatedCard: StudyCard = {
      ...baseCard,
      reps: 1,
      fsrsState: 1,
    };
    const undoReview = vi.fn().mockResolvedValue({ card: baseCard });
    const adapter = makeAdapter({
      fetchCards: vi.fn().mockResolvedValue([baseCard, secondCard]),
      submitReview: vi.fn().mockResolvedValue({ card: updatedCard, reviewLogId: "log-1", xpAwarded: 1 }),
      undoReview,
    });
    const { result } = renderHook(() => useStudySession({ adapter }));

    await act(async () => {
      await result.current.startSession();
    });

    await act(async () => {
      await result.current.submitRating(RATING_AGAIN);
    });

    expect(result.current.cards).toHaveLength(3);
    expect(result.current.currentIndex).toBe(1);
    expect(result.current.canUndo).toBe(true);
    expect(result.current.missedCards).toHaveLength(1);

    await act(async () => {
      await result.current.undoLastRating();
    });

    expect(undoReview).toHaveBeenCalledWith({
      card: baseCard,
      reviewLogId: "log-1",
      wasCorrect: false,
      durationMinutes: expect.any(Number),
    });
    expect(result.current.cards).toHaveLength(2);
    expect(result.current.currentIndex).toBe(0);
    expect(result.current.currentCard?.id).toBe("card-1");
    expect(result.current.canUndo).toBe(false);
    expect(result.current.missedCards).toHaveLength(0);
    expect(result.current.isFlipped).toBe(true);
  });

  it("updates the active session card in-place via updateSessionCard", async () => {
    const updateCard = vi.fn().mockResolvedValue({
      card: { ...baseCard, meaning: "updated persistence", conclusions: "Memory tip" },
    });
    const adapter = makeAdapter({ updateCard });
    const { result } = renderHook(() => useStudySession({ adapter }));

    await act(async () => {
      await result.current.startSession();
    });

    let ok = false;
    await act(async () => {
      ok = await result.current.updateSessionCard("card-1", {
        meaning: "updated persistence",
        conclusions: "Memory tip",
      });
    });

    expect(ok).toBe(true);
    expect(updateCard).toHaveBeenCalledWith("card-1", {
      meaning: "updated persistence",
      conclusions: "Memory tip",
    });
    expect(result.current.currentCard?.meaning).toBe("updated persistence");
    expect(result.current.currentCard?.conclusions).toBe("Memory tip");
  });

  it("tracks missed cards and allows reviewing only missed cards after session completion", async () => {
    const secondCard: StudyCard = {
      ...baseCard,
      id: "card-2",
      chunk: "diligence",
      meaning: "careful effort",
    };
    const adapter = makeAdapter({
      fetchCards: vi.fn().mockResolvedValue([baseCard, secondCard]),
      submitReview: vi
        .fn()
        .mockResolvedValueOnce({ card: { ...baseCard, reps: 1 } })
        .mockResolvedValueOnce({ card: { ...secondCard, reps: 1 } }),
    });
    const { result } = renderHook(() => useStudySession({ adapter }));

    await act(async () => {
      await result.current.startSession();
    });

    // Rate first card Hard (2) -> missed, second card Good (3) -> not missed
    await act(async () => {
      await result.current.submitRating(2);
    });
    await act(async () => {
      await result.current.submitRating(RATING_GOOD);
    });

    expect(result.current.phase).toBe("done");
    expect(result.current.missedCards).toHaveLength(1);
    expect(result.current.missedCards[0].id).toBe("card-1");

    act(() => {
      result.current.startMissedCardsSession();
    });

    expect(result.current.phase).toBe("session");
    expect(result.current.cards).toHaveLength(1);
    expect(result.current.cards[0].id).toBe("card-1");
    expect(result.current.currentIndex).toBe(0);
  });
});

describe("useStudySession chunkmaster-due-changed events", () => {
  let dueDeltas: Array<number | undefined>;
  let onDueChanged: (event: Event) => void;

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    dueDeltas = [];
    onDueChanged = (event: Event) => {
      const custom = event as CustomEvent<{ delta?: number }>;
      dueDeltas.push(custom.detail?.delta);
    };
    window.addEventListener("chunkmaster-due-changed", onDueChanged);
  });

  afterEach(() => {
    window.removeEventListener("chunkmaster-due-changed", onDueChanged);
  });

  it("dispatches delta -1 when rating a due card Good in due mode, and delta +1 on undoLastRating", async () => {
    const dueCard: StudyCard = {
      ...baseCard,
      due: new Date(Date.now() - 60_000),
    };
    const rescheduledCard: StudyCard = {
      ...dueCard,
      reps: 1,
      fsrsState: 2,
      due: new Date(Date.now() + 86_400_000),
    };
    const undoReview = vi.fn().mockResolvedValue({ card: dueCard });
    const adapter = makeAdapter({
      fetchCards: vi.fn().mockResolvedValue([dueCard]),
      submitReview: vi
        .fn()
        .mockResolvedValue({ card: rescheduledCard, reviewLogId: "log-due-1" }),
      undoReview,
    });
    const { result } = renderHook(() => useStudySession({ adapter }));

    await act(async () => {
      await result.current.startSession();
    });

    await act(async () => {
      await result.current.submitRating(RATING_GOOD);
    });
    expect(dueDeltas).toEqual([-1]);

    await act(async () => {
      await result.current.undoLastRating();
    });
    expect(dueDeltas).toEqual([-1, 1]);
  });

  it("dispatches nothing when rating a non-due card Good in rescue mode", async () => {
    const futureRescueCard: StudyCard = {
      ...baseCard,
      id: "rescue-future-1",
      lapses: 2,
      reps: 3,
      fsrsState: 2,
      due: new Date(Date.now() + 3 * 86_400_000),
    };
    const updatedRescueCard: StudyCard = {
      ...futureRescueCard,
      reps: 4,
      due: new Date(Date.now() + 7 * 86_400_000),
    };
    const adapter = makeAdapter({
      fetchCards: vi.fn().mockResolvedValue([futureRescueCard]),
      submitReview: vi.fn().mockResolvedValue({ card: updatedRescueCard }),
    });
    const { result } = renderHook(() => useStudySession({ adapter }));

    act(() => {
      result.current.setConfig((config) => ({ ...config, mode: "rescue" }));
    });
    await act(async () => {
      await result.current.startSession();
    });
    await act(async () => {
      await result.current.submitRating(RATING_GOOD);
    });

    expect(dueDeltas).toEqual([]);
  });

  it("dispatches nothing on Again for a due card, then dispatches delta -1 when the re-queued card is rated Good", async () => {
    const dueCard: StudyCard = {
      ...baseCard,
      id: "again-requeue-1",
      due: new Date(Date.now() - 60_000),
    };
    const afterAgainCard: StudyCard = {
      ...dueCard,
      reps: 1,
      fsrsState: 1,
      lapses: 1,
      due: new Date(Date.now() + 60_000),
    };
    const afterGoodCard: StudyCard = {
      ...afterAgainCard,
      reps: 2,
      fsrsState: 2,
      due: new Date(Date.now() + 86_400_000),
    };
    const adapter = makeAdapter({
      fetchCards: vi.fn().mockResolvedValue([dueCard]),
      submitReview: vi
        .fn()
        .mockResolvedValueOnce({ card: afterAgainCard })
        .mockResolvedValueOnce({ card: afterGoodCard }),
    });
    const { result } = renderHook(() => useStudySession({ adapter }));

    await act(async () => {
      await result.current.startSession();
    });

    await act(async () => {
      await result.current.submitRating(RATING_AGAIN);
    });
    expect(dueDeltas).toEqual([]);
    expect(result.current.cards).toHaveLength(2);

    await act(async () => {
      await result.current.submitRating(RATING_GOOD);
    });
    expect(dueDeltas).toEqual([-1]);
  });

  it("dispatches delta -1 on Hard pass 1, then dispatches nothing when startMissedCardsSession replays the rescheduled card and rates Good", async () => {
    const dueCard: StudyCard = {
      ...baseCard,
      id: "missed-replay-1",
      due: new Date(Date.now() - 60_000),
    };
    const rescheduledAfterHard: StudyCard = {
      ...dueCard,
      reps: 1,
      fsrsState: 1,
      due: new Date(Date.now() + 86_400_000),
    };
    const rescheduledAfterGood: StudyCard = {
      ...rescheduledAfterHard,
      reps: 2,
      fsrsState: 2,
      due: new Date(Date.now() + 3 * 86_400_000),
    };
    const adapter = makeAdapter({
      fetchCards: vi.fn().mockResolvedValue([dueCard]),
      submitReview: vi
        .fn()
        .mockResolvedValueOnce({ card: rescheduledAfterHard })
        .mockResolvedValueOnce({ card: rescheduledAfterGood }),
    });
    const { result } = renderHook(() => useStudySession({ adapter }));

    await act(async () => {
      await result.current.startSession();
    });

    // Pass 1: Hard reschedules the due card into the future and records it in missedCards
    await act(async () => {
      await result.current.submitRating(RATING_HARD);
    });
    expect(dueDeltas).toEqual([-1]);
    expect(result.current.phase).toBe("done");
    expect(result.current.missedCards).toHaveLength(1);

    // Pass 2: replay missed card (now non-due in future) and rate Good -> no second -1
    act(() => {
      result.current.startMissedCardsSession();
    });
    await act(async () => {
      await result.current.submitRating(RATING_GOOD);
    });

    expect(dueDeltas).toEqual([-1]);
  });
});

describe("useStudySession Review Method (mix, silent meaning_to_word, mode overrides)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("does not auto-speak when starting in meaning_to_word, while speaking in dictation/flashcard", async () => {
    const { speak } = await import("@/lib/tts");
    const adapter = makeAdapter();
    const { result } = renderHook(() => useStudySession({ adapter }));

    act(() => {
      result.current.setConfig((c) => ({ ...c, reviewMethod: "meaning_to_word" }));
    });
    await act(async () => {
      await result.current.startSession();
    });
    expect(vi.mocked(speak)).not.toHaveBeenCalled();

    act(() => {
      result.current.resetSession();
      result.current.setConfig((c) => ({ ...c, reviewMethod: "dictation" }));
    });
    await act(async () => {
      await result.current.startSession();
    });
    expect(vi.mocked(speak)).toHaveBeenCalledWith("tenacity", "en-US");
  });

  it("assigns balanced modes in mix and restores exact card mode on undoLastRating", async () => {
    const cardsList: StudyCard[] = [
      { ...baseCard, id: "m1", chunk: "alpha" },
      { ...baseCard, id: "m2", chunk: "beta" },
      { ...baseCard, id: "m3", chunk: "gamma" },
    ];
    const adapter = makeAdapter({
      fetchCards: vi.fn().mockResolvedValue(cardsList),
      submitReview: vi.fn().mockImplementation(async (card) => ({
        card: { ...card, reps: 1 },
        reviewLogId: `log-${card.id}`,
      })),
      undoReview: vi.fn().mockResolvedValue({ card: cardsList[0] }),
    });

    const { result } = renderHook(() => useStudySession({ adapter }));

    act(() => {
      result.current.setConfig((c) => ({ ...c, reviewMethod: "mix" }));
    });
    await act(async () => {
      await result.current.startSession();
    });

    const assignedValues = Object.values(result.current.cardModes);
    expect(assignedValues.sort()).toEqual(["dictation", "flashcard", "meaning_to_word"]);
    const firstMode = result.current.currentCardMode;

    await act(async () => {
      await result.current.submitRating(RATING_GOOD);
    });
    expect(result.current.currentIndex).toBe(1);

    await act(async () => {
      await result.current.undoLastRating();
    });
    expect(result.current.currentIndex).toBe(0);
    expect(result.current.currentCardMode).toBe(firstMode);
  });

  it("supports startSession('rescue') and startSession('all') overrides without changing default config.mode", async () => {
    const fetchCards = vi.fn().mockResolvedValue([baseCard]);
    const adapter = makeAdapter({ fetchCards });
    const { result } = renderHook(() => useStudySession({ adapter }));

    await act(async () => {
      await result.current.startSession("rescue");
    });
    expect(fetchCards).toHaveBeenCalledWith(expect.objectContaining({ mode: "rescue" }));
    expect(result.current.activeSessionMode).toBe("rescue");
    expect(result.current.config.mode).toBe("due");

    act(() => {
      result.current.resetSession();
    });

    await act(async () => {
      await result.current.startSession("all");
    });
    expect(fetchCards).toHaveBeenCalledWith(expect.objectContaining({ mode: "all" }));
    expect(result.current.activeSessionMode).toBe("all");
    expect(result.current.config.mode).toBe("due");
  });

  it("does not prefetch a silent meaning-to-word prompt", async () => {
    const adapter = makeAdapter({
      fetchCards: vi.fn().mockResolvedValue([baseCard, { ...baseCard, id: "silent", chunk: "agree" }]),
    });
    const { result } = renderHook(() => useStudySession({ adapter }));
    act(() => result.current.setConfig(c => ({ ...c, reviewMethod: "meaning_to_word" })));
    await act(async () => { await result.current.startSession(); });
    expect(result.current.currentCardMode).toBe("meaning_to_word");
    expect(prefetchTts).not.toHaveBeenCalled();
  });

  it("uses the persisted default accent for session auto-play and upcoming card prefetch", async () => {
    setTtsAccent("en-GB");
    const secondCard: StudyCard = {
      ...baseCard,
      id: "card-2",
      chunk: "schedule",
      meaning: "a plan of times",
    };
    const adapter = makeAdapter({
      fetchCards: vi.fn().mockResolvedValue([baseCard, secondCard]),
    });
    const { result } = renderHook(() => useStudySession({ adapter }));

    await act(async () => {
      await result.current.startSession();
    });

    expect(vi.mocked(speak)).toHaveBeenCalledWith("tenacity", "en-GB");
    expect(vi.mocked(prefetchTts)).toHaveBeenCalledWith("schedule", "en-GB");
  });
});
