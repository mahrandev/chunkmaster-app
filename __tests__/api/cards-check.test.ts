import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMock = vi.fn();
const cardLookupMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    $queryRaw: (...args: unknown[]) => cardLookupMock(...args),
  },
}));

import { POST } from "@/app/api/cards/check/route";

describe("POST /api/cards/check", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated", async () => {
    authMock.mockResolvedValueOnce(null);

    const res = await POST(
      new NextRequest("http://localhost:3000/api/cards/check", {
        method: "POST",
        body: JSON.stringify({ chunks: ["agree"] }),
      })
    );

    expect(res.status).toBe(401);
    expect(cardLookupMock).not.toHaveBeenCalled();
  });

  it("returns 400 for invalid payloads (malformed JSON, empty array, >30 chunks)", async () => {
    authMock.mockResolvedValue({ user: { id: "u1" } });

    const badJson = await POST(
      new NextRequest("http://localhost:3000/api/cards/check", {
        method: "POST",
        body: "{bad",
      })
    );
    expect(badJson.status).toBe(400);

    const emptyArr = await POST(
      new NextRequest("http://localhost:3000/api/cards/check", {
        method: "POST",
        body: JSON.stringify({ chunks: [] }),
      })
    );
    expect(emptyArr.status).toBe(400);

    const tooMany = await POST(
      new NextRequest("http://localhost:3000/api/cards/check", {
        method: "POST",
        body: JSON.stringify({
          chunks: Array.from({ length: 31 }, (_, i) => `word_${i}`),
        }),
      })
    );
    expect(tooMany.status).toBe(400);
    expect(cardLookupMock).not.toHaveBeenCalled();
  });

  it("matches saved cards across case differences, spaces, and curly quotes", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    const dueIso = "2026-12-20T12:00:00.000Z";
    cardLookupMock.mockResolvedValueOnce([
      {
        id: "c1",
        chunk: "agree",
        due: new Date(dueIso),
        fsrsState: 2,
      },
      {
        id: "c2",
        chunk: "don't give up",
        due: new Date(dueIso),
        fsrsState: 1,
      },
      {
        id: "c3",
        chunk: "unrelated",
        due: new Date(dueIso),
        fsrsState: 0,
      },
    ]);

    const res = await POST(
      new NextRequest("http://localhost:3000/api/cards/check", {
        method: "POST",
        body: JSON.stringify({
          chunks: ["  Agree. ", "Don\u2019t   give up", "not-saved"],
        }),
      })
    );

    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      saved: Record<string, { id: string; chunk: string; due: string; fsrsState: number }>;
    };

    expect(Object.keys(json.saved).sort()).toEqual(["agree", "don't give up"]);
    expect(json.saved["agree"]).toEqual({
      id: "c1",
      chunk: "agree",
      due: dueIso,
      fsrsState: 2,
    });
    expect(json.saved["don't give up"]).toEqual({
      id: "c2",
      chunk: "don't give up",
      due: dueIso,
      fsrsState: 1,
    });
  });
});
