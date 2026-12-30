/**
 * __tests__/integration/placement-answer-key.test.ts
 *
 * Real-DB integration tests for Placement Answer Key persistence across:
 * - Authenticated submit (GRADING -> after() COMPLETED preserves submittedAnswers)
 * - Attempts GET endpoint (COMPLETED, legacy without submittedAnswers, FAILED)
 * - Guest submit -> signed token -> authenticated claim -> Attempts GET
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

const capturedAfterCallbacks: Array<() => Promise<void> | void> = [];

vi.mock("next/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("next/server")>();
  return {
    ...actual,
    after: (cb: () => Promise<void> | void) => {
      capturedAfterCallbacks.push(cb);
    },
  };
});

import { POST as submitPlacement } from "@/app/api/tests/placement/submit/route";
import { POST as claimPlacement } from "@/app/api/tests/placement/claim/route";
import { GET as getAttempt } from "@/app/api/tests/attempts/[id]/route";
import { getPlacementFormById } from "@/data/placement-test";
import { cleanupTestData, createTestUser, testPrisma } from "../helpers/test-prisma";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";

const AUTH_USER_ID = randomUUID();
const CLAIM_USER_ID = randomUUID();

describe("Placement Answer Key (isolated Neon test DB)", () => {
  beforeAll(async () => {
    await Promise.all([
      createTestUser(AUTH_USER_ID),
      createTestUser(CLAIM_USER_ID),
    ]);
  });

  beforeEach(() => {
    capturedAfterCallbacks.length = 0;
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("AUTH_SECRET", "test-secret-placement-answer-key");
  });

  afterAll(async () => {
    await Promise.all([
      cleanupTestData(AUTH_USER_ID),
      cleanupTestData(CLAIM_USER_ID),
    ]);
  });

  it("preserves submittedAnswers through GRADING -> after() COMPLETED and reconstructs 33 questionReviews via GET /api/tests/attempts/[id]", async () => {
    const formA = getPlacementFormById("form_a")!;
    const g0 = formA.grammarVocab[0];
    const g1 = formA.grammarVocab[1];
    const r0 = formA.reading[0].questions[0];
    const l0 = formA.listening[0].questions[0];

    const wrongGrammarChoice = (g1.correctIndex + 1) % 4;
    mockSession(AUTH_USER_ID);

    const submitRes = await submitPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formId: "form_a",
          grammarAnswers: {
            [g0.id]: g0.correctIndex,
            [g1.id]: wrongGrammarChoice,
            forged_extra_id: 2,
          },
          readingAnswers: {
            [r0.id]: r0.correctIndex,
          },
          listeningAnswers: {
            [l0.id]: -1,
          },
          writingResponses: {
            [formA.writing[0].id]:
              "Hello team, can we shift our meeting to 3 PM due to a client call? Thanks!",
            [formA.writing[1].id]:
              "Consistent daily practice helps learners retain vocabulary naturally over time.",
          },
        }),
      })
    );
    const submitJson = await submitRes.json();

    expect(submitRes.status).toBe(202);
    expect(submitJson.status).toBe("GRADING");
    expect(capturedAfterCallbacks).toHaveLength(1);

    // Verify GRADING row has sanitized submittedAnswers without forged ID
    const gradingAttempt = await testPrisma.testAttempt.findUnique({
      where: { id: submitJson.attemptId },
    });
    expect(gradingAttempt).not.toBeNull();
    const gradingDetails = gradingAttempt!.details as Record<string, unknown>;
    expect(gradingDetails.gradingStatus).toBe("GRADING");
    expect(gradingDetails.submittedAnswers).toEqual({
      grammar: {
        [g0.id]: g0.correctIndex,
        [g1.id]: wrongGrammarChoice,
      },
      reading: { [r0.id]: r0.correctIndex },
      listening: { [l0.id]: -1 },
    });

    // Run after() background grading callback
    await capturedAfterCallbacks[0]!();

    const completedAttempt = await testPrisma.testAttempt.findUnique({
      where: { id: submitJson.attemptId },
    });
    const completedDetails = completedAttempt!.details as Record<string, unknown>;
    expect(completedDetails.gradingStatus).toBe("COMPLETED");
    expect(completedDetails.submittedAnswers).toEqual({
      grammar: {
        [g0.id]: g0.correctIndex,
        [g1.id]: wrongGrammarChoice,
      },
      reading: { [r0.id]: r0.correctIndex },
      listening: { [l0.id]: -1 },
    });

    const getRes = await getAttempt(
      new NextRequest(
        `http://localhost:3000/api/tests/attempts/${submitJson.attemptId}`
      ),
      { params: Promise.resolve({ id: submitJson.attemptId }) }
    );
    const getJson = await getRes.json();

    expect(getRes.status).toBe(200);
    expect(getJson.status).toBe("COMPLETED");
    expect(getJson.placementResult.questionReviews).toHaveLength(33);
    expect(
      getJson.placementResult.questionReviews.find(
        (q: { id: string }) => q.id === g0.id
      )
    ).toMatchObject({ selectedIndex: g0.correctIndex, isCorrect: true });
    expect(
      getJson.placementResult.questionReviews.find(
        (q: { id: string }) => q.id === g1.id
      )
    ).toMatchObject({ selectedIndex: wrongGrammarChoice, isCorrect: false });
    expect(
      getJson.placementResult.questionReviews.find(
        (q: { id: string }) => q.id === l0.id
      )
    ).toMatchObject({ selectedIndex: null, isCorrect: false });
  });

  it("returns questionReviews on FAILED PLACEMENT attempts and [] on legacy COMPLETED attempts", async () => {
    const formB = getPlacementFormById("form_b")!;
    const g0 = formB.grammarVocab[0];

    const [failedAttempt, legacyAttempt] = await Promise.all([
      testPrisma.testAttempt.create({
        data: {
          userId: AUTH_USER_ID,
          testType: "PLACEMENT",
          overallScore: 0,
          sectionScores: { grammarVocab: 10, reading: 0, listening: 0, writing: 0 },
          details: {
            gradingStatus: "FAILED",
            formId: "form_b",
            submittedAnswers: {
              grammar: { [g0.id]: g0.correctIndex },
              reading: {},
              listening: {},
            },
          },
          xpAwarded: 0,
        },
      }),
      testPrisma.testAttempt.create({
        data: {
          userId: AUTH_USER_ID,
          testType: "PLACEMENT",
          cefrLevel: "B1",
          trackKey: "B1",
          overallScore: 65,
          sectionScores: { grammarVocab: 70, reading: 65, listening: 60, writing: 65 },
          details: {
            gradingStatus: "COMPLETED",
            formId: "form_b",
          },
          xpAwarded: 50,
        },
      }),
    ]);

    mockSession(AUTH_USER_ID);

    const failedRes = await getAttempt(
      new NextRequest(
        `http://localhost:3000/api/tests/attempts/${failedAttempt.id}`
      ),
      { params: Promise.resolve({ id: failedAttempt.id }) }
    );
    const failedJson = await failedRes.json();
    expect(failedRes.status).toBe(200);
    expect(failedJson.status).toBe("FAILED");
    expect(failedJson.questionReviews).toHaveLength(33);
    expect(
      failedJson.questionReviews.find((q: { id: string }) => q.id === g0.id)
    ).toMatchObject({ selectedIndex: g0.correctIndex, isCorrect: true });

    const legacyRes = await getAttempt(
      new NextRequest(
        `http://localhost:3000/api/tests/attempts/${legacyAttempt.id}`
      ),
      { params: Promise.resolve({ id: legacyAttempt.id }) }
    );
    const legacyJson = await legacyRes.json();
    expect(legacyRes.status).toBe(200);
    expect(legacyJson.status).toBe("COMPLETED");
    expect(legacyJson.placementResult.questionReviews).toEqual([]);
  });

  it("flows guest submit -> signed guestClaimToken -> authenticated claim -> DB persisted Answer Key", async () => {
    const formA = getPlacementFormById("form_a")!;
    const g0 = formA.grammarVocab[0];
    const r0 = formA.reading[0].questions[0];
    const l0 = formA.listening[0].questions[0];

    mockUnauthenticated();
    const guestRes = await submitPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "10.0.55.1",
        },
        body: JSON.stringify({
          formId: "form_a",
          grammarAnswers: { [g0.id]: g0.correctIndex },
          readingAnswers: { [r0.id]: r0.correctIndex },
          listeningAnswers: { [l0.id]: (l0.correctIndex + 1) % 4 },
          writingResponses: {
            [formA.writing[0].id]: "Please reschedule our weekly call to tomorrow morning.",
            [formA.writing[1].id]: "Short daily lessons help build steady English habits.",
          },
        }),
      })
    );
    const guestJson = await guestRes.json();

    expect(guestRes.status).toBe(200);
    expect(guestJson.placementResult.questionReviews).toHaveLength(33);

    mockSession(CLAIM_USER_ID);
    const claimRes = await claimPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestClaimToken: guestJson.guestClaimToken }),
      })
    );
    const claimJson = await claimRes.json();

    expect(claimRes.status).toBe(200);
    expect(claimJson.saved).toBe(true);

    const reportRes = await getAttempt(
      new NextRequest(
        `http://localhost:3000/api/tests/attempts/${claimJson.attemptId}`
      ),
      { params: Promise.resolve({ id: claimJson.attemptId }) }
    );
    const reportJson = await reportRes.json();

    expect(reportRes.status).toBe(200);
    expect(reportJson.placementResult.questionReviews).toEqual(
      guestJson.placementResult.questionReviews
    );
  });
});
