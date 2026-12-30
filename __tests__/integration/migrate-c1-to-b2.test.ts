/**
 * __tests__/integration/migrate-c1-to-b2.test.ts
 *
 * Integration tests for scripts/migrate-c1-to-b2.ts against the isolated Neon test DB.
 * Verifies dry-run reporting (including shared certificates), C1-only & B2+C1 user migration,
 * orphan Journey: C1 cards, FSRS + ReviewLog preservation, and idempotency.
 */

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { randomUUID } from "crypto";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { applyC1Migration, inspectC1Migration } from "../../scripts/migrate-c1-to-b2";

const USER_C1_ONLY = randomUUID();
const USER_B2_AND_C1 = randomUUID();
const USER_ORPHAN_CARD = randomUUID();
const SCOPED_USER_IDS = [USER_C1_ONLY, USER_B2_AND_C1, USER_ORPHAN_CARD];

describe("scripts/migrate-c1-to-b2 (isolated test DB)", () => {
  const sharedToken = `tok_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  let c1CardId = "";
  let c1AttemptId = "";
  let sharedAttemptId = "";

  beforeAll(async () => {
    await Promise.all([
      createTestUser(USER_C1_ONLY),
      createTestUser(USER_B2_AND_C1),
      createTestUser(USER_ORPHAN_CARD),
    ]);

    await testPrisma.user.update({
      where: { id: USER_C1_ONLY },
      data: { cefrLevel: "C1" },
    });
    await testPrisma.user.update({
      where: { id: USER_B2_AND_C1 },
      data: { cefrLevel: "B2" },
    });
    await testPrisma.user.update({
      where: { id: USER_ORPHAN_CARD },
      data: { cefrLevel: "B1" },
    });

    await testPrisma.journeyProgress.createMany({
      data: [
        {
          userId: USER_C1_ONLY,
          level: "C1",
          progress: 42,
          dailyTarget: 15,
          lastUnlock: "2026-11-10",
          isActive: true,
        },
        {
          userId: USER_B2_AND_C1,
          level: "B2",
          progress: 180,
          dailyTarget: 10,
          lastUnlock: "2026-11-08",
          isActive: false,
        },
        {
          userId: USER_B2_AND_C1,
          level: "C1",
          progress: 65,
          dailyTarget: 25,
          lastUnlock: "2026-11-11",
          isActive: true,
        },
      ],
    });

    const c1Card = await testPrisma.card.create({
      data: {
        userId: USER_C1_ONLY,
        chunk: `albeit-${randomUUID().slice(0, 8)}`,
        meaning: "although",
        category: "Journey: C1",
        fsrsState: 2,
        stability: 14.5,
        difficulty: 4.2,
        elapsedDays: 5,
        scheduledDays: 14,
        reps: 7,
        lapses: 1,
        learningSteps: 0,
      },
    });
    c1CardId = c1Card.id;

    await testPrisma.reviewLog.create({
      data: {
        userId: USER_C1_ONLY,
        cardId: c1Card.id,
        rating: 3,
        previousState: { fsrsState: 1 },
        nextState: { fsrsState: 2 },
        fsrsLog: { rating: 3 },
      },
    });

    await testPrisma.card.createMany({
      data: [
        {
          userId: USER_B2_AND_C1,
          chunk: `nuanced-${randomUUID().slice(0, 8)}`,
          meaning: "characterized by subtle shades",
          category: "Journey: C1",
        },
        {
          userId: USER_ORPHAN_CARD,
          chunk: `orphan-${randomUUID().slice(0, 8)}`,
          meaning: "orphan card",
          category: "Journey: C1",
        },
      ],
    });

    const sharedAttempt = await testPrisma.testAttempt.create({
      data: {
        userId: USER_C1_ONLY,
        testType: "PLACEMENT",
        trackKey: "C1",
        cefrLevel: "C1",
        overallScore: 91,
        shareToken: sharedToken,
        sectionScores: { grammarVocab: 93, reading: 90, listening: 89, writing: 92 },
        details: {
          gradingStatus: "COMPLETED",
          customKeep: "preserved-value",
          recommendedTrack: {
            code: "C1",
            labelEn: "CEFR C1 Mastery & Academic / Legal Texts",
            labelAr: "مسار الإتقان C1 والنصوص الأكاديمية والقانونية",
          },
        },
      },
    });
    sharedAttemptId = sharedAttempt.id;

    const unsharedAttempt = await testPrisma.testAttempt.create({
      data: {
        userId: USER_B2_AND_C1,
        testType: "PLACEMENT",
        trackKey: "C1",
        cefrLevel: "C1",
        overallScore: 88,
        shareToken: null,
        sectionScores: { grammarVocab: 90, reading: 88, listening: 86, writing: 88 },
        details: {
          gradingStatus: "COMPLETED",
          recommendedTrack: {
            code: "C1",
            labelEn: "CEFR C1 Mastery & Academic / Legal Texts",
            labelAr: "مسار الإتقان C1 والنصوص الأكاديمية والقانونية",
          },
        },
      },
    });
    c1AttemptId = unsharedAttempt.id;
  });

  afterAll(async () => {
    await Promise.all([
      cleanupTestData(USER_C1_ONLY),
      cleanupTestData(USER_B2_AND_C1),
      cleanupTestData(USER_ORPHAN_CARD),
    ]);
  });

  it("reports dry-run counts accurately without mutating data, then migrates cleanly and is idempotent", async () => {
    // 1. Dry-run inspection
    const dryRunReport = await inspectC1Migration(testPrisma, {
      userIds: SCOPED_USER_IDS,
    });
    expect(dryRunReport).toEqual({
      journeyC1Total: 2,
      journeyC1WithExistingB2: 1,
      journeyC1WithoutB2: 1,
      cardsJourneyC1: 3,
      usersCefrC1: 1,
      testAttemptsCefrC1: 2,
      testAttemptsTotalToUpdate: 2,
      sharedTestAttemptsCefrC1: 1,
    });

    // Dry-run must NOT mutate any row
    const unmutatedUser = await testPrisma.user.findUnique({
      where: { id: USER_C1_ONLY },
      select: { cefrLevel: true },
    });
    expect(unmutatedUser?.cefrLevel).toBe("C1");

    // 2. Apply migration
    const applyResult = await applyC1Migration(testPrisma, {
      userIds: SCOPED_USER_IDS,
    });
    expect(applyResult.journeyMergedWithExistingB2).toBe(1);
    expect(applyResult.journeyConvertedToB2).toBe(1);
    expect(applyResult.cardsUpdated).toBe(3);
    expect(applyResult.usersUpdated).toBe(1);
    expect(applyResult.testAttemptsUpdated).toBe(2);
    expect(applyResult.after).toEqual({
      journeyC1Total: 0,
      journeyC1WithExistingB2: 0,
      journeyC1WithoutB2: 0,
      cardsJourneyC1: 0,
      usersCefrC1: 0,
      testAttemptsCefrC1: 0,
      testAttemptsTotalToUpdate: 0,
      sharedTestAttemptsCefrC1: 0,
    });

    // Verify C1-only user
    const c1OnlyJourney = await testPrisma.journeyProgress.findMany({
      where: { userId: USER_C1_ONLY },
    });
    expect(c1OnlyJourney).toHaveLength(1);
    expect(c1OnlyJourney[0].level).toBe("B2");
    expect(c1OnlyJourney[0].progress).toBe(0);
    expect(c1OnlyJourney[0].dailyTarget).toBe(15);
    expect(c1OnlyJourney[0].isActive).toBe(true);

    const updatedC1User = await testPrisma.user.findUnique({
      where: { id: USER_C1_ONLY },
      select: { cefrLevel: true },
    });
    expect(updatedC1User?.cefrLevel).toBe("B2");

    // Verify card category updated while preserving FSRS state & ReviewLog
    const preservedCard = await testPrisma.card.findUnique({
      where: { id: c1CardId },
      include: { reviewLogs: true },
    });
    expect(preservedCard?.category).toBe("Journey: B2");
    expect(preservedCard?.fsrsState).toBe(2);
    expect(preservedCard?.stability).toBe(14.5);
    expect(preservedCard?.difficulty).toBe(4.2);
    expect(preservedCard?.reps).toBe(7);
    expect(preservedCard?.lapses).toBe(1);
    expect(preservedCard?.reviewLogs).toHaveLength(1);

    // Verify B2+C1 user merged cleanly keeping B2 progress (180), max target (25), OR isActive (true)
    const b2AndC1Journey = await testPrisma.journeyProgress.findMany({
      where: { userId: USER_B2_AND_C1 },
    });
    expect(b2AndC1Journey).toHaveLength(1);
    expect(b2AndC1Journey[0].level).toBe("B2");
    expect(b2AndC1Journey[0].progress).toBe(180);
    expect(b2AndC1Journey[0].dailyTarget).toBe(25);
    expect(b2AndC1Journey[0].isActive).toBe(true);

    // Verify orphan card updated
    const orphanCards = await testPrisma.card.findMany({
      where: { userId: USER_ORPHAN_CARD },
    });
    expect(orphanCards).toHaveLength(1);
    expect(orphanCards[0].category).toBe("Journey: B2");

    // Verify TestAttempt preserves shareToken & custom details while migrating C1 -> B2
    const updatedSharedAttempt = await testPrisma.testAttempt.findUnique({
      where: { id: sharedAttemptId },
    });
    expect(updatedSharedAttempt?.cefrLevel).toBe("B2");
    expect(updatedSharedAttempt?.trackKey).toBe("B2");
    expect(updatedSharedAttempt?.shareToken).toBe(sharedToken);
    expect((updatedSharedAttempt?.details as Record<string, unknown>)?.customKeep).toBe(
      "preserved-value"
    );
    expect(
      (
        (updatedSharedAttempt?.details as Record<string, unknown>)
          ?.recommendedTrack as Record<string, unknown>
      )?.code
    ).toBe("B2");

    const updatedUnsharedAttempt = await testPrisma.testAttempt.findUnique({
      where: { id: c1AttemptId },
    });
    expect(updatedUnsharedAttempt?.cefrLevel).toBe("B2");
    expect(updatedUnsharedAttempt?.trackKey).toBe("B2");

    // 3. Re-running applyC1Migration must be 100% idempotent
    const secondRun = await applyC1Migration(testPrisma, {
      userIds: SCOPED_USER_IDS,
    });
    expect(secondRun.journeyMergedWithExistingB2).toBe(0);
    expect(secondRun.journeyConvertedToB2).toBe(0);
    expect(secondRun.cardsUpdated).toBe(0);
    expect(secondRun.usersUpdated).toBe(0);
    expect(secondRun.testAttemptsUpdated).toBe(0);
  });
});
