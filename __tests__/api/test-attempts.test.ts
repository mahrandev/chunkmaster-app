import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getPlacementFormById } from "@/data/placement-test";
import { GET as getTrackExam } from "@/app/api/tests/track/route";
import { GET as getTestAttempt } from "@/app/api/tests/attempts/[id]/route";

const authMock = vi.fn();
const findFirstAttemptMock = vi.fn();
const findManyCardsMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    testAttempt: {
      findFirst: (...args: unknown[]) => findFirstAttemptMock(...args),
    },
    card: {
      findMany: (...args: unknown[]) => findManyCardsMock(...args),
    },
  },
}));

describe("GET /api/tests/track (15-day cooldown)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 429 COOLDOWN_ACTIVE within 15 days and 200 after 15 days", async () => {
    authMock.mockResolvedValue({ user: { id: "user_1" } });

    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    findFirstAttemptMock.mockResolvedValueOnce({ createdAt: twoDaysAgo });

    const GET = getTrackExam;
    const blockedRes = await GET(
      new NextRequest("http://localhost:3000/api/tests/track?trackKey=4000_Book_1")
    );
    const blockedJson = await blockedRes.json();

    expect(blockedRes.status).toBe(429);
    expect(blockedJson.error).toBe("COOLDOWN_ACTIVE");
    expect(blockedJson.cooldown.canTakeTest).toBe(false);
    expect(blockedJson.cooldown.daysRemaining).toBeGreaterThanOrEqual(12);

    // Now test expired cooldown (16 days ago)
    const sixteenDaysAgo = new Date(Date.now() - 16 * 24 * 60 * 60 * 1000);
    findFirstAttemptMock.mockResolvedValueOnce({ createdAt: sixteenDaysAgo });

    const okRes = await GET(
      new NextRequest("http://localhost:3000/api/tests/track?trackKey=4000_Book_1")
    );
    const okJson = await okRes.json();
    expect(okRes.status).toBe(200);
    expect(okJson.paper.trackKey).toBe("4000_Book_1");
    expect(okJson.paper.contextQuestions).toHaveLength(5);
  });
});

describe("GET /api/tests/attempts/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces auth, ownership, GRADING state, and returns COMPLETED track report", async () => {
    const GET = getTestAttempt;

    authMock.mockResolvedValueOnce(null);
    const unauthRes = await GET(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_1"),
      { params: Promise.resolve({ id: "att_1" }) }
    );
    expect(unauthRes.status).toBe(401);

    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce(null);
    const notFoundRes = await GET(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_other"),
      { params: Promise.resolve({ id: "att_other" }) }
    );
    expect(notFoundRes.status).toBe(404);

    // Pending GRADING attempt
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce({
      id: "att_grading",
      userId: "user_1",
      testType: "PLACEMENT",
      trackKey: null,
      cefrLevel: null,
      overallScore: 0,
      sectionScores: {},
      details: { gradingStatus: "GRADING" },
      xpAwarded: 0,
      createdAt: new Date(),
    });
    const gradingRes = await GET(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_grading"),
      { params: Promise.resolve({ id: "att_grading" }) }
    );
    const gradingJson = await gradingRes.json();
    expect(gradingRes.status).toBe(200);
    expect(gradingJson.status).toBe("GRADING");

    // Completed track attempt refreshes alreadyInDeck
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce({
      id: "att_done",
      userId: "user_1",
      testType: "JOURNEY_BOOK",
      trackKey: "4000_Book_1",
      cefrLevel: null,
      overallScore: 82,
      sectionScores: { context: 80, definition: 100, listening: 67, sentences: 80 },
      details: {
        gradingStatus: "COMPLETED",
        trackTitleEn: "Essential Book 1",
        trackTitleAr: "الكتاب الأساسي 1",
        passed: true,
        examinerReport: {
          overallSummaryEn: "Solid job.",
          overallSummaryAr: "أداء جيد.",
          strengthsEn: ["Good"],
          strengthsAr: ["جيد"],
          weaknessesEn: ["Practice spelling"],
          weaknessesAr: ["تدرب على الإملاء"],
          actionPlanEn: ["Review cards"],
          actionPlanAr: ["راجع البطاقات"],
        },
        missedWords: [
          {
            chunk: "agree",
            ipa: "əˈɡriː",
            meaning: "To have the same opinion.",
            example: "We agree.",
            wordType: "Verb",
            category: "Journey: Book 1",
          },
        ],
      },
      xpAwarded: 30,
      createdAt: new Date(),
    });
    findManyCardsMock.mockResolvedValueOnce([{ chunk: "Agree" }]);

    const doneRes = await GET(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_done"),
      { params: Promise.resolve({ id: "att_done" }) }
    );
    const doneJson = await doneRes.json();
    expect(doneRes.status).toBe(200);
    expect(doneJson.status).toBe("COMPLETED");
    expect(doneJson.trackResult.passed).toBe(true);
    expect(doneJson.trackResult.examinerReport.overallSummaryEn).toBe("Solid job.");
    expect(doneJson.trackResult.missedWords[0].alreadyInDeck).toBe(true);
    expect(doneJson.cooldown.canTakeTest).toBe(false);
  });

  it("reconstructs 33 questionReviews for COMPLETED and FAILED PLACEMENT attempts, returns [] for legacy, and hides during GRADING", async () => {
    const formA = getPlacementFormById("form_a")!;
    const g0 = formA.grammarVocab[0];
    const r0 = formA.reading[0].questions[0];

    // 1. GRADING does NOT expose questionReviews
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce({
      id: "att_placement_grading",
      userId: "user_1",
      testType: "PLACEMENT",
      trackKey: null,
      cefrLevel: null,
      overallScore: 0,
      sectionScores: { grammarVocab: 80, reading: 70, listening: 60, writing: 0 },
      details: {
        gradingStatus: "GRADING",
        formId: "form_a",
        submittedAnswers: {
          grammar: { [g0.id]: g0.correctIndex },
          reading: { [r0.id]: r0.correctIndex },
          listening: {},
        },
      },
      xpAwarded: 0,
      createdAt: new Date(),
    });
    const gradingRes = await getTestAttempt(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_placement_grading"),
      { params: Promise.resolve({ id: "att_placement_grading" }) }
    );
    const gradingJson = await gradingRes.json();
    expect(gradingRes.status).toBe(200);
    expect(gradingJson.status).toBe("GRADING");
    expect(gradingJson.questionReviews).toBeUndefined();

    // 2. COMPLETED with submittedAnswers returns 33 questionReviews
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce({
      id: "att_placement_completed",
      userId: "user_1",
      testType: "PLACEMENT",
      trackKey: "B1",
      cefrLevel: "B1",
      overallScore: 76,
      sectionScores: { grammarVocab: 80, reading: 78, listening: 72, writing: 74 },
      details: {
        gradingStatus: "COMPLETED",
        formId: "form_a",
        submittedAnswers: {
          grammar: { [g0.id]: g0.correctIndex },
          reading: { [r0.id]: (r0.correctIndex + 1) % 4 },
          listening: {},
        },
      },
      xpAwarded: 50,
      createdAt: new Date(),
    });
    const completedRes = await getTestAttempt(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_placement_completed"),
      { params: Promise.resolve({ id: "att_placement_completed" }) }
    );
    const completedJson = await completedRes.json();
    expect(completedRes.status).toBe(200);
    expect(completedJson.status).toBe("COMPLETED");
    expect(completedJson.placementResult.questionReviews).toHaveLength(33);
    expect(
      completedJson.placementResult.questionReviews.find(
        (q: { id: string }) => q.id === g0.id
      )
    ).toMatchObject({ selectedIndex: g0.correctIndex, isCorrect: true });
    expect(
      completedJson.placementResult.questionReviews.find(
        (q: { id: string }) => q.id === r0.id
      )
    ).toMatchObject({
      selectedIndex: (r0.correctIndex + 1) % 4,
      isCorrect: false,
    });

    // 3. Legacy COMPLETED without submittedAnswers returns empty questionReviews
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce({
      id: "att_placement_legacy",
      userId: "user_1",
      testType: "PLACEMENT",
      trackKey: "B1",
      cefrLevel: "B1",
      overallScore: 70,
      sectionScores: { grammarVocab: 70, reading: 70, listening: 70, writing: 70 },
      details: {
        gradingStatus: "COMPLETED",
        formId: "form_a",
      },
      xpAwarded: 50,
      createdAt: new Date(),
    });
    const legacyRes = await getTestAttempt(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_placement_legacy"),
      { params: Promise.resolve({ id: "att_placement_legacy" }) }
    );
    const legacyJson = await legacyRes.json();
    expect(legacyRes.status).toBe(200);
    expect(legacyJson.placementResult.questionReviews).toEqual([]);

    // 4. FAILED PLACEMENT with submittedAnswers exposes top-level questionReviews
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce({
      id: "att_placement_failed",
      userId: "user_1",
      testType: "PLACEMENT",
      trackKey: null,
      cefrLevel: null,
      overallScore: 0,
      sectionScores: { grammarVocab: 80, reading: 70, listening: 60, writing: 0 },
      details: {
        gradingStatus: "FAILED",
        formId: "form_a",
        submittedAnswers: {
          grammar: { [g0.id]: g0.correctIndex },
          reading: {},
          listening: {},
        },
      },
      xpAwarded: 0,
      createdAt: new Date(),
    });
    const failedRes = await getTestAttempt(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_placement_failed"),
      { params: Promise.resolve({ id: "att_placement_failed" }) }
    );
    const failedJson = await failedRes.json();
    expect(failedRes.status).toBe(200);
    expect(failedJson.status).toBe("FAILED");
    expect(failedJson.questionReviews).toHaveLength(33);
    expect(
      failedJson.questionReviews.find((q: { id: string }) => q.id === g0.id)
    ).toMatchObject({ selectedIndex: g0.correctIndex, isCorrect: true });
  });
});
