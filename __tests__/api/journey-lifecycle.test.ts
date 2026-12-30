/**
 * __tests__/api/journey-lifecycle.test.ts
 *
 * Unit tests for PATCH and DELETE /api/journey route handlers (Prisma-mocked)
 * Verifies auth, validation, pause/resume/target updates, and atomic delete scope.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMock = vi.fn();
const findManyJourneyMock = vi.fn();
const findUniqueJourneyMock = vi.fn();
const upsertJourneyMock = vi.fn();
const updateJourneyMock = vi.fn();
const deleteManyJourneyMock = vi.fn();
const createManyCardMock = vi.fn();
const deleteManyCardMock = vi.fn();
const transactionMock = vi.fn(async (ops: Array<Promise<unknown>>) => Promise.all(ops));

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    journeyProgress: {
      findMany: (...args: unknown[]) => findManyJourneyMock(...args),
      findUnique: (...args: unknown[]) => findUniqueJourneyMock(...args),
      upsert: (...args: unknown[]) => upsertJourneyMock(...args),
      update: (...args: unknown[]) => updateJourneyMock(...args),
      deleteMany: (...args: unknown[]) => deleteManyJourneyMock(...args),
    },
    card: {
      createMany: (...args: unknown[]) => createManyCardMock(...args),
      deleteMany: (...args: unknown[]) => deleteManyCardMock(...args),
    },
    $transaction: (ops: Array<Promise<unknown>>) => transactionMock(ops),
  },
}));

import { GET, POST, PUT, PATCH, DELETE } from "@/app/api/journey/route";

describe("PATCH /api/journey", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    authMock.mockResolvedValueOnce(null);
    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PATCH",
        body: JSON.stringify({ level: "4000_Book_2", action: "pause" }),
      })
    );
    expect(res.status).toBe(401);
  });

  it("returns 400 on malformed JSON or update_target missing dailyTarget", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    const badJson = await PATCH(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PATCH",
        body: "{bad",
      })
    );
    expect(badJson.status).toBe(400);

    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    const missingTarget = await PATCH(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PATCH",
        body: JSON.stringify({ level: "4000_Book_2", action: "update_target" }),
      })
    );
    expect(missingTarget.status).toBe(400);
  });

  it("returns 404 when journey record does not exist", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    findUniqueJourneyMock.mockResolvedValueOnce(null);

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PATCH",
        body: JSON.stringify({ level: "4000_Book_2", action: "pause" }),
      })
    );
    expect(res.status).toBe(404);
  });

  it("pauses, resumes, and updates dailyTarget cleanly", async () => {
    authMock.mockResolvedValue({ user: { id: "u1" } });
    findUniqueJourneyMock.mockResolvedValue({
      id: "jp1",
      userId: "u1",
      level: "4000_Book_2",
      progress: 5,
      dailyTarget: 5,
      isActive: true,
    });

    updateJourneyMock.mockResolvedValueOnce({ level: "4000_Book_2", isActive: false, dailyTarget: 5 });
    const pauseRes = await PATCH(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PATCH",
        body: JSON.stringify({ level: "4000_Book_2", action: "pause" }),
      })
    );
    expect(pauseRes.status).toBe(200);
    expect(updateJourneyMock).toHaveBeenLastCalledWith({
      where: { userId_level: { userId: "u1", level: "4000_Book_2" } },
      data: { isActive: false },
    });

    updateJourneyMock.mockResolvedValueOnce({ level: "4000_Book_2", isActive: true, dailyTarget: 15 });
    const resumeRes = await PATCH(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PATCH",
        body: JSON.stringify({ level: "4000_Book_2", action: "resume", dailyTarget: 15 }),
      })
    );
    expect(resumeRes.status).toBe(200);
    expect(updateJourneyMock).toHaveBeenLastCalledWith({
      where: { userId_level: { userId: "u1", level: "4000_Book_2" } },
      data: { isActive: true, dailyTarget: 15 },
    });

    updateJourneyMock.mockResolvedValueOnce({ level: "4000_Book_2", isActive: false, dailyTarget: 20 });
    const targetRes = await PATCH(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PATCH",
        body: JSON.stringify({ level: "4000_Book_2", action: "update_target", dailyTarget: 20 }),
      })
    );
    expect(targetRes.status).toBe(200);
    expect(updateJourneyMock).toHaveBeenLastCalledWith({
      where: { userId_level: { userId: "u1", level: "4000_Book_2" } },
      data: { dailyTarget: 20 },
    });
  });
});

describe("DELETE /api/journey", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    authMock.mockResolvedValueOnce(null);
    const res = await DELETE(
      new NextRequest("http://localhost:3000/api/journey?level=4000_Book_2", {
        method: "DELETE",
      })
    );
    expect(res.status).toBe(401);
  });

  it("rejects unknown or manual category names with 400", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    const res = await DELETE(
      new NextRequest("http://localhost:3000/api/journey?level=Legal%20English", {
        method: "DELETE",
      })
    );
    expect(res.status).toBe(400);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("returns 404 when neither cards nor progress exist for valid level", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    deleteManyCardMock.mockResolvedValueOnce({ count: 0 });
    deleteManyJourneyMock.mockResolvedValueOnce({ count: 0 });

    const res = await DELETE(
      new NextRequest("http://localhost:3000/api/journey?level=4000_Book_2", {
        method: "DELETE",
      })
    );
    expect(res.status).toBe(404);
  });

  it("atomically deletes only Journey categories and JourneyProgress for target level", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    deleteManyCardMock.mockResolvedValueOnce({ count: 4 });
    deleteManyJourneyMock.mockResolvedValueOnce({ count: 1 });

    const res = await DELETE(
      new NextRequest("http://localhost:3000/api/journey?level=Legal_Book", {
        method: "DELETE",
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({
      success: true,
      level: "Legal_Book",
      deletedCardsCount: 4,
      removedProgress: true,
    });
    expect(deleteManyCardMock).toHaveBeenCalledWith({
      where: {
        userId: "u1",
        category: { in: ["Journey: Legal English"] },
      },
    });
    expect(deleteManyJourneyMock).toHaveBeenCalledWith({
      where: {
        userId: "u1",
        level: "Legal_Book",
      },
    });
  });
});

function makeFiveSampleWords() {
  return Array.from({ length: 5 }, (_, idx) => ({
    chunk: `word_${idx + 1}`,
    ipa: `/w${idx + 1}/`,
    meaning: `meaning ${idx + 1}`,
    example: `example sentence ${idx + 1}`,
    category: "Journey: 3600 Essential Words - Book 1",
    wordType: "noun",
  }));
}

describe("PUT /api/journey", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("increments journey progress by requested batch size even when card.createMany skips all duplicates (count: 0)", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    findUniqueJourneyMock.mockResolvedValueOnce({
      id: "jp1",
      userId: "u1",
      level: "4000_Book_1",
      progress: 20,
      dailyTarget: 5,
      isActive: true,
    });
    createManyCardMock.mockResolvedValueOnce({ count: 0 });
    updateJourneyMock.mockResolvedValueOnce({
      id: "jp1",
      userId: "u1",
      level: "4000_Book_1",
      progress: 25,
      dailyTarget: 5,
      isActive: true,
    });

    const res = await PUT(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PUT",
        body: JSON.stringify({
          level: "4000_Book_1",
          wordsToAdd: makeFiveSampleWords(),
        }),
      })
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.addedCount).toBe(0);
    expect(updateJourneyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_level: { userId: "u1", level: "4000_Book_1" } },
        data: expect.objectContaining({
          progress: { increment: 5 },
          dailyTarget: 5,
        }),
      })
    );
  });

  it("clamps journey progress increment to totalTrackWords (600 for 4000_Book_1) when near completion", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    findUniqueJourneyMock.mockResolvedValueOnce({
      id: "jp1",
      userId: "u1",
      level: "4000_Book_1",
      progress: 597,
      dailyTarget: 5,
      isActive: true,
    });
    createManyCardMock.mockResolvedValueOnce({ count: 3 });
    updateJourneyMock.mockResolvedValueOnce({
      id: "jp1",
      userId: "u1",
      level: "4000_Book_1",
      progress: 600,
      dailyTarget: 5,
      isActive: true,
    });

    const res = await PUT(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PUT",
        body: JSON.stringify({
          level: "4000_Book_1",
          wordsToAdd: makeFiveSampleWords(),
        }),
      })
    );

    expect(res.status).toBe(200);
    expect(updateJourneyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId_level: { userId: "u1", level: "4000_Book_1" } },
        data: expect.objectContaining({
          progress: { increment: 3 },
        }),
      })
    );
  });

  it("rejects removed C1 level across POST, PUT, PATCH, and DELETE with 400", async () => {
    authMock.mockResolvedValue({ user: { id: "u1" } });

    const postRes = await POST(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "POST",
        body: JSON.stringify({ level: "C1", dailyTarget: 10 }),
      })
    );
    expect(postRes.status).toBe(400);
    expect(upsertJourneyMock).not.toHaveBeenCalled();

    const putRes = await PUT(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PUT",
        body: JSON.stringify({ level: "C1", wordsToAdd: makeFiveSampleWords() }),
      })
    );
    expect(putRes.status).toBe(400);
    expect(createManyCardMock).not.toHaveBeenCalled();

    const patchRes = await PATCH(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PATCH",
        body: JSON.stringify({ level: "C1", action: "pause" }),
      })
    );
    expect(patchRes.status).toBe(400);
    expect(updateJourneyMock).not.toHaveBeenCalled();

    const delRes = await DELETE(
      new NextRequest("http://localhost:3000/api/journey?level=C1", {
        method: "DELETE",
      })
    );
    expect(delRes.status).toBe(400);
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("normalizes Journey: C1 card categories to Journey: B2 in PUT and merges C1 -> B2 in GET", async () => {
    authMock.mockResolvedValue({ user: { id: "u1" } });
    findUniqueJourneyMock.mockResolvedValueOnce({
      id: "jp_b2",
      userId: "u1",
      level: "B2",
      progress: 10,
      dailyTarget: 10,
      isActive: true,
    });
    createManyCardMock.mockResolvedValueOnce({ count: 1 });
    updateJourneyMock.mockResolvedValueOnce({
      id: "jp_b2",
      userId: "u1",
      level: "B2",
      progress: 11,
      dailyTarget: 10,
      isActive: true,
    });

    const putRes = await PUT(
      new NextRequest("http://localhost:3000/api/journey", {
        method: "PUT",
        body: JSON.stringify({
          level: "B2",
          wordsToAdd: [
            {
              chunk: "albeit",
              meaning: "although",
              category: "Journey: C1",
            },
          ],
        }),
      })
    );
    expect(putRes.status).toBe(200);
    expect(createManyCardMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [
          expect.objectContaining({
            chunk: "albeit",
            category: "Journey: B2",
          }),
        ],
      })
    );

    findManyJourneyMock.mockResolvedValueOnce([
      { level: "B2", progress: 200, dailyTarget: 10, lastUnlock: "2026-11-10", isActive: false },
      { level: "C1", progress: 50, dailyTarget: 20, lastUnlock: "2026-11-11", isActive: true },
    ]);
    const getRes = await GET(new NextRequest("http://localhost:3000/api/journey?level=C1"));
    const getJson = (await getRes.json()) as {
      progress: Array<{ level: string; progress: number; dailyTarget: number; isActive: boolean }>;
    };
    expect(getRes.status).toBe(200);
    expect(findManyJourneyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "u1", level: { in: ["B2", "C1"] } },
      })
    );
    expect(getJson.progress).toEqual([
      {
        level: "B2",
        progress: 200,
        dailyTarget: 20,
        lastUnlock: "2026-11-10",
        isActive: true,
      },
    ]);
  });
});
