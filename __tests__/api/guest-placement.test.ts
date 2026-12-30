import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMock = vi.fn();
const xpFindUniqueMock = vi.fn();
const userFindUniqueMock = vi.fn();
const userUpdateMock = vi.fn();
const testAttemptCreateMock = vi.fn();
const awardXpMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return { ...actual, after: vi.fn() };
});

vi.mock("@/lib/xp", () => ({
  awardXP: (...args: unknown[]) => awardXpMock(...args),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    xpEvent: {
      findUnique: (...args: unknown[]) => xpFindUniqueMock(...args),
    },
    user: {
      findUnique: (...args: unknown[]) => userFindUniqueMock(...args),
      update: (...args: unknown[]) => userUpdateMock(...args),
    },
    testAttempt: {
      create: (...args: unknown[]) => testAttemptCreateMock(...args),
    },
    $transaction: async (
      fn: (tx: {
        xpEvent: { findUnique: (...args: unknown[]) => unknown };
        user: {
          findUnique: (...args: unknown[]) => unknown;
          update: (...args: unknown[]) => unknown;
        };
        testAttempt: { create: (...args: unknown[]) => unknown };
      }) => unknown
    ) =>
      fn({
        xpEvent: {
          findUnique: (...args: unknown[]) => xpFindUniqueMock(...args),
        },
        user: {
          findUnique: (...args: unknown[]) => userFindUniqueMock(...args),
          update: (...args: unknown[]) => userUpdateMock(...args),
        },
        testAttempt: {
          create: (...args: unknown[]) => testAttemptCreateMock(...args),
        },
      }),
  },
}));

import { GET as getPlacement } from "@/app/api/tests/placement/route";
import { POST as submitPlacement } from "@/app/api/tests/placement/submit/route";
import { POST as claimPlacement } from "@/app/api/tests/placement/claim/route";
import {
  signGuestPlacementToken,
  verifyGuestPlacementToken,
} from "@/lib/guest-placement-token";
import {
  buildPlacementFallbackReport,
  sanitizeSubmittedAnswers,
} from "@/lib/placement-scoring";
import { getPlacementFormById } from "@/data/placement-test";

function makeSampleClaimPayload() {
  const sectionScores = {
    grammarVocab: 73,
    reading: 78,
    listening: 67,
    writing: 70,
  };
  return {
    formId: "form_a" as const,
    version: 1,
    cefrLevel: "B2",
    overallScore: 72,
    sectionScores,
    objective: {
      grammarCorrect: 11,
      grammarTotal: 15,
      readingCorrect: 7,
      readingTotal: 9,
      listeningCorrect: 6,
      listeningTotal: 9,
    },
    writingFeedback: {
      task1Score: 70,
      task2Score: 70,
      overallWritingScore: 70,
      strengthEn: "Clear structure.",
      strengthAr: "تنظيم واضح.",
      improveEn: "Expand vocabulary range.",
      improveAr: "وسّع نطاق المفردات.",
      usedFallback: true,
    },
    examinerReport: buildPlacementFallbackReport(sectionScores, "B2"),
    cappedReason: null,
    recommendedTrack: {
      code: "B2_ESSENTIAL",
      labelEn: "B2 Upper-Intermediate",
      labelAr: "المستوى فوق المتوسط B2",
    },
    completedAt: new Date().toISOString(),
  };
}

describe("Guest Placement Test flow", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("AUTH_SECRET", "test-secret-key-for-guest-placement");
    vi.stubEnv("GEMINI_API_KEY", "");
  });

  it("signs and verifies guest placement claim tokens and rejects tampering/expiry", () => {
    const token = signGuestPlacementToken(makeSampleClaimPayload());
    const verified = verifyGuestPlacementToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.cefrLevel).toBe("B2");
    expect(verified?.overallScore).toBe(72);

    const [payloadPart, sigPart] = token.split(".");
    const tamperedSig = `${payloadPart}.${sigPart.slice(0, -2)}aa`;
    expect(verifyGuestPlacementToken(tamperedSig)).toBeNull();

    const expiredToken = signGuestPlacementToken(makeSampleClaimPayload(), -1000);
    expect(verifyGuestPlacementToken(expiredToken)).toBeNull();
  });

  it("allows unauthenticated guests to start placement test with answers stripped", async () => {
    authMock.mockResolvedValueOnce(null);

    const res = await getPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement?start=1")
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.isGuest).toBe(true);
    expect(json.paper.id).toBe("form_c");
    expect(json.paper.grammarVocab.length).toBeGreaterThan(0);
    expect(json.paper.grammarVocab[0].correctIndex).toBeUndefined();
    const rawPaper = JSON.stringify(json);
    expect(rawPaper).not.toContain("correctIndex");
    expect(rawPaper).not.toContain("questionReviews");
  });

  it("grades guest submission synchronously, returns signed claim token, and rate limits >3 per IP", async () => {
    const makeSubmitReq = (ip: string) =>
      new NextRequest("http://localhost:3000/api/tests/placement/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({
          formId: "form_a",
          grammarAnswers: { g1: 0, g2: 1 },
          readingAnswers: {},
          listeningAnswers: {},
          writingResponses: {
            w1: "I work in an office every day and communicate with clients clearly.",
            w2: "Learning English opens better career opportunities across international teams.",
          },
        }),
      });

    authMock.mockResolvedValue(null);

    const firstRes = await submitPlacement(makeSubmitReq("10.0.0.41"));
    const firstJson = await firstRes.json();

    expect(firstRes.status).toBe(200);
    expect(firstJson.isGuest).toBe(true);
    expect(firstJson.status).toBe("COMPLETED");
    expect(firstJson.placementResult.cefrLevel).toMatch(/^(A1|A2|B1|B2)$/);
    expect(typeof firstJson.guestClaimToken).toBe("string");

    const decodedClaim = verifyGuestPlacementToken(firstJson.guestClaimToken);
    expect(decodedClaim).not.toBeNull();
    expect(decodedClaim?.cefrLevel).toBe(firstJson.placementResult.cefrLevel);

    // 2nd and 3rd requests succeed; 4th from same IP hits 429 GUEST_RATE_LIMIT
    const secondRes = await submitPlacement(makeSubmitReq("10.0.0.42"));
    expect(secondRes.status).toBe(200);
    const thirdRes = await submitPlacement(makeSubmitReq("10.0.0.42"));
    expect(thirdRes.status).toBe(200);
    const fourthRes = await submitPlacement(makeSubmitReq("10.0.0.42"));
    expect(fourthRes.status).toBe(200);
    const fifthRes = await submitPlacement(makeSubmitReq("10.0.0.42"));
    const fifthJson = await fifthRes.json();
    expect(fifthRes.status).toBe(429);
    expect(fifthJson.error).toBe("GUEST_RATE_LIMIT");
  });

  it("claims guest placement result after sign-in, enforces auth, and respects cooldown", async () => {
    const validToken = signGuestPlacementToken(makeSampleClaimPayload());

    // 1. Unauthenticated rejected
    authMock.mockResolvedValueOnce(null);
    const unauthRes = await claimPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestClaimToken: validToken }),
      })
    );
    expect(unauthRes.status).toBe(401);

    // 2. Tampered token rejected
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    const badRes = await claimPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestClaimToken: `${validToken}tamper` }),
      })
    );
    expect(badRes.status).toBe(400);

    // 3. Valid claim saves TestAttempt, updates User, awards 50 XP
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    xpFindUniqueMock.mockResolvedValueOnce(null);
    userFindUniqueMock.mockResolvedValueOnce({ lastPlacementTestAt: null });
    testAttemptCreateMock.mockResolvedValueOnce({ id: "att_claimed_1" });
    userUpdateMock.mockResolvedValueOnce({ id: "user_1" });
    awardXpMock.mockResolvedValueOnce({ awarded: true, amount: 50 });

    const okRes = await claimPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestClaimToken: validToken }),
      })
    );
    const okJson = await okRes.json();

    expect(okRes.status).toBe(200);
    expect(okJson).toEqual({
      saved: true,
      attemptId: "att_claimed_1",
      cefrLevel: "B2",
    });
    expect(okRes.headers.get("set-cookie")).toContain(
      "chunkmaster_active_level=B2"
    );
    expect(testAttemptCreateMock).toHaveBeenCalledTimes(1);
    expect(userUpdateMock).toHaveBeenCalledTimes(1);
    expect(awardXpMock).toHaveBeenCalledTimes(1);

    // 4. Active 30-day cooldown returns saved: false cleanly
    authMock.mockResolvedValueOnce({ user: { id: "user_2" } });
    xpFindUniqueMock.mockResolvedValueOnce(null);
    userFindUniqueMock.mockResolvedValueOnce({
      lastPlacementTestAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    });

    const cooldownRes = await claimPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestClaimToken: validToken }),
      })
    );
    const cooldownJson = await cooldownRes.json();
    expect(cooldownRes.status).toBe(200);
    expect(cooldownJson.saved).toBe(false);
    expect(cooldownJson.reason).toBe("COOLDOWN_ACTIVE");
  });

  it("clamps legacy C1 guest placement tokens to B2 on claim and sets B2 cookies for fresh and alreadyClaimed returns", async () => {
    const b2Token = signGuestPlacementToken(makeSampleClaimPayload());
    const c1Token = signGuestPlacementToken({
      ...makeSampleClaimPayload(),
      cefrLevel: "C1",
      recommendedTrack: {
        code: "C1",
        labelEn: "Legacy C1",
        labelAr: "مسار سابق",
      },
    });

    // 1. alreadyClaimed: true for B2 returns cefrLevel: "B2" and Set-Cookie chunkmaster_active_level=B2
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    xpFindUniqueMock.mockResolvedValueOnce({ sourceId: "att_existing_b2" });

    const alreadyB2Res = await claimPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestClaimToken: b2Token }),
      })
    );
    const alreadyB2Json = await alreadyB2Res.json();

    expect(alreadyB2Res.status).toBe(200);
    expect(alreadyB2Json).toEqual({
      saved: true,
      alreadyClaimed: true,
      attemptId: "att_existing_b2",
      cefrLevel: "B2",
    });
    expect(alreadyB2Res.headers.get("set-cookie")).toContain(
      "chunkmaster_active_level=B2"
    );

    // 2. Fresh C1 claim persists B2 in DB and sets B2 cookies
    authMock.mockResolvedValueOnce({ user: { id: "user_c1" } });
    xpFindUniqueMock.mockResolvedValueOnce(null);
    userFindUniqueMock.mockResolvedValueOnce({ lastPlacementTestAt: null });
    testAttemptCreateMock.mockResolvedValueOnce({ id: "att_claimed_c1" });
    userUpdateMock.mockResolvedValueOnce({ id: "user_c1" });
    awardXpMock.mockResolvedValueOnce({ awarded: true, amount: 50 });

    const freshC1Res = await claimPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestClaimToken: c1Token }),
      })
    );
    const freshC1Json = await freshC1Res.json();

    expect(freshC1Res.status).toBe(200);
    expect(freshC1Json).toEqual({
      saved: true,
      attemptId: "att_claimed_c1",
      cefrLevel: "B2",
    });
    expect(testAttemptCreateMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          cefrLevel: "B2",
          trackKey: "B2",
        }),
      })
    );
    expect(userUpdateMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          cefrLevel: "B2",
        }),
      })
    );
    expect(freshC1Res.headers.get("set-cookie")).toContain(
      "chunkmaster_active_level=B2"
    );

    // 3. alreadyClaimed: true for legacy C1 token returns cefrLevel: "B2" and B2 cookie
    authMock.mockResolvedValueOnce({ user: { id: "user_c1" } });
    xpFindUniqueMock.mockResolvedValueOnce({ sourceId: "att_claimed_c1" });

    const alreadyC1Res = await claimPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestClaimToken: c1Token }),
      })
    );
    const alreadyC1Json = await alreadyC1Res.json();

    expect(alreadyC1Res.status).toBe(200);
    expect(alreadyC1Json.saved).toBe(true);
    expect(alreadyC1Json.alreadyClaimed).toBe(true);
    expect(alreadyC1Json.attemptId).toBe("att_claimed_c1");
    expect(alreadyC1Json.cefrLevel).toBe("B2");
    expect(alreadyC1Res.headers.get("set-cookie")).toContain(
      "chunkmaster_active_level=B2"
    );
  });

  it.each(["form_a", "form_c", "form_d"])("preserves 33 reviews and verified answers through guest submit and claim for %s", async (formId) => {
    const form = getPlacementFormById(formId)!;
    const g0 = form.grammarVocab[0];
    const g1 = form.grammarVocab[1];
    const r0 = form.reading[0].questions[0];
    const l0 = form.listening[0].questions[0];

    authMock.mockResolvedValueOnce(null);
    const submitRes = await submitPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/submit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "10.0.0.55",
        },
        body: JSON.stringify({
          formId,
          grammarAnswers: {
            [g0.id]: g0.correctIndex,
            [g1.id]: (g1.correctIndex + 1) % 4,
            forged_question_id: 2,
          },
          readingAnswers: { [r0.id]: r0.correctIndex },
          listeningAnswers: { [l0.id]: -1 },
          writingResponses: {
            [form.writing[0].id]: "I schedule meetings carefully and confirm agendas by email.",
            [form.writing[1].id]: "Practicing daily helps build long-term fluency across reading and listening.",
          },
        }),
      })
    );
    const submitJson = await submitRes.json();

    expect(submitRes.status).toBe(200);
    expect(submitJson.guestClaimToken.length).toBeLessThan(25000);
    expect(submitJson.placementResult.questionReviews).toHaveLength(33);

    const reviews = submitJson.placementResult.questionReviews;
    expect(reviews.find((r: { id: string }) => r.id === g0.id)).toMatchObject({
      selectedIndex: g0.correctIndex,
      isCorrect: true,
    });
    expect(reviews.find((r: { id: string }) => r.id === g1.id)).toMatchObject({
      selectedIndex: (g1.correctIndex + 1) % 4,
      isCorrect: false,
    });
    expect(reviews.find((r: { id: string }) => r.id === l0.id)).toMatchObject({
      selectedIndex: null,
      isCorrect: false,
    });
    expect(
      reviews.some((r: { id: string }) => r.id === "forged_question_id")
    ).toBe(false);

    const decoded = verifyGuestPlacementToken(submitJson.guestClaimToken);
    expect(decoded?.formId).toBe(formId);
    expect(decoded?.submittedAnswers).toEqual(
      sanitizeSubmittedAnswers(
        {
          grammar: {
            [g0.id]: g0.correctIndex,
            [g1.id]: (g1.correctIndex + 1) % 4,
          },
          reading: { [r0.id]: r0.correctIndex },
          listening: { [l0.id]: -1 },
        },
        form
      )
    );

    // Claiming the new token saves sanitized submittedAnswers into TestAttempt.details
    authMock.mockResolvedValueOnce({ user: { id: "user_answer_key" } });
    xpFindUniqueMock.mockResolvedValueOnce(null);
    userFindUniqueMock.mockResolvedValueOnce({ lastPlacementTestAt: null });
    testAttemptCreateMock.mockResolvedValueOnce({ id: "att_with_answers" });
    userUpdateMock.mockResolvedValueOnce({ id: "user_answer_key" });
    awardXpMock.mockResolvedValueOnce({ awarded: true, amount: 50 });

    const claimNewRes = await claimPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestClaimToken: submitJson.guestClaimToken }),
      })
    );
    expect(claimNewRes.status).toBe(202);
    expect(testAttemptCreateMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          details: expect.objectContaining({
            gradingStatus: "GRADING",
            submittedAnswers: decoded?.submittedAnswers,
          }),
        }),
      })
    );

    // Legacy token without submittedAnswers remains valid and claims cleanly
    const legacyToken = signGuestPlacementToken(makeSampleClaimPayload());
    authMock.mockResolvedValueOnce({ user: { id: "user_legacy_tok" } });
    xpFindUniqueMock.mockResolvedValueOnce(null);
    userFindUniqueMock.mockResolvedValueOnce({ lastPlacementTestAt: null });
    testAttemptCreateMock.mockResolvedValueOnce({ id: "att_legacy_tok" });
    userUpdateMock.mockResolvedValueOnce({ id: "user_legacy_tok" });
    awardXpMock.mockResolvedValueOnce({ awarded: true, amount: 50 });

    const claimLegacyRes = await claimPlacement(
      new NextRequest("http://localhost:3000/api/tests/placement/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestClaimToken: legacyToken }),
      })
    );
    expect(claimLegacyRes.status).toBe(200);
    const legacyDetails = testAttemptCreateMock.mock.calls.at(-1)?.[0]?.data?.details;
    expect(legacyDetails.submittedAnswers).toBeUndefined();
  });
});
