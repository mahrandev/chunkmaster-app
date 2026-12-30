import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";

const authMock = vi.fn();
const awardXpMock = vi.fn();
const lessonFindManyMock = vi.fn();
const readingFindManyMock = vi.fn();
const journeyFindManyMock = vi.fn();
const testAttemptFindManyMock = vi.fn();
const cardGroupByMock = vi.fn();
const userFindUniqueMock = vi.fn();
const txFindUniqueMock = vi.fn();
const txUpsertMock = vi.fn();
const transactionMock = vi.fn(
  async (
    cb: (tx: {
      userLessonCompletion: {
        findUnique: (...args: unknown[]) => unknown;
        upsert: (...args: unknown[]) => unknown;
      };
    }) => Promise<unknown>
  ) =>
    cb({
      userLessonCompletion: {
        findUnique: (...args: unknown[]) => txFindUniqueMock(...args),
        upsert: (...args: unknown[]) => txUpsertMock(...args),
      },
    })
);

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/xp", () => ({
  awardXP: (...args: unknown[]) => awardXpMock(...args),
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
    journeyProgress: {
      findMany: (...args: unknown[]) => journeyFindManyMock(...args),
    },
    testAttempt: {
      findMany: (...args: unknown[]) => testAttemptFindManyMock(...args),
    },
    card: {
      groupBy: (...args: unknown[]) => cardGroupByMock(...args),
    },
    $transaction: (
      cb: (tx: {
        userLessonCompletion: {
          findUnique: (...args: unknown[]) => unknown;
          upsert: (...args: unknown[]) => unknown;
        };
      }) => Promise<unknown>
    ) => transactionMock(cb),
  },
}));

import { GET, POST } from "@/app/api/completions/route";

const firstClip = SHADOWING_CLIPS[0];
const a1ReadingItem = READING_LIBRARY_METADATA.find(
  (x) => x.difficulty === "A1" && !isHiddenReadingItemId(x.id)
)!;

describe("GET /api/completions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    journeyFindManyMock.mockResolvedValue([]);
    testAttemptFindManyMock.mockResolvedValue([]);
    cardGroupByMock.mockResolvedValue([]);
    userFindUniqueMock.mockResolvedValue({ cefrLevel: "B2" });
  });

  it("returns 401 when unauthenticated", async () => {
    authMock.mockResolvedValueOnce(null);

    const res = await GET();

    expect(res.status).toBe(401);
    expect(lessonFindManyMock).not.toHaveBeenCalled();
    expect(readingFindManyMock).not.toHaveBeenCalled();
  });

  it("returns 200 with merged completions and byLevel including reset-after-100% reading", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    lessonFindManyMock.mockResolvedValueOnce([
      {
        id: "c1",
        userId: "u1",
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b1:u1",
        level: "A1",
        score: 90,
        completedAt: new Date("2026-11-20T10:00:00.000Z"),
      },
    ]);
    readingFindManyMock.mockResolvedValueOnce([
      {
        id: "rp1",
        userId: "u1",
        itemId: a1ReadingItem.id,
        itemType: a1ReadingItem.type,
        chapterIndex: 0,
        paragraphIndex: 0,
        progressPercentage: 0,
        maxProgressPercentage: 100,
        updatedAt: new Date("2026-11-21T10:00:00.000Z"),
      },
    ]);

    const res = await GET();
    const json = (await res.json()) as {
      completions: Array<{ contentType: string; contentId: string; level: string; score: number | null }>;
      byLevel: Record<string, { courses: { vocab: { completedCount: number }; reading: { completedCount: number } } }>;
    };

    expect(res.status).toBe(200);
    expect(json.completions).toHaveLength(2);
    expect(json.completions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          contentType: "VOCAB_UNIT",
          contentId: "vocab:b1:u1",
          level: "A1",
          score: 90,
        }),
        expect.objectContaining({
          contentType: "READING",
          contentId: a1ReadingItem.id,
          level: "A1",
          score: 100,
        }),
      ])
    );
    expect(json.byLevel.A1.courses.vocab.completedCount).toBe(1);
    expect(json.byLevel.A1.courses.reading.completedCount).toBe(1);
  });

  it("credits legacy JourneyProgress 4000_Book_1 (600 words) to 30/30 (100%) in byLevel.A1.courses.vocab", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    lessonFindManyMock.mockResolvedValueOnce([]);
    readingFindManyMock.mockResolvedValueOnce([]);
    journeyFindManyMock.mockResolvedValueOnce([
      {
        level: "4000_Book_1",
        progress: 600,
        updatedAt: new Date("2026-11-15T10:00:00.000Z"),
      },
    ]);

    const res = await GET();
    const json = (await res.json()) as {
      byLevel: {
        A1: {
          courses: {
            vocab: { completedCount: number; totalCount: number; percent: number | null };
          };
        };
      };
    };

    expect(res.status).toBe(200);
    expect(json.byLevel.A1.courses.vocab).toMatchObject({
      completedCount: 30,
      totalCount: 30,
      percent: 100,
    });
  });
});

describe("POST /api/completions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    awardXpMock.mockResolvedValue({ awarded: true, amount: 10 });
    journeyFindManyMock.mockResolvedValue([]);
    testAttemptFindManyMock.mockResolvedValue([]);
    cardGroupByMock.mockResolvedValue([]);
    lessonFindManyMock.mockResolvedValue([]);
    readingFindManyMock.mockResolvedValue([]);
    userFindUniqueMock.mockResolvedValue({ cefrLevel: "B2" });
  });

  it("returns 401 when unauthenticated", async () => {
    authMock.mockResolvedValueOnce(null);

    const res = await POST(
      new NextRequest("http://localhost:3000/api/completions", {
        method: "POST",
        body: JSON.stringify({
          contentType: "VOCAB_UNIT",
          contentId: "vocab:b1:u1",
          score: 80,
        }),
      })
    );

    expect(res.status).toBe(401);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("returns 400 on malformed JSON", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/completions", {
        method: "POST",
        body: "{malformed",
      })
    );

    expect(res.status).toBe(400);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it.each(["INVALID", "QUIZ"])(
    "returns 400 for invalid contentType %s",
    async (contentType) => {
      authMock.mockResolvedValueOnce({ user: { id: "u1" } });

      const res = await POST(
        new NextRequest("http://localhost:3000/api/completions", {
          method: "POST",
          body: JSON.stringify({
            contentType,
            contentId: a1ReadingItem.id,
            score: 100,
          }),
        })
      );

      expect(res.status).toBe(400);
      expect(transactionMock).not.toHaveBeenCalled();
    }
  );

  it.each([
    { contentType: "READING", contentId: a1ReadingItem.id, score: 70 },
    { contentType: "READING_CHAPTER", contentId: "alice_wonderland:ch:0", score: 79 },
  ])(
    "returns 400 when $contentType quiz score is below 80",
    async (payload) => {
      authMock.mockResolvedValueOnce({ user: { id: "u1" } });

      const res = await POST(
        new NextRequest("http://localhost:3000/api/completions", {
          method: "POST",
          body: JSON.stringify(payload),
        })
      );

      expect(res.status).toBe(400);
      expect(transactionMock).not.toHaveBeenCalled();
    }
  );

  it("returns 200 and awards 10 XP for passing READING_CHAPTER completion", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    txFindUniqueMock.mockResolvedValueOnce(null);
    txUpsertMock.mockResolvedValueOnce({
      id: "c_read_ch0",
      userId: "u1",
      contentType: "READING_CHAPTER",
      contentId: "alice_wonderland:ch:0",
      level: "B1",
      score: 100,
      completedAt: new Date("2026-12-13T10:00:00.000Z"),
    });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/completions", {
        method: "POST",
        body: JSON.stringify({
          contentType: "READING_CHAPTER",
          contentId: "alice_wonderland:ch:0",
          score: 100,
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(awardXpMock).toHaveBeenCalledWith(
      "u1",
      10,
      expect.any(String),
      expect.anything(),
      expect.objectContaining({
        dedupeKey: "lesson_complete:READING_CHAPTER:alice_wonderland:ch:0",
      })
    );
  });

  it.each([
    { contentType: "VOCAB_UNIT", contentId: "vocab:b9:u1", score: 100 },
    { contentType: "SHADOWING", contentId: "nonexistent-clip" },
  ])(
    "returns 400 for unknown contentId $contentId",
    async (payload) => {
      authMock.mockResolvedValueOnce({ user: { id: "u1" } });

      const res = await POST(
        new NextRequest("http://localhost:3000/api/completions", {
          method: "POST",
          body: JSON.stringify(payload),
        })
      );

      expect(res.status).toBe(400);
      expect(transactionMock).not.toHaveBeenCalled();
    }
  );

  it.each([
    { contentType: "VOCAB_UNIT", contentId: "vocab:b1:u1" },
    { contentType: "VOCAB_UNIT", contentId: "vocab:b1:u1", score: 79 },
  ])(
    "returns 400 when VOCAB_UNIT score is missing or below 80",
    async (payload) => {
      authMock.mockResolvedValueOnce({ user: { id: "u1" } });

      const res = await POST(
        new NextRequest("http://localhost:3000/api/completions", {
          method: "POST",
          body: JSON.stringify(payload),
        })
      );

      expect(res.status).toBe(400);
      expect(transactionMock).not.toHaveBeenCalled();
    }
  );

  it("returns 200 when SHADOWING has valid clip id and omitted score", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    txFindUniqueMock.mockResolvedValueOnce(null);
    txUpsertMock.mockResolvedValueOnce({
      id: "c_shad",
      userId: "u1",
      contentType: "SHADOWING",
      contentId: firstClip.id,
      level: firstClip.difficulty,
      score: null,
      completedAt: new Date("2026-11-26T10:00:00.000Z"),
    });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/completions", {
        method: "POST",
        body: JSON.stringify({
          contentType: "SHADOWING",
          contentId: firstClip.id,
        }),
      })
    );
    const json = (await res.json()) as {
      completion: { contentType: string; contentId: string; score: number | null };
      alreadyCompleted: boolean;
    };

    expect(res.status).toBe(200);
    expect(json.alreadyCompleted).toBe(false);
    expect(json.completion).toMatchObject({
      contentType: "SHADOWING",
      contentId: firstClip.id,
      score: null,
    });
    expect(txUpsertMock).toHaveBeenCalledTimes(1);
  });

  it("awards 10 XP with dedupeKey on first completion (!existing inside $transaction)", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    txFindUniqueMock.mockResolvedValueOnce(null);
    txUpsertMock.mockResolvedValueOnce({
      id: "c1",
      userId: "u1",
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u1",
      level: "A1",
      score: 80,
      completedAt: new Date("2026-11-26T10:00:00.000Z"),
    });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/completions", {
        method: "POST",
        body: JSON.stringify({
          contentType: "VOCAB_UNIT",
          contentId: "vocab:b1:u1",
          score: 80,
        }),
      })
    );
    const json = (await res.json()) as {
      completion: { contentType: string; contentId: string; level: string; score: number | null };
      alreadyCompleted: boolean;
      xpAwarded: number;
    };

    expect(res.status).toBe(200);
    expect(txUpsertMock).toHaveBeenCalledTimes(1);
    expect(awardXpMock).toHaveBeenCalledWith(
      "u1",
      10,
      expect.any(String),
      expect.anything(),
      expect.objectContaining({
        dedupeKey: "lesson_complete:VOCAB_UNIT:vocab:b1:u1",
      })
    );
    expect(json).toMatchObject({
      completion: {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b1:u1",
        level: "A1",
        score: 80,
      },
      alreadyCompleted: false,
      xpAwarded: 10,
    });
  });

  it("90-day XpEvent immunity: preserves higher score: 100 and skips awardXP when record already exists", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    txFindUniqueMock.mockResolvedValueOnce({
      id: "c1",
      userId: "u1",
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u1",
      level: "A1",
      score: 100,
      completedAt: new Date("2026-08-01T10:00:00.000Z"),
    });
    txUpsertMock.mockResolvedValueOnce({
      id: "c1",
      userId: "u1",
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u1",
      level: "A1",
      score: 100,
      completedAt: new Date("2026-08-01T10:00:00.000Z"),
    });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/completions", {
        method: "POST",
        body: JSON.stringify({
          contentType: "VOCAB_UNIT",
          contentId: "vocab:b1:u1",
          score: 80,
        }),
      })
    );
    const json = (await res.json()) as {
      completion: { contentType: string; contentId: string; level: string; score: number | null };
      alreadyCompleted: boolean;
      xpAwarded: number;
    };

    expect(res.status).toBe(200);
    expect(txUpsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({
          score: 100,
        }),
      })
    );
    expect(awardXpMock).not.toHaveBeenCalled();
    expect(json).toMatchObject({
      completion: {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b1:u1",
        level: "A1",
        score: 100,
      },
      alreadyCompleted: true,
      xpAwarded: 0,
    });
  });

  it.each([
    { contentType: "LISTENING", contentId: "nonexistent-listening-track", score: 100 },
    { contentType: "LISTENING", contentId: "a1-listening-01" },
    { contentType: "LISTENING", contentId: "a1-listening-01", score: 79 },
  ])(
    "returns 400 for invalid LISTENING payload ($contentId, score: $score)",
    async (payload) => {
      authMock.mockResolvedValueOnce({ user: { id: "u1" } });

      const res = await POST(
        new NextRequest("http://localhost:3000/api/completions", {
          method: "POST",
          body: JSON.stringify(payload),
        })
      );

      expect(res.status).toBe(400);
      expect(transactionMock).not.toHaveBeenCalled();
    }
  );

  it("returns 200 for valid LISTENING track with score >= 80 and awards +10 XP once", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    txFindUniqueMock.mockResolvedValueOnce(null);
    txUpsertMock.mockResolvedValueOnce({
      id: "c_listen_1",
      userId: "u1",
      contentType: "LISTENING",
      contentId: "a1-listening-01",
      level: "A1",
      score: 80,
      completedAt: new Date("2026-11-26T10:00:00.000Z"),
    });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/completions", {
        method: "POST",
        body: JSON.stringify({
          contentType: "LISTENING",
          contentId: "a1-listening-01",
          score: 80,
        }),
      })
    );
    const json = (await res.json()) as {
      completion: { contentType: string; contentId: string; level: string; score: number | null };
      alreadyCompleted: boolean;
      xpAwarded: number;
    };

    expect(res.status).toBe(200);
    expect(awardXpMock).toHaveBeenCalledWith(
      "u1",
      10,
      expect.any(String),
      expect.anything(),
      expect.objectContaining({
        dedupeKey: "lesson_complete:LISTENING:a1-listening-01",
      })
    );
      expect(json).toMatchObject({
      completion: {
        contentType: "LISTENING",
        contentId: "a1-listening-01",
        level: "A1",
        score: 80,
      },
      alreadyCompleted: false,
      xpAwarded: 10,
    });
  });

  it("returns 403 when an A2 user attempts to record completion for a locked B1 lesson", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    userFindUniqueMock.mockResolvedValueOnce({ cefrLevel: "A2" });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/completions", {
        method: "POST",
        body: JSON.stringify({
          contentType: "VOCAB_UNIT",
          contentId: "vocab:b3:u1",
          score: 100,
        }),
      })
    );
    const json = (await res.json()) as { error: string; maxUnlockedLevel: string };

    expect(res.status).toBe(403);
    expect(json).toEqual({ error: "Level locked", maxUnlockedLevel: "A2" });
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("returns 200 and awards 10 XP for passing CAREER_UNIT even when user is A1 (no level lock)", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    userFindUniqueMock.mockResolvedValueOnce({ cefrLevel: "A1" });
    txFindUniqueMock.mockResolvedValueOnce(null);
    txUpsertMock.mockResolvedValueOnce({
      id: "c_career_1",
      userId: "u1",
      contentType: "CAREER_UNIT",
      contentId: "career:business-english:u1",
      level: "CAREER",
      score: 100,
      completedAt: new Date("2026-12-27T12:00:00.000Z"),
    });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/completions", {
        method: "POST",
        body: JSON.stringify({
          contentType: "CAREER_UNIT",
          contentId: "career:business-english:u1",
          score: 100,
        }),
      })
    );
    const json = (await res.json()) as {
      completion: { contentType: string; contentId: string; level: string; score: number | null };
      xpAwarded: number;
    };

    expect(res.status).toBe(200);
    expect(userFindUniqueMock).not.toHaveBeenCalled();
    expect(awardXpMock).toHaveBeenCalledWith(
      "u1",
      10,
      expect.any(String),
      expect.anything(),
      expect.objectContaining({
        dedupeKey: "lesson_complete:CAREER_UNIT:career:business-english:u1",
      })
    );
    expect(json.completion).toMatchObject({
      contentType: "CAREER_UNIT",
      contentId: "career:business-english:u1",
      level: "CAREER",
      score: 100,
    });
    expect(json.xpAwarded).toBe(10);
  });

  it.each([
    { contentType: "CAREER_UNIT", contentId: "career:unknown-track:u1", score: 100 },
    { contentType: "CAREER_UNIT", contentId: "career:business-english:u9", score: 100 },
    { contentType: "CAREER_UNIT", contentId: "career:business-english:u1", score: 79 },
    { contentType: "CAREER_UNIT", contentId: "career:business-english:u1" },
  ])(
    "returns 400 for invalid CAREER_UNIT payload ($contentId, score: $score)",
    async (payload) => {
      authMock.mockResolvedValueOnce({ user: { id: "u1" } });

      const res = await POST(
        new NextRequest("http://localhost:3000/api/completions", {
          method: "POST",
          body: JSON.stringify(payload),
        })
      );

      expect(res.status).toBe(400);
      expect(transactionMock).not.toHaveBeenCalled();
    }
  );

  it("allows staff user with A1 DB level to complete a B2 lesson without 403", async () => {
    vi.stubEnv("STAFF_EMAILS", "staff@chunkmaster.test");
    authMock.mockResolvedValueOnce({
      user: { id: "staff-1", email: "staff@chunkmaster.test" },
    });
    userFindUniqueMock.mockResolvedValueOnce({ cefrLevel: "A1" });
    lessonFindManyMock.mockResolvedValueOnce([]);
    readingFindManyMock.mockResolvedValueOnce([]);
    txFindUniqueMock.mockResolvedValueOnce(null);
    txUpsertMock.mockResolvedValueOnce({
      id: "c_b2_staff",
      userId: "staff-1",
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b6:u1",
      level: "B2",
      score: 100,
      completedAt: new Date("2026-12-29T12:00:00.000Z"),
    });
    awardXpMock.mockResolvedValueOnce({ awarded: true, amount: 10 });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/completions", {
        method: "POST",
        body: JSON.stringify({
          contentType: "VOCAB_UNIT",
          contentId: "vocab:b6:u1",
          score: 100,
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(transactionMock).toHaveBeenCalledTimes(1);
  });
});
