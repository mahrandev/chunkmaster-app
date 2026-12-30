import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET as getWeeklyStatus } from "@/app/api/tests/weekly-ai/status/route";
import { POST as postWeeklyGenerate } from "@/app/api/tests/weekly-ai/generate/route";
import { POST as postWeeklySubmit } from "@/app/api/tests/weekly-ai/submit/route";
import { GET as getAttemptReport } from "@/app/api/tests/attempts/[id]/route";

const authMock = vi.fn();
const awardXpMock = vi.fn();
const generateContentWithFallbackMock = vi.fn();

const userFindUniqueMock = vi.fn();
const lessonFindManyMock = vi.fn();
const readingFindManyMock = vi.fn();
const weeklySessionFindFirstMock = vi.fn();
const weeklySessionFindUniqueMock = vi.fn();
const weeklySessionCreateMock = vi.fn();
const weeklySessionUpdateMock = vi.fn();
const weeklySessionUpdateManyMock = vi.fn();
const executeRawMock = vi.fn();
const testAttemptCreateMock = vi.fn();
const testAttemptFindFirstMock = vi.fn();
const cardFindManyMock = vi.fn();

const txClient = {
  user: {
    findUnique: (...args: unknown[]) => userFindUniqueMock(...args),
    update: vi.fn(),
  },
  xpEvent: {
    createMany: vi.fn().mockResolvedValue({ count: 1 }),
  },
  testAttempt: {
    create: (...args: unknown[]) => testAttemptCreateMock(...args),
    findFirst: (...args: unknown[]) => testAttemptFindFirstMock(...args),
  },
  weeklyExamSession: {
    findFirst: (...args: unknown[]) => weeklySessionFindFirstMock(...args),
    findUnique: (...args: unknown[]) => weeklySessionFindUniqueMock(...args),
    create: (...args: unknown[]) => weeklySessionCreateMock(...args),
    update: (...args: unknown[]) => weeklySessionUpdateMock(...args),
    updateMany: (...args: unknown[]) => weeklySessionUpdateManyMock(...args),
  },
  $executeRaw: (...args: unknown[]) => executeRawMock(...args),
};

const transactionMock = vi.fn(
  async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient)
);

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/xp", () => ({
  awardXP: (...args: unknown[]) => awardXpMock(...args),
}));

vi.mock("@/lib/ai-orchestrator", () => ({
  generateContentWithFallback: (...args: unknown[]) =>
    generateContentWithFallbackMock(...args),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => userFindUniqueMock(...args),
    },
    userLessonCompletion: {
      findMany: (...args: unknown[]) => lessonFindManyMock(...args),
    },
    readingProgress: {
      findMany: (...args: unknown[]) => readingFindManyMock(...args),
    },
    weeklyExamSession: {
      findFirst: (...args: unknown[]) => weeklySessionFindFirstMock(...args),
      findUnique: (...args: unknown[]) => weeklySessionFindUniqueMock(...args),
      create: (...args: unknown[]) => weeklySessionCreateMock(...args),
      update: (...args: unknown[]) => weeklySessionUpdateMock(...args),
      updateMany: (...args: unknown[]) => weeklySessionUpdateManyMock(...args),
    },
    testAttempt: {
      create: (...args: unknown[]) => testAttemptCreateMock(...args),
      findFirst: (...args: unknown[]) => testAttemptFindFirstMock(...args),
    },
    card: {
      findMany: (...args: unknown[]) => cardFindManyMock(...args),
    },
    $executeRaw: (...args: unknown[]) => executeRawMock(...args),
    $transaction: (cb: (tx: typeof txClient) => Promise<unknown>) =>
      transactionMock(cb),
  },
}));

function makeStoredExamPayload() {
  return {
    objectiveQuestions: [
      {
        id: "oq_1",
        type: "vocab_mcq",
        promptEn: "Choose the meaning of 'agree'.",
        promptAr: "اختر معنى كلمة 'agree'.",
        options: [
          "To have the same opinion",
          "To walk away quickly",
          "To cook dinner slowly",
          "To lock a wooden door",
        ],
        correctIndex: 0,
        explanationEn: "'Agree' means sharing the same opinion.",
        explanationAr: "تعني الموافقة في الرأي.",
        targetChunks: ["agree"],
      },
      {
        id: "oq_2",
        type: "vocab_mcq",
        promptEn: "Choose the meaning of 'arrive'.",
        promptAr: "اختر معنى كلمة 'arrive'.",
        options: [
          "To reach a destination",
          "To forget a promise",
          "To borrow money",
          "To repair a window",
        ],
        correctIndex: 0,
        explanationEn: "'Arrive' means reaching a place.",
        explanationAr: "تعني الوصول إلى مكان.",
        targetChunks: ["arrive"],
      },
      {
        id: "oq_3",
        type: "chunk_dialogue_mcq",
        promptEn: "Complete: 'Hi Omar, [ _____ ] today?'",
        promptAr: "أكمل الحوار: 'Hi Omar, [ _____ ] today?'",
        options: ["how are you", "what time", "where from", "which bus"],
        correctIndex: 0,
        explanationEn: "'How are you' asks politely about wellbeing.",
        explanationAr: "تعبير للسؤال عن الحال.",
        targetChunks: ["How are you"],
      },
      {
        id: "oq_4",
        type: "chunk_dialogue_mcq",
        promptEn: "Choose the polite response to 'How are you?'.",
        promptAr: "اختر الرد المناسب على 'How are you?'.",
        options: [
          "Fine, thanks.",
          "Yesterday morning.",
          "Under the table.",
          "Blue notebook.",
        ],
        correctIndex: 0,
        explanationEn: "'Fine, thanks.' is a natural greeting reply.",
        explanationAr: "رد طبيعي ومهذب.",
        targetChunks: ["Fine, thanks"],
      },
      {
        id: "oq_5",
        type: "reading_comp_mcq",
        promptEn: "In Ali Baba, who helped protect Ali Baba's family?",
        promptAr: "في قصة علي بابا، من ساعد في حماية الأسرة؟",
        passage: "Morgiana noticed the danger outside and acted quickly to save Ali Baba.",
        options: ["Morgiana", "The tailor", "A neighbor", "A merchant"],
        correctIndex: 0,
        explanationEn: "Morgiana noticed the danger and saved Ali Baba.",
        explanationAr: "مرجانة لاحظت الخطر وتصرفت بسرعة.",
        targetChunks: ["noticed the danger"],
      },
      {
        id: "oq_6",
        type: "reading_comp_mcq",
        promptEn: "Why did Ali Baba wait quietly near the cave?",
        promptAr: "لماذا انتظر علي بابا بهدوء قرب الكهف؟",
        passage: "Ali Baba hid behind a tree so the forty thieves would not see him.",
        options: [
          "So the thieves would not see him",
          "To wait for rain to stop",
          "To fix his horse saddle",
          "To meet an old friend",
        ],
        correctIndex: 0,
        explanationEn: "He hid behind a tree to avoid being seen.",
        explanationAr: "اختبأ حتى لا يراه اللصوص.",
        targetChunks: ["hid behind"],
      },
      {
        id: "oq_7",
        type: "listening_tts_mcq",
        promptEn: "Listen to Adam and choose his job.",
        promptAr: "استمع إلى آدم واختر وظيفته.",
        audioText: "I am an engineer at a design office downtown.",
        options: ["An engineer", "A pilot", "A baker", "A doctor"],
        correctIndex: 0,
        explanationEn: "Adam says he is an engineer.",
        explanationAr: "قال آدم إنه مهندس.",
        targetChunks: ["design office"],
      },
      {
        id: "oq_8",
        type: "listening_tts_mcq",
        promptEn: "Listen and identify where Adam lives.",
        promptAr: "استمع وحدد مكان سكن آدم.",
        audioText: "I am right next door, in apartment five.",
        options: [
          "Apartment five",
          "Apartment two",
          "Apartment nine",
          "Apartment ten",
        ],
        correctIndex: 0,
        explanationEn: "Adam lives in apartment five.",
        explanationAr: "يسكن في الشقة رقم خمسة.",
        targetChunks: ["right next door"],
      },
    ],
    writingTasks: [
      {
        id: "wt_1",
        type: "applied_writing" as const,
        promptEn: "Write a natural sentence using 'agree' in an everyday context.",
        promptAr: "اكتب جملة طبيعية تستخدم فيها كلمة 'agree' في موقف يومي.",
        targetChunks: ["agree"],
        modelExample: "We always agree on our weekly study plan.",
      },
    ],
  };
}

function makeSampleCompletions() {
  return [
    {
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u1",
      level: "A1",
      score: 95,
      completedAt: new Date("2026-11-24T10:00:00.000Z"),
    },
    {
      contentType: "LISTENING",
      contentId: "a1-listening-01",
      level: "A1",
      score: 90,
      completedAt: new Date("2026-11-25T10:00:00.000Z"),
    },
  ];
}

describe("Weekly AI Exam APIs & Report Branch", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockReset();
    awardXpMock.mockReset();
    generateContentWithFallbackMock.mockReset();
    userFindUniqueMock.mockReset();
    lessonFindManyMock.mockReset();
    readingFindManyMock.mockReset();
    weeklySessionFindFirstMock.mockReset();
    weeklySessionFindUniqueMock.mockReset();
    weeklySessionCreateMock.mockReset();
    weeklySessionUpdateMock.mockReset();
    weeklySessionUpdateManyMock.mockReset().mockResolvedValue({ count: 1 });
    executeRawMock.mockReset().mockResolvedValue(1);
    testAttemptCreateMock.mockReset();
    testAttemptFindFirstMock.mockReset();
    cardFindManyMock.mockReset();
    txClient.user.update.mockReset();
    txClient.xpEvent.createMany.mockReset().mockResolvedValue({ count: 1 });
    transactionMock
      .mockReset()
      .mockImplementation(
        async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient)
      );

    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("GEMINI_API_KEY", "");

    userFindUniqueMock.mockResolvedValue({ cefrLevel: "A2" });
    lessonFindManyMock.mockResolvedValue([]);
    readingFindManyMock.mockResolvedValue([]);
    weeklySessionFindFirstMock.mockResolvedValue(null);
    weeklySessionFindUniqueMock.mockResolvedValue(null);
    testAttemptFindFirstMock.mockResolvedValue(null);
    cardFindManyMock.mockResolvedValue([]);
    awardXpMock.mockResolvedValue({ awarded: true, amount: 40 });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("GET /api/tests/weekly-ai/status", () => {
    it("returns 401 when unauthenticated", async () => {
      authMock.mockResolvedValueOnce(null);
      const GET = getWeeklyStatus;

      const res = await GET();
      expect(res.status).toBe(401);
    });

    it("returns eligibility, completedCount, clamped cefrLevel, activeSession, cooldown, and lastAttemptId", async () => {
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      userFindUniqueMock.mockResolvedValueOnce({ cefrLevel: "C1" });
      lessonFindManyMock.mockResolvedValueOnce(makeSampleCompletions());
      weeklySessionFindFirstMock.mockResolvedValueOnce({
        id: "sess_active",
        userId: "user_1",
        cefrLevel: "B2",
        status: "IN_PROGRESS",
        groundedScope: { totalCompletedItems: 2 },
        examPayload: makeStoredExamPayload(),
        attemptId: null,
        generatedAt: new Date(Date.now() - 2 * 3_600_000),
        expiresAt: new Date(Date.now() + 22 * 3_600_000),
        submittedAt: null,
      });
      testAttemptFindFirstMock.mockResolvedValueOnce({ id: "att_prev_1" });

      const GET = getWeeklyStatus;
      const res = await GET();
      const json = (await res.json()) as {
        eligible: boolean;
        completedCount: number;
        cefrLevel: string;
        activeSession: unknown;
        cooldown: unknown;
        lastAttemptId: string | null;
      };

      expect(res.status).toBe(200);
      expect(json.eligible).toBe(true);
      expect(json.completedCount).toBe(2);
      expect(json.cefrLevel).toBe("B2");
      expect(json.activeSession).not.toBeNull();
      expect(json.cooldown).toBeDefined();
      expect(json.lastAttemptId).toBe("att_prev_1");
    });

    it("preserves lastSubmittedAt from earlier SUBMITTED session when latest session is EXPIRED", async () => {
      const earlierSubmittedAt = new Date("2026-11-24T12:00:00.000Z");
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      weeklySessionFindFirstMock
        .mockResolvedValueOnce({
          id: "sess_latest_expired",
          userId: "user_1",
          cefrLevel: "A2",
          status: "EXPIRED",
          groundedScope: {},
          examPayload: makeStoredExamPayload(),
          attemptId: null,
          generatedAt: new Date("2026-11-25T10:00:00.000Z"),
          expiresAt: new Date("2026-11-26T10:00:00.000Z"),
          submittedAt: null,
        })
        .mockResolvedValueOnce({
          generatedAt: earlierSubmittedAt,
        });
      // sample completions has 2026-11-24T10:00 (before earlierSubmittedAt) and 2026-11-25T10:00 (after earlierSubmittedAt)
      lessonFindManyMock.mockResolvedValueOnce(makeSampleCompletions());

      const GET = getWeeklyStatus;
      const res = await GET();
      const json = (await res.json()) as {
        completedCount: number;
        newCompletedCount: number;
      };

      expect(res.status).toBe(200);
      expect(json.completedCount).toBe(2);
      expect(json.newCompletedCount).toBe(1);
    });
  });

  describe("POST /api/tests/weekly-ai/generate", () => {
    it("returns 401 when unauthenticated and 403 on mismatched Origin in production", async () => {
      authMock.mockResolvedValueOnce(null);
      const POST = postWeeklyGenerate;

      const unauthRes = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/generate", {
          method: "POST",
        })
      );
      expect(unauthRes.status).toBe(401);

      vi.stubEnv("NODE_ENV", "production");
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });

      const evilRes = await POST(
        new NextRequest("https://chunkmaster.app/api/tests/weekly-ai/generate", {
          method: "POST",
          headers: {
            host: "chunkmaster.app",
            origin: "https://evil.example",
          },
        })
      );
      expect(evilRes.status).toBe(403);
    });

    it("returns 400 NO_COMPLETED_ITEMS when user has 0 completed items with 0 AI calls", async () => {
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      lessonFindManyMock.mockResolvedValueOnce([]);
      readingFindManyMock.mockResolvedValueOnce([]);

      const POST = postWeeklyGenerate;
      const res = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/generate", {
          method: "POST",
        })
      );
      const json = (await res.json()) as { error: string };

      expect(res.status).toBe(400);
      expect(json.error).toBe("NO_COMPLETED_ITEMS");
      expect(generateContentWithFallbackMock).not.toHaveBeenCalled();
    });

    it("creates WeeklyExamSession (IN_PROGRESS, +24h expiry) and returns client paper with zero correctIndex leaks", async () => {
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      lessonFindManyMock.mockResolvedValueOnce(makeSampleCompletions());

      const nowMs = Date.now();
      const generatedAt = new Date(nowMs);
      const expiresAt = new Date(nowMs + 24 * 3_600_000);
      weeklySessionCreateMock.mockImplementationOnce(
        async (args: { data: Record<string, unknown> }) => ({
          id: "sess_created_1",
          ...args.data,
          generatedAt: (args.data.generatedAt as Date | undefined) ?? generatedAt,
          expiresAt: (args.data.expiresAt as Date | undefined) ?? expiresAt,
        })
      );

      const POST = postWeeklyGenerate;
      const res = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/generate", {
          method: "POST",
        })
      );
      const json = (await res.json()) as {
        resumed: boolean;
        sessionId: string;
        cefrLevel: string;
        groundedScope: Record<string, unknown>;
        expiresAt: string;
        paper: {
          objectiveQuestions: Array<Record<string, unknown>>;
          writingTasks: Array<Record<string, unknown>>;
        };
      };

      expect(res.status).toBe(200);
      expect(json.resumed).toBe(false);
      expect(json.sessionId).toBe("sess_created_1");
      expect(json.cefrLevel).toBe("A2");
      expect(json.groundedScope).toBeDefined();
      expect(json.expiresAt).toBeTruthy();

      expect(weeklySessionCreateMock).toHaveBeenCalledTimes(1);
      const createData = weeklySessionCreateMock.mock.calls[0]![0].data as {
        status: string;
        expiresAt: Date;
        generatedAt?: Date;
      };
      expect(createData.status).toBe("IN_PROGRESS");
      expect(createData.expiresAt).toBeInstanceOf(Date);
      const deltaMs = createData.generatedAt
        ? createData.expiresAt.getTime() - createData.generatedAt.getTime()
        : createData.expiresAt.getTime() - nowMs;
      expect(deltaMs).toBeGreaterThanOrEqual(24 * 3_600_000 - 5_000);
      expect(deltaMs).toBeLessThanOrEqual(24 * 3_600_000 + 5_000);

      expect(json.paper.objectiveQuestions.length).toBeGreaterThanOrEqual(8);
      for (const q of json.paper.objectiveQuestions) {
        expect("correctIndex" in q).toBe(false);
      }
      expect(JSON.stringify(json.paper)).not.toContain('"correctIndex"');
    });

    it("resumes active IN_PROGRESS session before expiry with 0 AI calls and no duplicate session creation", async () => {
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      const activePayload = makeStoredExamPayload();
      weeklySessionFindFirstMock.mockResolvedValueOnce({
        id: "sess_existing_1",
        userId: "user_1",
        cefrLevel: "A2",
        status: "IN_PROGRESS",
        groundedScope: { totalCompletedItems: 2 },
        examPayload: activePayload,
        attemptId: null,
        generatedAt: new Date(Date.now() - 3_600_000),
        expiresAt: new Date(Date.now() + 23 * 3_600_000),
        submittedAt: null,
      });

      const POST = postWeeklyGenerate;
      const res = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/generate", {
          method: "POST",
        })
      );
      const json = (await res.json()) as {
        resumed: boolean;
        sessionId: string;
        paper: { objectiveQuestions: Array<Record<string, unknown>> };
      };

      expect(res.status).toBe(200);
      expect(json.resumed).toBe(true);
      expect(json.sessionId).toBe("sess_existing_1");
      expect(generateContentWithFallbackMock).not.toHaveBeenCalled();
      expect(weeklySessionCreateMock).not.toHaveBeenCalled();
      expect(JSON.stringify(json.paper)).not.toContain('"correctIndex"');
    });

    it("marks expired IN_PROGRESS session as EXPIRED and enforces 7-day cooldown from generatedAt (429)", async () => {
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      const generatedAt = new Date(Date.now() - 25 * 3_600_000);
      const expiresAt = new Date(generatedAt.getTime() + 24 * 3_600_000);
      weeklySessionFindFirstMock.mockResolvedValueOnce({
        id: "sess_expired_1",
        userId: "user_1",
        cefrLevel: "A2",
        status: "IN_PROGRESS",
        groundedScope: { totalCompletedItems: 2 },
        examPayload: makeStoredExamPayload(),
        attemptId: null,
        generatedAt,
        expiresAt,
        submittedAt: null,
      });
      weeklySessionUpdateMock.mockResolvedValueOnce({
        id: "sess_expired_1",
        status: "EXPIRED",
      });
      testAttemptFindFirstMock.mockResolvedValueOnce({ id: "att_last_1" });

      const POST = postWeeklyGenerate;
      const res = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/generate", {
          method: "POST",
        })
      );
      const json = (await res.json()) as {
        error: string;
        cooldown: { canTakeTest: boolean };
        lastAttemptId: string | null;
      };

      expect(weeklySessionUpdateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "sess_expired_1" },
          data: expect.objectContaining({ status: "EXPIRED" }),
        })
      );
      expect(res.status).toBe(429);
      expect(json.error).toBe("COOLDOWN_ACTIVE");
      expect(json.cooldown.canTakeTest).toBe(false);
      expect(json.lastAttemptId).toBe("att_last_1");
      expect(generateContentWithFallbackMock).not.toHaveBeenCalled();
      expect(weeklySessionCreateMock).not.toHaveBeenCalled();
    });

    it("returns 409 GENERATION_IN_PROGRESS for concurrent same-user requests and releases lock afterward", async () => {
      vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
      authMock.mockResolvedValue({ user: { id: "user_concurrent" } });
      lessonFindManyMock.mockResolvedValue(makeSampleCompletions());

      let resolveDeferred!: (value: { text: string }) => void;
      const deferred = new Promise<{ text: string }>((resolve) => {
        resolveDeferred = resolve;
      });
      generateContentWithFallbackMock.mockReturnValueOnce(deferred);

      weeklySessionCreateMock.mockResolvedValueOnce({
        id: "sess_conc_1",
        userId: "user_concurrent",
        cefrLevel: "A2",
        status: "IN_PROGRESS",
        groundedScope: {},
        examPayload: makeStoredExamPayload(),
        generatedAt: new Date(),
        expiresAt: new Date(Date.now() + 24 * 3_600_000),
      });

      const POST = postWeeklyGenerate;

      const firstPromise = POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/generate", {
          method: "POST",
        })
      );

      // Yield microtasks so first request acquires the in-flight lock and awaits AI
      await Promise.resolve();
      await Promise.resolve();
      await new Promise((r) => setTimeout(r, 15));

      const secondRes = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/generate", {
          method: "POST",
        })
      );
      const secondJson = (await secondRes.json()) as { error: string };
      expect(secondRes.status).toBe(409);
      expect(secondJson.error).toBe("GENERATION_IN_PROGRESS");

      resolveDeferred({ text: JSON.stringify(makeStoredExamPayload()) });
      const firstRes = await firstPromise;
      expect(firstRes.status).toBe(200);

      // Lock must now be released — a subsequent call is not blocked with 409
      weeklySessionFindFirstMock.mockResolvedValueOnce({
        id: "sess_conc_1",
        userId: "user_concurrent",
        cefrLevel: "A2",
        status: "IN_PROGRESS",
        groundedScope: {},
        examPayload: makeStoredExamPayload(),
        generatedAt: new Date(),
        expiresAt: new Date(Date.now() + 24 * 3_600_000),
        submittedAt: null,
      });
      const thirdRes = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/generate", {
          method: "POST",
        })
      );
      expect(thirdRes.status).toBe(200);
    });

    it("falls back cleanly to buildDeterministicWeeklyExam (200, never 500) when AI aborts or returns malformed JSON", async () => {
      vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
      const POST = postWeeklyGenerate;

      // Case 1: AI throws / aborts
      authMock.mockResolvedValueOnce({ user: { id: "user_fb_1" } });
      lessonFindManyMock.mockResolvedValueOnce(makeSampleCompletions());
      generateContentWithFallbackMock.mockRejectedValueOnce(
        new DOMException("Aborted", "AbortError")
      );
      weeklySessionCreateMock.mockImplementationOnce(
        async (args: { data: Record<string, unknown> }) => ({
          id: "sess_fb_1",
          ...args.data,
          generatedAt: new Date(),
          expiresAt: new Date(Date.now() + 24 * 3_600_000),
        })
      );

      const abortRes = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/generate", {
          method: "POST",
        })
      );
      const abortJson = (await abortRes.json()) as {
        paper: { objectiveQuestions: unknown[] };
      };
      expect(abortRes.status).toBe(200);
      expect(abortJson.paper.objectiveQuestions.length).toBeGreaterThanOrEqual(8);

      // Case 2: AI returns malformed JSON
      authMock.mockResolvedValueOnce({ user: { id: "user_fb_2" } });
      lessonFindManyMock.mockResolvedValueOnce(makeSampleCompletions());
      generateContentWithFallbackMock.mockResolvedValueOnce({
        text: "{not-valid-json",
      });
      weeklySessionCreateMock.mockImplementationOnce(
        async (args: { data: Record<string, unknown> }) => ({
          id: "sess_fb_2",
          ...args.data,
          generatedAt: new Date(),
          expiresAt: new Date(Date.now() + 24 * 3_600_000),
        })
      );

      const badJsonRes = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/generate", {
          method: "POST",
        })
      );
      const badJsonBody = (await badJsonRes.json()) as {
        paper: { objectiveQuestions: unknown[] };
      };
      expect(badJsonRes.status).toBe(200);
      expect(badJsonBody.paper.objectiveQuestions.length).toBeGreaterThanOrEqual(8);
    });

    it("recovers from cross-instance P2002 collision on create by returning resumed active session (200)", async () => {
      const POST = postWeeklyGenerate;
      authMock.mockResolvedValueOnce({ user: { id: "user_race_gen" } });
      lessonFindManyMock.mockResolvedValueOnce(makeSampleCompletions());

      const winningPayload = makeStoredExamPayload();
      const winningSession = {
        id: "sess_winner_1",
        userId: "user_race_gen",
        cefrLevel: "A2",
        status: "IN_PROGRESS",
        groundedScope: { totalCompletedItems: 2 },
        examPayload: winningPayload,
        attemptId: null,
        generatedAt: new Date(),
        expiresAt: new Date(Date.now() + 24 * 3_600_000),
        submittedAt: null,
      };

      const p2002Error = Object.assign(new Error("Unique constraint failed"), {
        code: "P2002",
      });
      weeklySessionCreateMock.mockRejectedValueOnce(p2002Error);
      // Initial findFirst (outer) + tx re-check findFirst -> null, P2002 recovery findFirst -> winningSession
      weeklySessionFindFirstMock
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(winningSession);

      const res = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/generate", {
          method: "POST",
        })
      );
      const json = (await res.json()) as {
        resumed: boolean;
        sessionId: string;
        paper: { objectiveQuestions: Array<Record<string, unknown>> };
      };

      expect(res.status).toBe(200);
      expect(json.resumed).toBe(true);
      expect(json.sessionId).toBe("sess_winner_1");
      expect(JSON.stringify(json.paper)).not.toContain('"correctIndex"');
    });
  });

  describe("POST /api/tests/weekly-ai/submit", () => {
    it("enforces auth (401), ownership/not found (404), duplicate submit (409), and 15m grace period (400)", async () => {
      const POST = postWeeklySubmit;

      // 401 unauthenticated
      authMock.mockResolvedValueOnce(null);
      const res401 = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/submit", {
          method: "POST",
          body: JSON.stringify({
            sessionId: "sess_1",
            objectiveAnswers: {},
            writingResponses: {},
          }),
        })
      );
      expect(res401.status).toBe(401);

      // 404 wrong owner / not found
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      weeklySessionFindFirstMock.mockResolvedValueOnce(null);
      weeklySessionFindUniqueMock.mockResolvedValueOnce({
        id: "sess_other",
        userId: "other_user",
        status: "IN_PROGRESS",
      });
      const res404 = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/submit", {
          method: "POST",
          body: JSON.stringify({
            sessionId: "sess_other",
            objectiveAnswers: {},
            writingResponses: {},
          }),
        })
      );
      expect(res404.status).toBe(404);

      // 409 already SUBMITTED
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      const submittedSession = {
        id: "sess_done",
        userId: "user_1",
        cefrLevel: "A2",
        status: "SUBMITTED",
        examPayload: makeStoredExamPayload(),
        attemptId: "att_existing",
        generatedAt: new Date(Date.now() - 3_600_000),
        expiresAt: new Date(Date.now() + 23 * 3_600_000),
        submittedAt: new Date(),
      };
      weeklySessionFindFirstMock.mockResolvedValueOnce(submittedSession);
      weeklySessionFindUniqueMock.mockResolvedValueOnce(submittedSession);
      const res409 = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/submit", {
          method: "POST",
          body: JSON.stringify({
            sessionId: "sess_done",
            objectiveAnswers: {},
            writingResponses: {},
          }),
        })
      );
      expect(res409.status).toBe(409);

      // 400 past expiresAt + 15m grace period
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      const expiredSession = {
        id: "sess_too_late",
        userId: "user_1",
        cefrLevel: "A2",
        status: "IN_PROGRESS",
        examPayload: makeStoredExamPayload(),
        attemptId: null,
        generatedAt: new Date(Date.now() - 25 * 3_600_000),
        expiresAt: new Date(Date.now() - 16 * 60_000),
        submittedAt: null,
      };
      weeklySessionFindFirstMock.mockResolvedValueOnce(expiredSession);
      weeklySessionFindUniqueMock.mockResolvedValueOnce(expiredSession);
      const res400 = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/submit", {
          method: "POST",
          body: JSON.stringify({
            sessionId: "sess_too_late",
            objectiveAnswers: {},
            writingResponses: {},
          }),
        })
      );
      expect(res400.status).toBe(400);
    });

    it("grades server-side with heuristic fallback, persists TestAttempt & SUBMITTED session in $transaction, and awards 40 XP (< 85) with dedupeKey", async () => {
      const POST = postWeeklySubmit;
      const payload = makeStoredExamPayload();

      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      const sessionRow = {
        id: "sess_sub_40",
        userId: "user_1",
        cefrLevel: "A2",
        status: "IN_PROGRESS",
        groundedScope: { totalCompletedItems: 2 },
        examPayload: payload,
        attemptId: null,
        generatedAt: new Date(Date.now() - 3_600_000),
        expiresAt: new Date(Date.now() + 23 * 3_600_000),
        submittedAt: null,
      };
      weeklySessionFindFirstMock.mockResolvedValueOnce(sessionRow);
      weeklySessionFindUniqueMock.mockResolvedValueOnce(sessionRow);
      testAttemptCreateMock.mockResolvedValueOnce({
        id: "att_weekly_40",
        createdAt: new Date(),
      });
      weeklySessionUpdateMock.mockResolvedValueOnce({
        id: "sess_sub_40",
        status: "SUBMITTED",
      });
      awardXpMock.mockResolvedValueOnce({ awarded: true, amount: 40 });

      // 5/8 objective correct + empty writing -> overallScore < 85 -> 40 XP
      const objectiveAnswers = Object.fromEntries(
        payload.objectiveQuestions.map((q, idx) => [q.id, idx < 5 ? 0 : 1])
      );

      const res = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/submit", {
          method: "POST",
          body: JSON.stringify({
            sessionId: "sess_sub_40",
            objectiveAnswers,
            writingResponses: { wt_1: "" },
          }),
        })
      );
      const json = (await res.json()) as {
        attemptId: string;
        overallScore: number;
        xpAwarded: number;
        cooldown: { canTakeTest: boolean };
      };

      expect(res.status).toBe(200);
      expect(json.attemptId).toBe("att_weekly_40");
      expect(json.overallScore).toBeLessThan(85);
      expect(json.xpAwarded).toBe(40);
      expect(json.cooldown.canTakeTest).toBe(false);

      expect(transactionMock).toHaveBeenCalledTimes(1);
      expect(testAttemptCreateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: "user_1",
            testType: "WEEKLY_AI_PROGRESS",
          }),
        })
      );
      expect(weeklySessionUpdateMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: "sess_sub_40" },
          data: expect.objectContaining({
            status: "SUBMITTED",
            attemptId: "att_weekly_40",
            submittedAt: expect.any(Date),
          }),
        })
      );
      expect(awardXpMock).toHaveBeenCalledWith(
        "user_1",
        40,
        expect.any(String),
        expect.anything(),
        expect.objectContaining({
          dedupeKey: "weekly_ai_exam:sess_sub_40",
        })
      );
    });

    it("awards +15 mastery bonus (55 XP total) when overallScore >= 85 and falls back cleanly if AI throws during writing grading", async () => {
      vi.stubEnv("GEMINI_API_KEY", "test-gemini-key");
      const POST = postWeeklySubmit;
      const payload = makeStoredExamPayload();

      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      const sessionRow = {
        id: "sess_sub_55",
        userId: "user_1",
        cefrLevel: "A2",
        status: "IN_PROGRESS",
        groundedScope: { totalCompletedItems: 2 },
        examPayload: payload,
        attemptId: null,
        generatedAt: new Date(Date.now() - 3_600_000),
        expiresAt: new Date(Date.now() + 23 * 3_600_000),
        submittedAt: null,
      };
      weeklySessionFindFirstMock.mockResolvedValueOnce(sessionRow);
      weeklySessionFindUniqueMock.mockResolvedValueOnce(sessionRow);
      generateContentWithFallbackMock.mockRejectedValueOnce(
        new Error("AI timeout")
      );
      testAttemptCreateMock.mockResolvedValueOnce({
        id: "att_weekly_55",
        createdAt: new Date(),
      });
      weeklySessionUpdateMock.mockResolvedValueOnce({
        id: "sess_sub_55",
        status: "SUBMITTED",
      });
      awardXpMock.mockResolvedValueOnce({ awarded: true, amount: 55 });

      const objectiveAnswers = Object.fromEntries(
        payload.objectiveQuestions.map((q) => [q.id, q.correctIndex])
      );

      const res = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/submit", {
          method: "POST",
          body: JSON.stringify({
            sessionId: "sess_sub_55",
            objectiveAnswers,
            writingResponses: {
              wt_1: "We always agree on our weekly English study schedule together.",
            },
          }),
        })
      );
      const json = (await res.json()) as {
        attemptId: string;
        overallScore: number;
        xpAwarded: number;
      };

      expect(res.status).toBe(200);
      expect(json.attemptId).toBe("att_weekly_55");
      expect(json.overallScore).toBeGreaterThanOrEqual(85);
      expect(json.xpAwarded).toBe(55);
      expect(awardXpMock).toHaveBeenCalledWith(
        "user_1",
        55,
        expect.any(String),
        expect.anything(),
        expect.objectContaining({
          dedupeKey: "weekly_ai_exam:sess_sub_55",
        })
      );
    });

    it("rejects mismatched Origin with 403 on submit in production", async () => {
      vi.stubEnv("NODE_ENV", "production");
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      const POST = postWeeklySubmit;

      const res = await POST(
        new NextRequest("https://chunkmaster.app/api/tests/weekly-ai/submit", {
          method: "POST",
          headers: { Origin: "https://evil.example" },
          body: JSON.stringify({
            sessionId: "sess_sub_csrf",
            objectiveAnswers: {},
            writingResponses: {},
          }),
        })
      );

      expect(res.status).toBe(403);
      expect(weeklySessionFindFirstMock).not.toHaveBeenCalled();
      expect(transactionMock).not.toHaveBeenCalled();
    });

    it("guards concurrent double-submit TOCTOU race atomically inside $transaction with 409 ALREADY_SUBMITTED and zero duplicate TestAttempt/XP", async () => {
      const POST = postWeeklySubmit;
      const payload = makeStoredExamPayload();

      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      const sessionRow = {
        id: "sess_race_sub",
        userId: "user_1",
        cefrLevel: "A2",
        status: "IN_PROGRESS",
        groundedScope: { totalCompletedItems: 2 },
        examPayload: payload,
        attemptId: null,
        generatedAt: new Date(Date.now() - 3_600_000),
        expiresAt: new Date(Date.now() + 23 * 3_600_000),
        submittedAt: null,
      };
      weeklySessionFindFirstMock.mockResolvedValueOnce(sessionRow);
      // Simulate losing atomic claim inside $transaction
      weeklySessionUpdateManyMock.mockResolvedValueOnce({ count: 0 });
      weeklySessionFindUniqueMock.mockResolvedValueOnce({
        id: "sess_race_sub",
        attemptId: "att_winner_1",
      });

      const res = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/submit", {
          method: "POST",
          body: JSON.stringify({
            sessionId: "sess_race_sub",
            objectiveAnswers: {},
            writingResponses: {},
          }),
        })
      );
      const json = (await res.json()) as {
        error: string;
        attemptId?: string | null;
      };

      expect(res.status).toBe(409);
      expect(json.error).toBe("ALREADY_SUBMITTED");
      expect(json.attemptId).toBe("att_winner_1");
      expect(testAttemptCreateMock).not.toHaveBeenCalled();
      expect(awardXpMock).not.toHaveBeenCalled();
    });

    it("returns xpAwarded: 0 when awardXP deduplicates (awarded: false)", async () => {
      const POST = postWeeklySubmit;
      const payload = makeStoredExamPayload();

      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      weeklySessionFindFirstMock.mockResolvedValueOnce({
        id: "sess_dedupe_xp",
        userId: "user_1",
        cefrLevel: "A2",
        status: "IN_PROGRESS",
        groundedScope: { totalCompletedItems: 2 },
        examPayload: payload,
        attemptId: null,
        generatedAt: new Date(Date.now() - 3_600_000),
        expiresAt: new Date(Date.now() + 23 * 3_600_000),
        submittedAt: null,
      });
      weeklySessionUpdateManyMock.mockResolvedValueOnce({ count: 1 });
      testAttemptCreateMock.mockResolvedValueOnce({
        id: "att_dedupe_xp",
        createdAt: new Date(),
      });
      weeklySessionUpdateMock.mockResolvedValueOnce({
        id: "sess_dedupe_xp",
        status: "SUBMITTED",
      });
      awardXpMock.mockResolvedValueOnce({ awarded: false, amount: 0 });

      const res = await POST(
        new NextRequest("http://localhost:3000/api/tests/weekly-ai/submit", {
          method: "POST",
          body: JSON.stringify({
            sessionId: "sess_dedupe_xp",
            objectiveAnswers: {},
            writingResponses: {},
          }),
        })
      );
      const json = (await res.json()) as {
        attemptId: string;
        xpAwarded: number;
      };

      expect(res.status).toBe(200);
      expect(json.attemptId).toBe("att_dedupe_xp");
      expect(json.xpAwarded).toBe(0);
    });
  });

  describe("GET /api/tests/attempts/[id] (WEEKLY_AI_PROGRESS)", () => {
    it("returns 200 with testType WEEKLY_AI_PROGRESS, shareToken: null, and weeklyResult with synced missedChunks", async () => {
      const GET = getAttemptReport;

      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      testAttemptFindFirstMock.mockResolvedValueOnce({
        id: "att_weekly_done",
        userId: "user_1",
        testType: "WEEKLY_AI_PROGRESS",
        trackKey: "A2",
        cefrLevel: "A2",
        overallScore: 78,
        sectionScores: {
          vocab: 80,
          shadowing: 100,
          reading: 50,
          listening: 100,
          writing: 75,
        },
        details: {
          gradingStatus: "COMPLETED",
          objectiveSummary: {
            correctCount: 6,
            totalCount: 8,
            accuracyPercent: 75,
          },
          questionReviews: [
            {
              id: "oq_1",
              type: "vocab_mcq",
              promptEn: "Choose the meaning of 'agree'.",
              selectedIndex: 0,
              correctIndex: 0,
              isCorrect: true,
              explanationEn: "Correct.",
              explanationAr: "صحيح.",
            },
            {
              id: "oq_5",
              type: "reading_comp_mcq",
              promptEn: "Who helped protect Ali Baba's family?",
              selectedIndex: 1,
              correctIndex: 0,
              isCorrect: false,
              explanationEn: "Morgiana helped.",
              explanationAr: "مرجانة هي من ساعد.",
            },
          ],
          writingEvaluations: [
            {
              taskId: "wt_1",
              userAnswer: "We always agree on our weekly English study plan.",
              score: 75,
              passed: true,
              feedbackEn: "Clear sentence.",
              feedbackAr: "جملة واضحة.",
              modelExample: "We agree on the final plan.",
            },
          ],
          missedChunks: [
            {
              chunk: "agree",
              ipa: "əˈɡriː",
              meaning: "To have the same opinion.",
              example: "We agree on the plan.",
              wordType: "Verb",
              category: "Weekly Exam Recovery",
            },
            {
              chunk: "noticed the danger",
              ipa: null,
              meaning: "Saw that something dangerous was happening.",
              example: "She noticed the danger outside.",
              wordType: "Phrase",
              category: "Weekly Exam Recovery",
            },
          ],
          examinerReport: {
            overallSummaryEn: "Solid weekly progress.",
            overallSummaryAr: "تقدم أسبوعي ممتاز.",
            strengthsEn: ["Listening"],
            strengthsAr: ["الاستماع"],
            weaknessesEn: ["Reading detail"],
            weaknessesAr: ["تفاصيل القراءة"],
            actionPlanEn: ["Review missed chunks"],
            actionPlanAr: ["راجع التعابير الفائتة"],
          },
        },
        xpAwarded: 40,
        shareToken: null,
        createdAt: new Date("2026-11-26T10:00:00.000Z"),
      });
      cardFindManyMock.mockResolvedValueOnce([{ chunk: "Agree" }]);

      const res = await GET(
        new NextRequest("http://localhost:3000/api/tests/attempts/att_weekly_done"),
        { params: Promise.resolve({ id: "att_weekly_done" }) }
      );
      const json = (await res.json()) as {
        testType: string;
        shareToken: string | null;
        weeklyResult: {
          overallScore: number;
          sectionScores: Record<string, number>;
          objectiveSummary: Record<string, unknown>;
          questionReviews: unknown[];
          writingEvaluations: unknown[];
          missedChunks: Array<{ chunk: string; alreadyInDeck: boolean }>;
          examinerReport: Record<string, unknown>;
          xpAwarded: number;
        };
      };

      expect(res.status).toBe(200);
      expect(json.testType).toBe("WEEKLY_AI_PROGRESS");
      expect(json.shareToken).toBeNull();
      expect(json.weeklyResult).toBeDefined();
      expect(json.weeklyResult.overallScore).toBe(78);
      expect(json.weeklyResult.sectionScores).toMatchObject({
        vocab: 80,
        listening: 100,
      });
      expect(json.weeklyResult.objectiveSummary).toMatchObject({
        correctCount: 6,
        totalCount: 8,
      });
      expect(json.weeklyResult.questionReviews).toHaveLength(2);
      expect(json.weeklyResult.writingEvaluations).toHaveLength(1);
      expect(json.weeklyResult.missedChunks).toHaveLength(2);
      expect(json.weeklyResult.missedChunks[0]).toMatchObject({
        chunk: "agree",
        alreadyInDeck: true,
      });
      expect(json.weeklyResult.missedChunks[1]).toMatchObject({
        chunk: "noticed the danger",
        alreadyInDeck: false,
      });
      expect(json.weeklyResult.examinerReport).toMatchObject({
        overallSummaryEn: "Solid weekly progress.",
      });
      expect(json.weeklyResult.xpAwarded).toBe(40);
    });
  });
});
