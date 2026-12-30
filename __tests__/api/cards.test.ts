/**
 * __tests__/api/cards.test.ts
 *
 * Integration tests for GET /api/cards and POST /api/cards.
 * Uses the real Neon test branch DB via testPrisma.
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

import { GET, POST } from "@/app/api/cards/route";
import { POST as check } from "@/app/api/cards/check/route";
import { POST as saveBulk } from "@/app/api/cards/bulk/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";

const TEST_USER_ID = randomUUID();

interface CardsResponse {
  cards: Array<{
    chunk: string;
    meaning: string;
    category: string | null;
  }>;
  hasMore: boolean;
  page?: number;
  limit?: number;
}

beforeAll(async () => {
  await createTestUser(TEST_USER_ID);
});

afterAll(async () => {
  await cleanupTestData(TEST_USER_ID);
});

// ─── Helper ───────────────────────────────────────────────────────────────────

function makeGetRequest(params: Record<string, string> = {}) {
  const url = new URL("http://localhost:3000/api/cards");
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  return new NextRequest(url.toString());
}

async function createCard(data: Partial<{
  chunk: string; meaning: string; category: string; wordType: string;
}> = {}) {
  const { createNewCardFields } = await import("@/lib/srs");
  return testPrisma.card.create({
    data: {
      userId: TEST_USER_ID,
      chunk: data.chunk ?? "hello",
      meaning: data.meaning ?? "a greeting",
      category: data.category ?? "General",
      wordType: data.wordType ?? "N/A",
      tense: "N/A",
      language: "en-US",
      ...createNewCardFields(),
    },
  });
}

// ─── E1: GET /api/cards ──────────────────────────────────────────────────────

describe("GET /api/cards", () => {
  it("uses the same normalized keys for bulk saves and checks without merging punctuation variants", async () => {
    mockSession(TEST_USER_ID);
    const postRequest = (path: string, body: unknown) => new NextRequest("http://localhost/api/cards/" + path, {
      method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" },
    });
    await createCard({ chunk: "Don’t   give up!" });
    await createCard({ chunk: "re-sign" });
    const saved = await saveBulk(postRequest("bulk", { cards: [
      { chunk: "don't give up", meaning: "Already saved" },
      { chunk: "resign", meaning: "Leave a job" },
    ] }));
    expect(await saved.json()).toEqual({ addedCount: 1, skippedCount: 1 });
    const result = await check(postRequest("check", { chunks: ["DON'T GIVE UP", "resign"] }));
    expect((await result.json()).saved).toEqual({
      "don't give up": expect.objectContaining({ chunk: "Don’t   give up!" }),
      resign: expect.objectContaining({ chunk: "resign" }),
    });
    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("E1-1 — returns empty array for new user with no cards", async () => {
    mockSession(TEST_USER_ID);
    const req = makeGetRequest();
    const res = await GET(req);
    const data = (await res.json()) as CardsResponse;

    expect(res.status).toBe(200);
    expect(data.cards).toEqual([]);
    expect(data.hasMore).toBe(false);
  });

  it("E1-2 — returns paginated cards correctly", async () => {
    mockSession(TEST_USER_ID);

    // Create 5 cards
    await Promise.all(
      Array.from({ length: 5 }, (_, i) => createCard({ chunk: `word${i}` }))
    );

    const req = makeGetRequest({ page: "1", limit: "2" });
    const res = await GET(req);
    const data = (await res.json()) as CardsResponse;

    expect(res.status).toBe(200);
    expect(data.cards).toHaveLength(2);
    expect(data.hasMore).toBe(true);
    expect(data.page).toBe(1);
    expect(data.limit).toBe(2);

    // Cleanup extra cards
    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("E1-3 — filters by category", async () => {
    mockSession(TEST_USER_ID);

    await createCard({ chunk: "science1", category: "Science" });
    await createCard({ chunk: "science2", category: "Science" });
    await createCard({ chunk: "art1", category: "Art" });

    const req = makeGetRequest({ category: "Science" });
    const res = await GET(req);
    const data = (await res.json()) as CardsResponse;

    expect(res.status).toBe(200);
    expect(data.cards.every((c) => c.category === "Science")).toBe(true);
    expect(data.hasMore).toBeDefined();

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("E1-4 — filters by search (chunk/meaning)", async () => {
    mockSession(TEST_USER_ID);

    await createCard({ chunk: "banana", meaning: "a yellow fruit" });
    await createCard({ chunk: "apple", meaning: "a red fruit" });
    await createCard({ chunk: "guitar", meaning: "a musical instrument" });

    const req = makeGetRequest({ search: "banana" });
    const res = await GET(req);
    const data = (await res.json()) as CardsResponse;

    expect(res.status).toBe(200);
    expect(data.cards.some((c) => c.chunk === "banana")).toBe(true);
    expect(data.cards.every((c) =>
      c.chunk.includes("banana") || c.meaning.includes("banana")
    )).toBe(true);

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("E1-5 — returns 401 when unauthenticated", async () => {
    mockUnauthenticated();
    const req = makeGetRequest();
    const res = await GET(req);
    expect(res.status).toBe(401);
  });
});

// ─── E1: POST /api/cards ─────────────────────────────────────────────────────

describe("POST /api/cards", () => {
  it("E1-6 — creates a card successfully and returns 201", async () => {
    mockSession(TEST_USER_ID);

    const req = new NextRequest("http://localhost:3000/api/cards", {
      method: "POST",
      body: JSON.stringify({
        chunk: "ephemeral",
        meaning: "lasting for a very short time",
        example: "Mayflies have an ephemeral existence.",
        category: "Advanced",
        wordType: "adjective",
      }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.card).toBeDefined();
    expect(data.card.chunk).toBe("ephemeral");
    expect(data.card.userId).toBe(TEST_USER_ID);

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("E1-7 — returns 400 when chunk is missing", async () => {
    mockSession(TEST_USER_ID);

    const req = new NextRequest("http://localhost:3000/api/cards", {
      method: "POST",
      body: JSON.stringify({ meaning: "a word with no chunk" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("E1-8 — new card has default SRS fields (fsrsState=0, reps=0)", async () => {
    mockSession(TEST_USER_ID);

    const req = new NextRequest("http://localhost:3000/api/cards", {
      method: "POST",
      body: JSON.stringify({ chunk: "pristine", meaning: "in its original condition" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.card.fsrsState).toBe(0);
    expect(data.card.reps).toBe(0);
    expect(data.card.stability).toBe(0);
    expect(data.card.lapses).toBe(0);

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("E1-9 — returns 401 when unauthenticated", async () => {
    mockUnauthenticated();

    const req = new NextRequest("http://localhost:3000/api/cards", {
      method: "POST",
      body: JSON.stringify({ chunk: "test", meaning: "test" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("E1-10 — returns 200 with alreadyExists=true without overwriting existing card", async () => {
    mockSession(TEST_USER_ID);

    // Create initial card
    await createCard({ chunk: "duplicate-test", meaning: "old meaning" });

    const req = new NextRequest("http://localhost:3000/api/cards", {
      method: "POST",
      body: JSON.stringify({ chunk: "Duplicate-Test", meaning: "new meaning" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.alreadyExists).toBe(true);
    expect(data.card).toBeDefined();
    expect(data.card.chunk).toBe("duplicate-test");
    expect(data.card.meaning).toBe("old meaning");

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("E1-11 — ensures stable and deterministic pagination ordering by chunk and id", async () => {
    mockSession(TEST_USER_ID);

    const chunks = ["zebra", "apple", "monkey", "banana", "cat", "dog"];
    // Expected alphabetical order: apple, banana, cat, dog, monkey, zebra

    // Create cards sequentially to ensure they are written
    for (const chunk of chunks) {
      await createCard({ chunk });
    }

    // Fetch page 1 (limit 3)
    const req1 = makeGetRequest({ page: "1", limit: "3" });
    const res1 = await GET(req1);
    const data1 = await res1.json();

    expect(res1.status).toBe(200);
    expect(data1.cards).toHaveLength(3);
    expect(data1.cards[0].chunk).toBe("apple");
    expect(data1.cards[1].chunk).toBe("banana");
    expect(data1.cards[2].chunk).toBe("cat");

    // Fetch page 2 (limit 3)
    const req2 = makeGetRequest({ page: "2", limit: "3" });
    const res2 = await GET(req2);
    const data2 = await res2.json();

    expect(res2.status).toBe(200);
    expect(data2.cards).toHaveLength(3);
    expect(data2.cards[0].chunk).toBe("dog");
    expect(data2.cards[1].chunk).toBe("monkey");
    expect(data2.cards[2].chunk).toBe("zebra");

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });
});
