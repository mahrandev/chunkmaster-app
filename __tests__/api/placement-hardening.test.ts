import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  transaction: vi.fn(),
  executeRaw: vi.fn(),
  userFindUnique: vi.fn(),
  userUpdate: vi.fn(),
  xpEventFindUnique: vi.fn(),
  testAttemptCreate: vi.fn(),
  awardXP: vi.fn(),
  generateContentWithFallback: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/xp", () => ({ awardXP: mocks.awardXP }));
vi.mock("@/lib/ai-orchestrator", () => ({
  generateContentWithFallback: mocks.generateContentWithFallback,
}));
vi.mock("@/lib/discord/config", () => ({ discordConfig: () => null }));
vi.mock("@/lib/discord/sync", () => ({ syncAfterPlacement: vi.fn() }));
vi.mock("next/server", async () => {
  const actual = await vi.importActual<typeof import("next/server")>("next/server");
  return { ...actual, after: vi.fn() };
});
vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: mocks.transaction,
    user: { findUnique: mocks.userFindUnique, update: mocks.userUpdate },
    xpEvent: { findUnique: mocks.xpEventFindUnique },
    testAttempt: { create: mocks.testAttemptCreate },
  },
}));

import { POST as submitPlacement } from "@/app/api/tests/placement/submit/route";
import { POST as claimPlacement } from "@/app/api/tests/placement/claim/route";
import { evaluatePlacementWithAi } from "@/lib/placement-ai-grading";
import { signGuestPlacementToken } from "@/lib/guest-placement-token";
import { getPlacementFormById } from "@/data/placement-test";

describe("placement hardening (Option B, pressure mode, rate limit, advisory lock)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("AUTH_SECRET", "test-secret-for-placement-hardening-12345");
    vi.stubEnv("GEMINI_API_KEY", "fake-key");
    delete process.env.PLACEMENT_AI_PRESSURE_MODE;
  });

  it("grades guests objectively with 0 AI calls and sets writingPendingAi (Option B)", async () => {
    mocks.auth.mockResolvedValue(null);
    const form = getPlacementFormById("form_c")!;
    const req = new NextRequest("http://localhost:3000/api/tests/placement/submit", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "content-type": "application/json",
        "x-real-ip": "198.51.100.42",
      },
      body: JSON.stringify({
        formId: form.id,
        grammarAnswers: {},
        readingAnswers: {},
        listeningAnswers: {},
        writingResponses: {
          [form.writing[0].id]: "I like learning English every day because it is useful for work and travel.",
          [form.writing[1].id]: "In my view, practicing speaking with a partner builds confidence quickly.",
        },
      }),
    });

    const res = await submitPlacement(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.writingPendingAi).toBe(true);
    expect(json.placementResult.writingPendingAi).toBe(true);
    expect(mocks.generateContentWithFallback).not.toHaveBeenCalled();
  });

  it("skips external AI immediately when PLACEMENT_AI_PRESSURE_MODE=emergency_heuristic", async () => {
    process.env.PLACEMENT_AI_PRESSURE_MODE = "emergency_heuristic";
    const form = getPlacementFormById("form_c")!;
    const result = await evaluatePlacementWithAi(
      form,
      {
        grammarVocabScore: 60,
        grammarCorrect: 6,
        grammarTotal: 10,
        readingScore: 60,
        readingCorrect: 6,
        readingTotal: 10,
        listeningScore: 60,
        listeningCorrect: 6,
        listeningTotal: 10,
      },
      {
        [form.writing[0].id]: "I like learning English every day because it is useful for work and travel.",
        [form.writing[1].id]: "In my view, practicing speaking with a partner builds confidence quickly.",
      },
      { userId: "placement-test", totalBudgetMs: 16_000, maxAttempts: 4 }
    );
    expect(result.writingEval.usedFallback).toBe(true);
    expect(mocks.generateContentWithFallback).not.toHaveBeenCalled();
  });

  it("grades overflow locally and frees capacity when the four active AI reports finish", async () => {
    const form = getPlacementFormById("form_c")!;
    const objective = {
      grammarVocabScore: 60,
      grammarCorrect: 6,
      grammarTotal: 10,
      readingScore: 60,
      readingCorrect: 6,
      readingTotal: 10,
      listeningScore: 60,
      listeningCorrect: 6,
      listeningTotal: 10,
    };
    const runEval = () =>
      evaluatePlacementWithAi(
        form,
        objective,
        { [form.writing[0].id]: "I like English." },
        { userId: "placement-test", totalBudgetMs: 16_000, maxAttempts: 4 }
      );
    let release!: () => void;
    const busy = new Promise<void>(resolve => { release = resolve; });
    mocks.generateContentWithFallback.mockImplementation(async () => {
      await busy;
      return { text: "{}" };
    });
    const active = [1, 2, 3, 4].map(runEval);
    try {
      await vi.waitFor(() => expect(mocks.generateContentWithFallback).toHaveBeenCalledTimes(4));
      const overflow = await runEval();
      expect(overflow.writingEval.usedFallback).toBe(true);
    } finally {
      release();
      await Promise.all(active);
    }
    await runEval();
    expect(mocks.generateContentWithFallback).toHaveBeenCalledTimes(5);
  });

  it("serializes guest claim inside one transaction with pg_advisory_xact_lock", async () => {
    mocks.auth.mockResolvedValue({ user: { id: "user-1" } });
    mocks.xpEventFindUnique.mockResolvedValueOnce({ sourceId: "att-existing" });
    mocks.transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        $executeRaw: mocks.executeRaw,
        xpEvent: { findUnique: mocks.xpEventFindUnique },
        user: { findUnique: mocks.userFindUnique, update: mocks.userUpdate },
        testAttempt: { create: mocks.testAttemptCreate },
      })
    );

    const token = signGuestPlacementToken({
      formId: "form_c",
      version: 1,
      cefrLevel: "A2",
      overallScore: 60,
      sectionScores: { grammarVocab: 60, reading: 60, listening: 60, writing: 60 },
      objective: { grammarCorrect: 6, grammarTotal: 10, readingCorrect: 6, readingTotal: 10, listeningCorrect: 6, listeningTotal: 10 },
      writingFeedback: { task1Score: 60, task2Score: 60, overallWritingScore: 60, strengthEn: "Good", strengthAr: "جيد", improveEn: "More", improveAr: "أكثر", usedFallback: true },
      examinerReport: {
        overallSummaryEn: "Ok", overallSummaryAr: "جيد",
        strengthsEn: ["s"], strengthsAr: ["ق"],
        weaknessesEn: ["w"], weaknessesAr: ["ض"],
        actionPlanEn: ["a"], actionPlanAr: ["خ"],
      },
      cappedReason: null,
      recommendedTrack: { code: "A2", labelEn: "A2", labelAr: "A2" },
      submittedAnswers: { grammar: {}, reading: {}, listening: {} },
      completedAt: new Date().toISOString(),
    });

    const req = new NextRequest("http://localhost:3000/api/tests/placement/claim", {
      method: "POST",
      headers: { origin: "http://localhost:3000", "content-type": "application/json" },
      body: JSON.stringify({ guestClaimToken: token }),
    });
    const res = await claimPlacement(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.alreadyClaimed).toBe(true);
    expect(mocks.executeRaw).toHaveBeenCalledTimes(1);
    expect(mocks.testAttemptCreate).not.toHaveBeenCalled();
    expect(mocks.awardXP).not.toHaveBeenCalled();
  });
});
