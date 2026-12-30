/**
 * __tests__/api/migrate.test.ts
 *
 * Integration tests for POST /api/migrate (server-side migration endpoint)
 * Uses real Neon test DB.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

import { POST } from "@/app/api/migrate/route";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";

const TEST_USER_ID = randomUUID();

beforeAll(async () => {
  await createTestUser(TEST_USER_ID);
});

afterAll(async () => {
  await cleanupTestData(TEST_USER_ID);
});

beforeEach(async () => {
  // Reset user-specific state before each test case to avoid contamination.
  await testPrisma.xpEvent.deleteMany({ where: { userId: TEST_USER_ID } });
  await testPrisma.userLessonCompletion.deleteMany({ where: { userId: TEST_USER_ID } });
  await testPrisma.readingProgress.deleteMany({ where: { userId: TEST_USER_ID } });
  await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  await testPrisma.studyStat.deleteMany({ where: { userId: TEST_USER_ID } });
  await testPrisma.journeyProgress.deleteMany({ where: { userId: TEST_USER_ID } });
  await testPrisma.user.update({
    where: { id: TEST_USER_ID },
    data: { migratedAt: null, xp: 0, cefrLevel: null },
  });
});

function makePost(body: object) {
  return new NextRequest("http://localhost:3000/api/migrate", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function makeGuestCards(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: `guest_${i}_${randomUUID().slice(0, 8)}`,
    chunk: `word_${i}_${randomUUID().slice(0, 8)}`,
    meaning: `meaning ${i}`,
    wordType: "N/A",
    tense: "N/A",
    language: "en-US",
    fsrsState: 0,
    stability: 0,
    difficulty: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    learningSteps: 0,
    due: new Date().toISOString(),
    lastReview: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }));
}

// ─── G2 ──────────────────────────────────────────────────────────────────────

describe("POST /api/migrate", () => {
  it("G2-1 — migrates cards successfully and returns cardsMigrated count", async () => {
    mockSession(TEST_USER_ID);
    const cards = makeGuestCards(3);

    const res = await POST(makePost({ cards, stats: [], journeyProgress: [] }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.cardsMigrated).toBe(3);

    // Verify in DB
    const dbCards = await testPrisma.card.findMany({ where: { userId: TEST_USER_ID } });
    expect(dbCards.length).toBeGreaterThanOrEqual(3);

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("G2-2 — returns 413 when cards exceed MAX_CARDS (5000)", async () => {
    mockSession(TEST_USER_ID);
    // Only need to exceed the limit in the array — actual content doesn't matter
    const oversizedCards = Array.from({ length: 5001 }, (_, i) => ({ id: `g${i}` }));

    const res = await POST(makePost({ cards: oversizedCards }));
    expect(res.status).toBe(413);
  });

  it("G2-3 — double migration prevention: second migration returns alreadyMigrated", async () => {
    mockSession(TEST_USER_ID);
    const cards = makeGuestCards(2);

    // First migration
    const res1 = await POST(makePost({ cards }));
    const data1 = await res1.json();
    expect(res1.status).toBe(200);
    expect(data1.cardsMigrated).toBe(2);

    // Second migration with same data should not merge anything again.
    const res2 = await POST(makePost({ cards }));
    const data2 = await res2.json();

    expect(res2.status).toBe(200);
    expect(data2.success).toBe(true);
    expect(data2.alreadyMigrated).toBe(true);
    expect(data2.cardsMigrated).toBe(0);
    expect(data2.xpMigrated).toBe(0);

    // Verify in DB
    const dbCards = await testPrisma.card.findMany({ where: { userId: TEST_USER_ID } });
    expect(dbCards.length).toBe(2);
    const user = await testPrisma.user.findUnique({
      where: { id: TEST_USER_ID },
      select: { xp: true },
    });
    const migrationEvents = await testPrisma.xpEvent.findMany({
      where: { userId: TEST_USER_ID, reason: "guest_migration" },
    });
    expect(user?.xp).toBe(2);
    expect(migrationEvents).toHaveLength(1);
    expect(migrationEvents[0].amount).toBe(2);

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
    await testPrisma.xpEvent.deleteMany({ where: { userId: TEST_USER_ID } });
    // Reset user migratedAt
    await testPrisma.user.update({
      where: { id: TEST_USER_ID },
      data: { migratedAt: null, xp: 0 },
    });
  });

  it("G2-4 — stats upsert increments cardsStudied (not overwrite)", async () => {
    mockSession(TEST_USER_ID);
    const date = "2024-06-15";

    // First migration: 5 cards studied
    await POST(makePost({ stats: [{ date, cardsStudied: 5, correctCount: 4, sessionMinutes: 10 }] }));

    // Reset user migratedAt to null to simulate second migration request bypassing double migration guard
    await testPrisma.user.update({
      where: { id: TEST_USER_ID },
      data: { migratedAt: null },
    });

    // Second migration: 3 more cards studied
    await POST(makePost({ stats: [{ date, cardsStudied: 3, correctCount: 2, sessionMinutes: 5 }] }));

    const stat = await testPrisma.studyStat.findUnique({
      where: { userId_date: { userId: TEST_USER_ID, date } },
    });

    // Should be 5 + 3 = 8 (increment, not overwrite)
    expect(stat!.cardsStudied).toBe(8);

    await testPrisma.studyStat.deleteMany({ where: { userId: TEST_USER_ID } });
    // Reset user migratedAt
    await testPrisma.user.update({
      where: { id: TEST_USER_ID },
      data: { migratedAt: null },
    });
  });

  it("G2-7 — LWW keeps newer DB card when guest card is older", async () => {
    mockSession(TEST_USER_ID);
    const chunk = `lww-keep-${randomUUID()}`;
    const existing = await testPrisma.card.create({
      data: {
        userId: TEST_USER_ID,
        chunk,
        meaning: "newer database meaning",
        updatedAt: new Date("2026-06-20T10:00:00.000Z"),
      },
    });
    const guest = {
      ...makeGuestCards(1)[0],
      id: existing.id,
      chunk,
      meaning: "older guest meaning",
      updatedAt: "2026-06-19T10:00:00.000Z",
    };

    const res = await POST(makePost({ cards: [guest] }));
    const data = await res.json();
    const dbCard = await testPrisma.card.findUnique({ where: { id: existing.id } });

    expect(res.status).toBe(200);
    expect(data.cardsMigrated).toBe(0);
    expect(data.xpMigrated).toBe(0);
    expect(dbCard?.meaning).toBe("newer database meaning");
  });

  it("G2-8 — LWW replaces older DB card when guest card is newer", async () => {
    mockSession(TEST_USER_ID);
    const chunk = `lww-replace-${randomUUID()}`;
    const existing = await testPrisma.card.create({
      data: {
        userId: TEST_USER_ID,
        chunk,
        meaning: "older database meaning",
        updatedAt: new Date("2026-06-19T10:00:00.000Z"),
      },
    });
    const guest = {
      ...makeGuestCards(1)[0],
      id: existing.id,
      chunk,
      meaning: "newer guest meaning",
      reps: 3,
      updatedAt: "2026-06-20T10:00:00.000Z",
    };

    const res = await POST(makePost({ cards: [guest] }));
    const data = await res.json();
    const dbCard = await testPrisma.card.findUnique({ where: { id: existing.id } });

    expect(res.status).toBe(200);
    expect(data.cardsMigrated).toBe(1);
    expect(data.xpMigrated).toBe(4);
    expect(dbCard?.meaning).toBe("newer guest meaning");
    expect(dbCard?.reps).toBe(3);
  });

  it("G2-9 — retroactive XP includes migrated cards, reps, and stats", async () => {
    mockSession(TEST_USER_ID);
    const cards = makeGuestCards(2).map((card, index) => ({
      ...card,
      reps: index === 0 ? 2 : 3,
    }));
    const stats = [
      { date: "2024-06-01", cardsStudied: 5, correctCount: 4, sessionMinutes: 10 },
      { date: "2024-06-02", cardsStudied: 3, correctCount: 2, sessionMinutes: 8 },
    ];

    const res = await POST(makePost({ cards, stats }));
    const data = await res.json();

    const user = await testPrisma.user.findUnique({
      where: { id: TEST_USER_ID },
      select: { xp: true },
    });
    const event = await testPrisma.xpEvent.findFirst({
      where: { userId: TEST_USER_ID, reason: "guest_migration" },
    });

    expect(res.status).toBe(200);
    expect(data.cardsMigrated).toBe(2);
    expect(data.statsMigrated).toBe(2);
    expect(data.xpMigrated).toBe(17);
    expect(user?.xp).toBe(17);
    expect(event?.amount).toBe(17);
  });

  it("G2-10 — migration XP is capped at 1000", async () => {
    mockSession(TEST_USER_ID);
    const cards = [
      {
        ...makeGuestCards(1)[0],
        reps: 10_000,
      },
    ];

    const res = await POST(makePost({ cards }));
    const data = await res.json();

    const user = await testPrisma.user.findUnique({
      where: { id: TEST_USER_ID },
      select: { xp: true },
    });
    const event = await testPrisma.xpEvent.findFirst({
      where: { userId: TEST_USER_ID, reason: "guest_migration" },
    });

    expect(res.status).toBe(200);
    expect(data.cardsMigrated).toBe(1);
    expect(data.xpMigrated).toBe(1000);
    expect(user?.xp).toBe(1000);
    expect(event?.amount).toBe(1000);
  });

  it("G2-5 — returns 401 when unauthenticated", async () => {
    mockUnauthenticated();
    const res = await POST(makePost({ cards: [] }));
    expect(res.status).toBe(401);
  });

  it("G2-6 — returns 400 for malformed JSON body", async () => {
    mockSession(TEST_USER_ID);
    const req = new NextRequest("http://localhost:3000/api/migrate", {
      method: "POST",
      body: "{{invalid-json",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("G2-11 — migrates valid lessonCompletions, ignores invalid or <80 VOCAB_UNIT, returns 413 over 1000", async () => {
    mockSession(TEST_USER_ID);
    const firstClip = SHADOWING_CLIPS[0];

    const res = await POST(
      makePost({
        lessonCompletions: [
          {
            contentType: "VOCAB_UNIT",
            contentId: "vocab:b1:u1",
            level: "A1",
            score: 80,
            completedAt: "2026-11-20T10:00:00.000Z",
          },
          {
            contentType: "SHADOWING",
            contentId: firstClip.id,
            level: firstClip.difficulty,
            score: null,
            completedAt: "2026-11-21T10:00:00.000Z",
          },
          {
            contentType: "VOCAB_UNIT",
            contentId: "bad-id",
            level: "A1",
            score: 100,
            completedAt: "2026-11-21T10:00:00.000Z",
          },
          {
            contentType: "VOCAB_UNIT",
            contentId: "vocab:b1:u2",
            level: "A1",
            score: 79,
            completedAt: "2026-11-21T10:00:00.000Z",
          },
        ],
      })
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.completionsMigrated).toBe(2);

    const saved = await testPrisma.userLessonCompletion.findMany({
      where: { userId: TEST_USER_ID },
    });
    expect(saved).toHaveLength(2);
    expect(saved.map((item: { contentId: string }) => item.contentId).sort()).toEqual(
      ["vocab:b1:u1", firstClip.id].sort()
    );

    const oversized = Array.from({ length: 1001 }, (_, i) => ({
      contentType: "VOCAB_UNIT",
      contentId: `vocab:b1:u${(i % 30) + 1}`,
    }));
    const oversizedRes = await POST(makePost({ lessonCompletions: oversized }));
    expect(oversizedRes.status).toBe(413);
  });

  it("G2-12 — readingProgress keeps newer DB progressPercentage/chapterIndex while monotonically raising maxProgressPercentage", async () => {
    mockSession(TEST_USER_ID);

    await testPrisma.readingProgress.create({
      data: {
        userId: TEST_USER_ID,
        itemId: "alice_wonderland",
        itemType: "BOOK",
        chapterIndex: 4,
        paragraphIndex: 12,
        progressPercentage: 30,
        maxProgressPercentage: 30,
        updatedAt: new Date("2026-06-20T10:00:00.000Z"),
      },
    });

    const res = await POST(
      makePost({
        readingProgress: [
          {
            itemId: "alice_wonderland",
            itemType: "BOOK",
            chapterIndex: 1,
            paragraphIndex: 2,
            progressPercentage: 10,
            maxProgressPercentage: 100,
            updatedAt: "2026-06-19T10:00:00.000Z",
          },
        ],
      })
    );

    expect(res.status).toBe(200);
    const dbProgress = await testPrisma.readingProgress.findUnique({
      where: {
        userId_itemId: { userId: TEST_USER_ID, itemId: "alice_wonderland" },
      },
    });
    expect(dbProgress?.progressPercentage).toBe(30);
    expect(dbProgress?.chapterIndex).toBe(4);
    expect(dbProgress?.maxProgressPercentage).toBe(100);
  });

  it("G2-13 — sets User.cefrLevel clamped C1 -> B2 when null, and does not overwrite existing cefrLevel", async () => {
    mockSession(TEST_USER_ID);

    const res1 = await POST(makePost({ cards: [], activeLevel: "C1" }));
    expect(res1.status).toBe(200);

    const user1 = await testPrisma.user.findUnique({
      where: { id: TEST_USER_ID },
      select: { cefrLevel: true },
    });
    expect(user1?.cefrLevel).toBe("B2");

    await testPrisma.user.update({
      where: { id: TEST_USER_ID },
      data: { migratedAt: null, cefrLevel: "A2" },
    });

    const res2 = await POST(makePost({ cards: [], activeLevel: "B1" }));
    expect(res2.status).toBe(200);

    const user2 = await testPrisma.user.findUnique({
      where: { id: TEST_USER_ID },
      select: { cefrLevel: true },
    });
    expect(user2?.cefrLevel).toBe("A2");
  });

  it("G2-14 — preserves max score across duplicate VOCAB_UNIT items within a single lessonCompletions batch ([80, 100, 90] -> 100)", async () => {
    mockSession(TEST_USER_ID);

    const res = await POST(
      makePost({
        lessonCompletions: [
          {
            contentType: "VOCAB_UNIT",
            contentId: "vocab:b1:u1",
            level: "A1",
            score: 80,
            completedAt: "2026-11-20T10:00:00.000Z",
          },
          {
            contentType: "VOCAB_UNIT",
            contentId: "vocab:b1:u1",
            level: "A1",
            score: 100,
            completedAt: "2026-11-21T10:00:00.000Z",
          },
          {
            contentType: "VOCAB_UNIT",
            contentId: "vocab:b1:u1",
            level: "A1",
            score: 90,
            completedAt: "2026-11-22T10:00:00.000Z",
          },
        ],
      })
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.completionsMigrated).toBe(1);

    const saved = await testPrisma.userLessonCompletion.findMany({
      where: {
        userId: TEST_USER_ID,
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b1:u1",
      },
    });
    expect(saved).toHaveLength(1);
    expect(saved[0].score).toBe(100);
  });

  it("G2-15 — merges guest B2 + C1 journeyProgress into one B2 row without duplicate key error and normalizes Journey: C1 cards", async () => {
    mockSession(TEST_USER_ID);

    const card = {
      ...makeGuestCards(1)[0],
      chunk: `c1-card-${randomUUID().slice(0, 8)}`,
      category: "Journey: C1",
    };

    const res = await POST(
      makePost({
        cards: [card],
        journeyProgress: [
          {
            level: "B2",
            progress: 120,
            dailyTarget: 10,
            lastUnlock: "2026-11-10",
            isActive: false,
          },
          {
            level: "C1",
            progress: 50,
            dailyTarget: 20,
            lastUnlock: "2026-11-12",
            isActive: true,
          },
        ],
      })
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.cardsMigrated).toBe(1);

    const dbProgress = await testPrisma.journeyProgress.findMany({
      where: { userId: TEST_USER_ID },
    });
    expect(dbProgress).toHaveLength(1);
    expect(dbProgress[0].level).toBe("B2");
    expect(dbProgress[0].progress).toBe(120);
    expect(dbProgress[0].dailyTarget).toBe(20);
    expect(dbProgress[0].isActive).toBe(true);

    const dbCard = await testPrisma.card.findFirst({
      where: { userId: TEST_USER_ID, chunk: card.chunk },
    });
    expect(dbCard?.category).toBe("Journey: B2");
  });

  it("G2-16 — converts C1-only guest journeyProgress to B2 with progress: 0", async () => {
    mockSession(TEST_USER_ID);

    const res = await POST(
      makePost({
        cards: [],
        journeyProgress: [
          {
            level: "C1",
            progress: 80,
            dailyTarget: 15,
            lastUnlock: "2026-11-12",
            isActive: true,
          },
        ],
      })
    );

    expect(res.status).toBe(200);

    const dbProgress = await testPrisma.journeyProgress.findMany({
      where: { userId: TEST_USER_ID },
    });
    expect(dbProgress).toHaveLength(1);
    expect(dbProgress[0].level).toBe("B2");
    expect(dbProgress[0].progress).toBe(0);
    expect(dbProgress[0].dailyTarget).toBe(15);
    expect(dbProgress[0].isActive).toBe(true);
  });
});
