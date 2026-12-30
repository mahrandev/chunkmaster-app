/**
 * __tests__/lib/migrate-guest-data.test.ts
 *
 * HIGH RISK TESTS 🔴 — migrateGuestData + hasGuestData
 * These tests guard against data loss in the guest → registered user migration flow.
 * All DB operations are mocked (Dexie) + fetch mocked.
 * Key invariant: IndexedDB MUST NOT be cleared unless the API call succeeds.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

// ─── Dexie Mock ───────────────────────────────────────────────────────────────
// Uses getGuestDb() factory pattern — must match src/lib/db/guest-db.ts exactly.

const mockClearCards = vi.fn().mockResolvedValue(undefined);
const mockClearStats = vi.fn().mockResolvedValue(undefined);
const mockClearJourney = vi.fn().mockResolvedValue(undefined);
const mockClearReading = vi.fn().mockResolvedValue(undefined);
const mockClearCompletions = vi.fn().mockResolvedValue(undefined);
const mockGuestCardsToArray = vi.fn().mockResolvedValue([]);
const mockGuestStatsToArray = vi.fn().mockResolvedValue([]);
const mockGuestJourneyToArray = vi.fn().mockResolvedValue([]);
const mockGuestReadingToArray = vi.fn().mockResolvedValue([]);
const mockGuestCompletionsToArray = vi.fn().mockResolvedValue([]);
const mockCount = vi.fn().mockResolvedValue(0);
const mockGuestStatsCount = vi.fn().mockResolvedValue(0);
const mockGuestJourneyCount = vi.fn().mockResolvedValue(0);
const mockGuestReadingCount = vi.fn().mockResolvedValue(0);
const mockGuestCompletionsCount = vi.fn().mockResolvedValue(0);

vi.mock("@/lib/db/guest-db", () => ({
  getGuestDb: vi.fn(() => ({
    guestCards: {
      toArray: mockGuestCardsToArray,
      clear: mockClearCards,
      count: mockCount,
    },
    guestStats: {
      toArray: mockGuestStatsToArray,
      clear: mockClearStats,
      count: mockGuestStatsCount,
    },
    guestJourneyProgress: {
      toArray: mockGuestJourneyToArray,
      clear: mockClearJourney,
      count: mockGuestJourneyCount,
    },
    guestReadingProgress: {
      toArray: mockGuestReadingToArray,
      clear: mockClearReading,
      count: mockGuestReadingCount,
    },
    guestLessonCompletions: {
      toArray: mockGuestCompletionsToArray,
      clear: mockClearCompletions,
      count: mockGuestCompletionsCount,
    },
  })),
  generateGuestId: vi.fn(() => `guest_test_${Date.now()}`),
}));

function resetGuestEnvAndMocks() {
  vi.clearAllMocks();
  mockClearCards.mockResolvedValue(undefined);
  mockClearStats.mockResolvedValue(undefined);
  mockClearJourney.mockResolvedValue(undefined);
  mockClearReading.mockResolvedValue(undefined);
  mockClearCompletions.mockResolvedValue(undefined);
  mockGuestCardsToArray.mockResolvedValue([]);
  mockGuestStatsToArray.mockResolvedValue([]);
  mockGuestJourneyToArray.mockResolvedValue([]);
  mockGuestReadingToArray.mockResolvedValue([]);
  mockGuestCompletionsToArray.mockResolvedValue([]);
  mockCount.mockResolvedValue(0);
  mockGuestStatsCount.mockResolvedValue(0);
  mockGuestJourneyCount.mockResolvedValue(0);
  mockGuestReadingCount.mockResolvedValue(0);
  mockGuestCompletionsCount.mockResolvedValue(0);

  if (typeof window !== "undefined" && typeof window.localStorage !== "undefined") {
    window.localStorage.clear();
  }
  if (typeof document !== "undefined") {
    document.cookie = "chunkmaster_active_level=; Max-Age=0";
  }
}

function stubBrowserStorage(initial: { localStorage?: Record<string, string>; cookie?: string } = {}) {
  const store = new Map<string, string>(Object.entries(initial.localStorage ?? {}));
  const storageMock = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
  const docMock = {
    cookie: initial.cookie ?? "",
  };
  vi.stubGlobal("localStorage", storageMock);
  vi.stubGlobal("window", { localStorage: storageMock });
  vi.stubGlobal("document", docMock);
  return { storageMock, docMock };
}


// ─── Fetch Mock ───────────────────────────────────────────────────────────────

const mockFetch = vi.fn();

// ─── Import after mocks ───────────────────────────────────────────────────────

import { migrateGuestData, hasGuestData } from "@/lib/db/migrate-guest-data";

// ─── Fixtures ─────────────────────────────────────────────────────────────────

const fakeCards = [
  { id: "card1", chunk: "hello", meaning: "greeting", fsrsState: 0, stability: 0, difficulty: 0, elapsedDays: 0, scheduledDays: 0, reps: 0, lapses: 0, learningSteps: 0, due: new Date().toISOString(), lastReview: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), wordType: "N/A", tense: "N/A", language: "en-US" },
  { id: "card2", chunk: "world", meaning: "planet", fsrsState: 0, stability: 0, difficulty: 0, elapsedDays: 0, scheduledDays: 0, reps: 0, lapses: 0, learningSteps: 0, due: new Date().toISOString(), lastReview: null, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), wordType: "N/A", tense: "N/A", language: "en-US" },
];

const fakeStats = [
  { date: "2024-06-01", cardsStudied: 5, correctCount: 4, sessionMinutes: 10 },
];

const fakeJourney = [
  { level: "A1", progress: 10, dailyTarget: 5, isActive: true, lastUnlock: "2024-06-01" },
];

const fakeCompletions = [
  {
    id: "VOCAB_UNIT:vocab:b1:u1",
    contentType: "VOCAB_UNIT" as const,
    contentId: "vocab:b1:u1",
    level: "A1" as const,
    score: 90,
    completedAt: "2026-11-26T10:00:00.000Z",
  },
];

function mockApiSuccess(cardsMigrated = 2, statsMigrated = 1) {
  mockFetch.mockResolvedValueOnce({
    ok: true,
    json: async () => ({ success: true, cardsMigrated, statsMigrated }),
  });
}

function mockApiFailure(status = 500) {
  mockFetch.mockResolvedValueOnce({
    ok: false,
    status,
    json: async () => ({ error: "Migration failed" }),
  });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("migrateGuestData", () => {
  beforeEach(() => {
    resetGuestEnvAndMocks();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("G1-2 — migrates cards and returns success result", async () => {
    mockGuestCardsToArray.mockResolvedValue(fakeCards);
    mockGuestStatsToArray.mockResolvedValue([]);
    mockGuestJourneyToArray.mockResolvedValue([]);
    mockApiSuccess(2, 0);

    const result = await migrateGuestData();

    expect(result.success).toBe(true);
    expect(result.cardsMigrated).toBe(2);
    expect(mockFetch).toHaveBeenCalledOnce();
  });

  it("G1-2b — forwards optional meaningAr on guest cards to /api/migrate", async () => {
    const cardsWithAr = [
      { ...fakeCards[0], meaningAr: "مرحبا" },
      { ...fakeCards[1], meaningAr: null },
    ];
    mockGuestCardsToArray.mockResolvedValue(cardsWithAr);
    mockGuestStatsToArray.mockResolvedValue([]);
    mockGuestJourneyToArray.mockResolvedValue([]);
    mockApiSuccess(2, 0);

    const result = await migrateGuestData();

    expect(result.success).toBe(true);
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.cards[0].meaningAr).toBe("مرحبا");
    expect(body.cards[1].meaningAr).toBeNull();
  });

  it("G1-3 — migrates journey progress", async () => {
    mockGuestCardsToArray.mockResolvedValue([]);
    mockGuestStatsToArray.mockResolvedValue([]);
    mockGuestJourneyToArray.mockResolvedValue(fakeJourney);
    mockApiSuccess(0, 0);

    const result = await migrateGuestData();

    expect(result.success).toBe(true);
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.journeyProgress).toEqual(fakeJourney);
  });

  it("G1-4 — migrates stats", async () => {
    mockGuestCardsToArray.mockResolvedValue([]);
    mockGuestStatsToArray.mockResolvedValue(fakeStats);
    mockGuestJourneyToArray.mockResolvedValue([]);
    mockApiSuccess(0, 1);

    const result = await migrateGuestData();

    expect(result.success).toBe(true);
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.stats).toEqual(fakeStats);
  });

  it("G1-5 — clears all five IndexedDB tables after successful migration", async () => {
    mockGuestCardsToArray.mockResolvedValue(fakeCards);
    mockGuestStatsToArray.mockResolvedValue(fakeStats);
    mockGuestJourneyToArray.mockResolvedValue(fakeJourney);
    mockGuestCompletionsToArray.mockResolvedValue(fakeCompletions);
    mockApiSuccess(2, 1);

    await migrateGuestData();

    // All five tables should be cleared once each
    expect(mockClearCards).toHaveBeenCalledTimes(1);
    expect(mockClearStats).toHaveBeenCalledTimes(1);
    expect(mockClearJourney).toHaveBeenCalledTimes(1);
    expect(mockClearReading).toHaveBeenCalledTimes(1);
    expect(mockClearCompletions).toHaveBeenCalledTimes(1);
  });

  it("G1-6 ⭐ CRITICAL — does NOT clear IndexedDB when API fails", async () => {
    mockGuestCardsToArray.mockResolvedValue(fakeCards);
    mockGuestStatsToArray.mockResolvedValue(fakeStats);
    mockGuestJourneyToArray.mockResolvedValue(fakeJourney);
    mockApiFailure(500);

    const result = await migrateGuestData();

    expect(result.success).toBe(false);
    // 🔴 THE MOST IMPORTANT ASSERTION: clear must never be called on failure
    expect(mockClearCards).not.toHaveBeenCalled();
    expect(mockClearStats).not.toHaveBeenCalled();
    expect(mockClearJourney).not.toHaveBeenCalled();
    expect(mockClearReading).not.toHaveBeenCalled();
    expect(mockClearCompletions).not.toHaveBeenCalled();
  });

  it("G1-7 — handles guest with no data (skips API call)", async () => {
    // All arrays empty — no data to migrate
    const result = await migrateGuestData();

    expect(result.success).toBe(true);
    expect(result.cardsMigrated).toBe(0);
    expect(result.statsMigrated).toBe(0);
    // Should NOT call the API at all
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("G1-8 — returns cardsMigrated count from server response", async () => {
    mockGuestCardsToArray.mockResolvedValue(fakeCards);
    mockGuestStatsToArray.mockResolvedValue([]);
    mockGuestJourneyToArray.mockResolvedValue([]);
    mockApiSuccess(2, 0);

    const result = await migrateGuestData();

    expect(result.cardsMigrated).toBe(2); // from server response
  });

  it("G1-9 — calls onProgress with 'migrating' then 'done'", async () => {
    mockGuestCardsToArray.mockResolvedValue(fakeCards);
    mockGuestStatsToArray.mockResolvedValue([]);
    mockGuestJourneyToArray.mockResolvedValue([]);
    mockApiSuccess(2, 0);

    const progressCalls: string[] = [];
    await migrateGuestData((status) => progressCalls.push(status));

    expect(progressCalls[0]).toBe("migrating");
    expect(progressCalls[progressCalls.length - 1]).toBe("done");
  });

  it("G1-10 — calls onProgress with 'error' when API fails", async () => {
    mockGuestCardsToArray.mockResolvedValue(fakeCards);
    mockGuestStatsToArray.mockResolvedValue([]);
    mockGuestJourneyToArray.mockResolvedValue([]);
    mockApiFailure();

    const progressCalls: string[] = [];
    await migrateGuestData((status) => progressCalls.push(status));

    expect(progressCalls).toContain("error");
  });

  it("G1-15 — includes lessonCompletions and activeLevel in POST /api/migrate payload and clears all 5 tables on success", async () => {
    stubBrowserStorage({ localStorage: { chunkmaster_active_level: "A2" } });
    mockGuestCompletionsToArray.mockResolvedValue(fakeCompletions);
    mockApiSuccess(0, 0);

    const result = await migrateGuestData();

    expect(result.success).toBe(true);
    expect(mockFetch).toHaveBeenCalledOnce();
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.lessonCompletions).toHaveLength(1);
    expect(body.lessonCompletions[0]).toMatchObject({
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u1",
      level: "A1",
      score: 90,
    });
    expect(body.activeLevel).toBe("A2");
    expect(mockClearCards).toHaveBeenCalledTimes(1);
    expect(mockClearStats).toHaveBeenCalledTimes(1);
    expect(mockClearJourney).toHaveBeenCalledTimes(1);
    expect(mockClearReading).toHaveBeenCalledTimes(1);
    expect(mockClearCompletions).toHaveBeenCalledTimes(1);
  });

  it("G1-16 — clears all 5 tables when server returns 'Migration has already completed'", async () => {
    mockGuestCompletionsToArray.mockResolvedValue(fakeCompletions);
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 409,
      json: async () => ({ error: "Migration has already completed" }),
    });

    const result = await migrateGuestData();

    expect(result.success).toBe(true);
    expect(mockClearCards).toHaveBeenCalledTimes(1);
    expect(mockClearStats).toHaveBeenCalledTimes(1);
    expect(mockClearJourney).toHaveBeenCalledTimes(1);
    expect(mockClearReading).toHaveBeenCalledTimes(1);
    expect(mockClearCompletions).toHaveBeenCalledTimes(1);
  });

  it("G1-17 — NEVER clears tables when lessonCompletions migration fails with 500", async () => {
    mockGuestCompletionsToArray.mockResolvedValue(fakeCompletions);
    mockApiFailure(500);

    const result = await migrateGuestData();

    expect(result.success).toBe(false);
    expect(mockClearCards).not.toHaveBeenCalled();
    expect(mockClearStats).not.toHaveBeenCalled();
    expect(mockClearJourney).not.toHaveBeenCalled();
    expect(mockClearReading).not.toHaveBeenCalled();
    expect(mockClearCompletions).not.toHaveBeenCalled();
  });
});

describe("hasGuestData", () => {
  beforeEach(() => {
    resetGuestEnvAndMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("G1-11 — returns true when guestCards count > 0", async () => {
    mockCount.mockResolvedValue(5);
    const result = await hasGuestData();
    expect(result).toBe(true);
  });

  it("G1-12 — returns false when all 5 tables are 0 and no activeLevel is saved", async () => {
    const result = await hasGuestData();
    expect(result).toBe(false);
  });

  it("G1-18 — returns true when guestCards is 0 and guestLessonCompletions count === 2", async () => {
    mockCount.mockResolvedValue(0);
    mockGuestCompletionsCount.mockResolvedValue(2);
    const result = await hasGuestData();
    expect(result).toBe(true);
  });

  it("G1-19 — returns true when guestCards is 0 and reading/stats/journey counts > 0", async () => {
    mockGuestReadingCount.mockResolvedValueOnce(1);
    expect(await hasGuestData()).toBe(true);

    resetGuestEnvAndMocks();
    mockGuestStatsCount.mockResolvedValueOnce(1);
    expect(await hasGuestData()).toBe(true);

    resetGuestEnvAndMocks();
    mockGuestJourneyCount.mockResolvedValueOnce(1);
    expect(await hasGuestData()).toBe(true);
  });

  it("G1-20 — returns true when all 5 tables are 0 and localStorage or cookie has chunkmaster_active_level=A2", async () => {
    stubBrowserStorage({ localStorage: { chunkmaster_active_level: "A2" } });
    expect(await hasGuestData()).toBe(true);

    vi.unstubAllGlobals();
    stubBrowserStorage({ cookie: "chunkmaster_active_level=A2; Path=/" });
    expect(await hasGuestData()).toBe(true);
  });

  it("G1-13 — returns false when DB throws (catch branch)", async () => {
    // Simulate getGuestDb() itself throwing
    const { getGuestDb } = await import("@/lib/db/guest-db");
    vi.mocked(getGuestDb).mockImplementationOnce(() => {
      throw new Error("IndexedDB unavailable");
    });
    const result = await hasGuestData();
    expect(result).toBe(false); // must not throw — catch branch returns false
  });
});

describe("migrateGuestData — catch branch", () => {
  beforeEach(() => {
    resetGuestEnvAndMocks();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("G1-14 — returns error result when an unexpected exception is thrown", async () => {
    // Make the Promise.all throw by rejecting all Dexie reads
    mockGuestCardsToArray.mockRejectedValueOnce(new Error("Dexie crashed"));

    const progressCalls: string[] = [];
    const result = await migrateGuestData((status) => progressCalls.push(status));

    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
    expect(progressCalls).toContain("error");
    expect(mockClearCards).not.toHaveBeenCalled(); // data must never be wiped
    expect(mockClearStats).not.toHaveBeenCalled();
    expect(mockClearJourney).not.toHaveBeenCalled();
    expect(mockClearReading).not.toHaveBeenCalled();
    expect(mockClearCompletions).not.toHaveBeenCalled();
  });
});
