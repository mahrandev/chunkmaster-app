/**
 * __tests__/api/cards-review.test.ts
 *
 * Integration tests for POST /api/cards/review
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

import { POST } from "@/app/api/cards/review/route";
import { POST as undo } from "@/app/api/cards/review/undo/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession } from "../helpers/test-auth";
import { createNewCardFields } from "@/lib/srs";
import { todayString } from "@/lib/utils";

const TEST_USER_ID = randomUUID();
const OTHER_USER_ID = randomUUID();

beforeAll(async () => {
  await createTestUser(TEST_USER_ID);
  await createTestUser(OTHER_USER_ID);
});

afterAll(async () => {
  await cleanupTestData(TEST_USER_ID);
  await cleanupTestData(OTHER_USER_ID);
});

async function seedCard(userId = TEST_USER_ID) {
  return testPrisma.card.create({
    data: {
      userId,
      chunk: "tenacity",
      meaning: "determination and persistence",
      tense: "N/A",
      wordType: "N/A",
      language: "en-US",
      ...createNewCardFields(),
    },
  });
}

function makeReviewRequest(body: object) {
  return new NextRequest("http://localhost:3000/api/cards/review", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

// ─── E3: POST /api/cards/review ──────────────────────────────────────────────

describe("POST /api/cards/review", () => {
  it("restores the previous schedule using the log returned by a review", async () => {
    mockSession(TEST_USER_ID);
    const card = await seedCard();
    const review = await POST(makeReviewRequest({ cardId: card.id, rating: 4 }));
    const { reviewLogId } = await review.json();
    expect(reviewLogId).toBeTruthy();
    const restored = await undo(makeReviewRequest({ cardId: card.id, reviewLogId, wasCorrect: true }));
    expect(restored.status).toBe(200);
    expect((await restored.json()).card).toMatchObject({
      reps: card.reps, due: card.due.toISOString(), fsrsState: card.fsrsState,
    });
    expect(await testPrisma.reviewLog.findUnique({ where: { id: reviewLogId } })).toBeNull();
    await testPrisma.card.delete({ where: { id: card.id } });
  });

  it("E3-1 — updates SRS state after Rating.Good (reps increases)", async () => {
    mockSession(TEST_USER_ID);
    const card = await seedCard();

    const req = makeReviewRequest({ cardId: card.id, rating: 3 }); // 3 = Good
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.card).toBeDefined();
    expect(data.card.reps).toBeGreaterThan(card.reps); // reps increased
    expect(new Date(data.card.due).getTime()).toBeGreaterThan(Date.now()); // due in future
    expect(data.due).toBeDefined();

    await testPrisma.card.delete({ where: { id: card.id } });
  });

  it("E3-2 — creates/updates StudyStat record", async () => {
    mockSession(TEST_USER_ID);
    const card = await seedCard();

    const req = makeReviewRequest({ cardId: card.id, rating: 3 });
    await POST(req);

    const today = todayString();
    const stat = await testPrisma.studyStat.findUnique({
      where: { userId_date: { userId: TEST_USER_ID, date: today } },
    });

    expect(stat).not.toBeNull();
    expect(stat!.cardsStudied).toBeGreaterThanOrEqual(1);

    await testPrisma.card.delete({ where: { id: card.id } });
  });

  it("E3-3 — returns 404 for non-existent cardId", async () => {
    mockSession(TEST_USER_ID);
    const req = makeReviewRequest({ cardId: randomUUID(), rating: 3 });
    const res = await POST(req);
    expect(res.status).toBe(404);
  });

  it("E3-4 — returns 403 for another user's card", async () => {
    mockSession(TEST_USER_ID);
    const otherCard = await seedCard(OTHER_USER_ID);

    const req = makeReviewRequest({ cardId: otherCard.id, rating: 3 });
    const res = await POST(req);
    expect(res.status).toBe(403);

    await testPrisma.card.delete({ where: { id: otherCard.id } });
  });

  it("E3-5 — returns 400 for invalid rating (5 is not valid)", async () => {
    mockSession(TEST_USER_ID);
    const card = await seedCard();

    const req = makeReviewRequest({ cardId: card.id, rating: 5 });
    const res = await POST(req);
    expect(res.status).toBe(400);

    await testPrisma.card.delete({ where: { id: card.id } });
  });

  it("E3-6 — returns 400 for malformed JSON body", async () => {
    mockSession(TEST_USER_ID);
    const req = new NextRequest("http://localhost:3000/api/cards/review", {
      method: "POST",
      body: "not-json{{{",
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});

const XP_USER_ID = randomUUID();

describe("POST /api/cards/review XP side effects", () => {
  beforeAll(async () => {
    await createTestUser(XP_USER_ID);
  });

  afterAll(async () => {
    await cleanupTestData(XP_USER_ID);
  });

  async function seedDueCard(chunk: string) {
    return testPrisma.card.create({
      data: {
        userId: XP_USER_ID,
        chunk,
        meaning: `${chunk} meaning`,
        tense: "N/A",
        wordType: "N/A",
        language: "en-US",
        ...createNewCardFields(),
        due: new Date(Date.now() - 60_000),
      },
    });
  }

  it("records review XP in User and XpEvent without clean bonus while another due card remains", async () => {
    mockSession(XP_USER_ID);
    const reviewed = await seedDueCard(`xp-review-${randomUUID()}`);
    await seedDueCard(`xp-review-remaining-${randomUUID()}`);

    const res = await POST(makeReviewRequest({ cardId: reviewed.id, rating: 3 }));
    const data = await res.json();

    const user = await testPrisma.user.findUnique({
      where: { id: XP_USER_ID },
      select: { xp: true },
    });
    const reviewEvents = await testPrisma.xpEvent.findMany({
      where: { userId: XP_USER_ID, reason: "card_review" },
    });
    const cleanBonusEvents = await testPrisma.xpEvent.findMany({
      where: { userId: XP_USER_ID, reason: "clean_bonus" },
    });

    expect(res.status).toBe(200);
    expect(data.xpAwarded).toBe(1);
    expect(user?.xp).toBe(1);
    expect(reviewEvents).toHaveLength(1);
    expect(reviewEvents[0].amount).toBe(1);
    expect(cleanBonusEvents).toHaveLength(0);

    await testPrisma.card.deleteMany({ where: { userId: XP_USER_ID } });
    await testPrisma.xpEvent.deleteMany({ where: { userId: XP_USER_ID } });
    await testPrisma.studyStat.deleteMany({ where: { userId: XP_USER_ID } });
    await testPrisma.user.update({ where: { id: XP_USER_ID }, data: { xp: 0 } });
  });

  it("awards the daily clean bonus only once", async () => {
    mockSession(XP_USER_ID);
    const firstCard = await seedDueCard(`xp-clean-first-${randomUUID()}`);

    const first = await POST(makeReviewRequest({ cardId: firstCard.id, rating: 3 }));
    const firstData = await first.json();

    const secondCard = await seedDueCard(`xp-clean-second-${randomUUID()}`);
    const second = await POST(makeReviewRequest({ cardId: secondCard.id, rating: 3 }));
    const secondData = await second.json();

    const user = await testPrisma.user.findUnique({
      where: { id: XP_USER_ID },
      select: { xp: true },
    });
    const cleanBonusCount = await testPrisma.xpEvent.count({
      where: { userId: XP_USER_ID, reason: "clean_bonus" },
    });
    const stat = await testPrisma.studyStat.findFirst({
      where: { userId: XP_USER_ID },
    });

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(firstData.xpAwarded).toBe(6);
    expect(secondData.xpAwarded).toBe(1);
    expect(user?.xp).toBe(7);
    expect(cleanBonusCount).toBe(1);
    expect(stat?.cleanBonusAwarded).toBe(true);
  });
});

const REVIEW_LOG_USER_ID = randomUUID();

describe("POST /api/cards/review SRS consistency regressions", () => {
  beforeAll(async () => {
    await createTestUser(REVIEW_LOG_USER_ID);
  });

  afterAll(async () => {
    await cleanupTestData(REVIEW_LOG_USER_ID);
  });

  async function seedDueCard(chunk: string) {
    return testPrisma.card.create({
      data: {
        userId: REVIEW_LOG_USER_ID,
        chunk,
        meaning: `${chunk} meaning`,
        tense: "N/A",
        wordType: "N/A",
        language: "en-US",
        ...createNewCardFields(),
        due: new Date(Date.now() - 60_000),
      },
    });
  }

  it("creates a ReviewLog entry with previous and next SRS state", async () => {
    mockSession(REVIEW_LOG_USER_ID);
    const card = await seedDueCard(`review-log-${randomUUID()}`);

    const res = await POST(makeReviewRequest({ cardId: card.id, rating: 3 }));
    const data = await res.json();

    const logs = await testPrisma.$queryRawUnsafe<Array<{
      cardId: string;
      userId: string;
      rating: number;
      previousState: { reps?: number; fsrsState?: number };
      nextState: { reps?: number; fsrsState?: number };
      fsrsLog: { rating?: number };
    }>>(
      'SELECT "cardId", "userId", "rating", "previousState", "nextState", "fsrsLog" FROM "ReviewLog" WHERE "cardId" = $1',
      card.id
    );

    expect(res.status).toBe(200);
    expect(data.card.reps).toBeGreaterThan(card.reps);
    expect(logs).toHaveLength(1);
    expect(logs[0]).toMatchObject({
      cardId: card.id,
      userId: REVIEW_LOG_USER_ID,
      rating: 3,
    });
    expect(logs[0].previousState.reps).toBe(card.reps);
    expect(logs[0].nextState.reps).toBe(data.card.reps);
    expect(logs[0].fsrsLog.rating).toBe(3);
  });

  it("does not double-apply SRS or XP for concurrent duplicate reviews", async () => {
    mockSession(REVIEW_LOG_USER_ID);
    const card = await seedDueCard(`review-conflict-${randomUUID()}`);
    const reviewEventsBefore = await testPrisma.xpEvent.count({
      where: { userId: REVIEW_LOG_USER_ID, reason: "card_review" },
    });

    const [first, second] = await Promise.all([
      POST(makeReviewRequest({ cardId: card.id, rating: 3 })),
      POST(makeReviewRequest({ cardId: card.id, rating: 3 })),
    ]);
    const statuses = [first.status, second.status].sort();

    const savedCard = await testPrisma.card.findUnique({ where: { id: card.id } });
    const reviewEvents = await testPrisma.xpEvent.count({
      where: { userId: REVIEW_LOG_USER_ID, reason: "card_review" },
    });
    const logs = await testPrisma.$queryRawUnsafe<Array<{ id: string }>>(
      'SELECT "id" FROM "ReviewLog" WHERE "cardId" = $1',
      card.id
    );

    expect(statuses).toEqual([200, 409]);
    expect(savedCard?.reps).toBe(1);
    expect(reviewEvents - reviewEventsBefore).toBe(1);
    expect(logs).toHaveLength(1);
  });
});
