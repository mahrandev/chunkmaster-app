import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMock = vi.fn();
const cardLookupMock = vi.fn();
const cardCreateManyMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $queryRaw: (...args: unknown[]) => cardLookupMock(...args),
    card: {
      createMany: (...args: unknown[]) => cardCreateManyMock(...args),
    },
  },
}));

import { POST } from "@/app/api/cards/bulk/route";

function makeCardInput(index: number, overrides: Record<string, unknown> = {}) {
  return {
    chunk: `chunk_${index}`,
    meaning: `meaning_${index}`,
    example: `Example sentence for chunk_${index}.`,
    category: "Journey: 3600 Essential Words - Book 1",
    ...overrides,
  };
}

describe("POST /api/cards/bulk", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cardLookupMock.mockResolvedValue([]);
  });

  it("returns 401 when unauthenticated", async () => {
    authMock.mockResolvedValueOnce(null);

    const res = await POST(
      new NextRequest("http://localhost:3000/api/cards/bulk", {
        method: "POST",
        body: JSON.stringify({ cards: [makeCardInput(1)] }),
      })
    );

    expect(res.status).toBe(401);
    expect(cardCreateManyMock).not.toHaveBeenCalled();
  });

  it("returns 400 on malformed JSON", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/cards/bulk", {
        method: "POST",
        body: "{bad-json",
      })
    );

    expect(res.status).toBe(400);
    expect(cardCreateManyMock).not.toHaveBeenCalled();
  });

  it.each([
    {
      label: "empty array",
      body: { cards: [] },
    },
    {
      label: "more than 30 cards",
      body: { cards: Array.from({ length: 31 }, (_, i) => makeCardInput(i)) },
    },
    {
      label: "javascript: URL",
      body: { cards: [makeCardInput(1, { imageUrl: "javascript:alert(1)" })] },
    },
    {
      label: "empty chunk",
      body: { cards: [makeCardInput(1, { chunk: "   " })] },
    },
  ])("returns 400 when payload has $label", async ({ body }) => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/cards/bulk", {
        method: "POST",
        body: JSON.stringify(body),
      })
    );

    expect(res.status).toBe(400);
    expect(cardCreateManyMock).not.toHaveBeenCalled();
  });

  it("returns 201, normalizes categories, uses skipDuplicates: true, and returns addedCount/skippedCount", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    cardCreateManyMock.mockResolvedValueOnce({ count: 3 });

    const cards = [
      makeCardInput(1, { category: "legal" }),
      makeCardInput(2, { category: "Journey: 3600 Essential Words - Book 1" }),
      makeCardInput(3, { category: "Daily" }),
      makeCardInput(4, { category: "Journey: 3600 Essential Words - Book 1" }),
      makeCardInput(5, { category: "contracts" }),
    ];

    const res = await POST(
      new NextRequest("http://localhost:3000/api/cards/bulk", {
        method: "POST",
        body: JSON.stringify({ cards }),
      })
    );
    const json = (await res.json()) as { addedCount: number; skippedCount: number };

    expect(res.status).toBe(201);
    expect(json).toEqual({ addedCount: 3, skippedCount: 2 });

    expect(cardCreateManyMock).toHaveBeenCalledTimes(1);
    const callArg = cardCreateManyMock.mock.calls[0]?.[0] as {
      data: Array<{ userId: string; chunk: string; category: string }>;
      skipDuplicates: boolean;
    };
    expect(callArg.skipDuplicates).toBe(true);
    expect(callArg.data).toHaveLength(5);
    expect(callArg.data[0]?.userId).toBe("u1");
    expect(callArg.data[0]?.category).toBe("Legal English");
    expect(callArg.data[1]?.category).toBe("Journey: 3600 Essential Words - Book 1");
    expect(callArg.data[2]?.category).toBe("Daily Conversation");
    expect(callArg.data[4]?.category).toBe("Legal English");
  });

  it("deduplicates incoming cards against existing cards case-insensitively and within batch", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    cardLookupMock.mockResolvedValueOnce([{ chunk: "agree" }]);
    cardCreateManyMock.mockResolvedValueOnce({ count: 1 });

    const res = await POST(
      new NextRequest("http://localhost:3000/api/cards/bulk", {
        method: "POST",
        body: JSON.stringify({
          cards: [
            makeCardInput(1, { chunk: "Agree" }),
            makeCardInput(2, { chunk: "fresh" }),
            makeCardInput(3, { chunk: "FRESH" }),
          ],
        }),
      })
    );
    const json = (await res.json()) as { addedCount: number; skippedCount: number };

    expect(res.status).toBe(201);
    expect(json).toEqual({ addedCount: 1, skippedCount: 2 });
    expect(cardCreateManyMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: [expect.objectContaining({ chunk: "fresh" })],
      })
    );
  });
});
