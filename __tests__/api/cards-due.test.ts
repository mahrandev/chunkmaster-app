/**
 * __tests__/api/cards-due.test.ts
 *
 * Integration tests for GET /api/cards/due
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

import { GET } from "@/app/api/cards/due/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";
import { createNewCardFields } from "@/lib/srs";

const TEST_USER_ID = randomUUID();

interface CardsDueResponse {
  cards: Array<{
    chunk: string;
    category: string;
  }>;
}

beforeAll(async () => {
  await createTestUser(TEST_USER_ID);
});

afterAll(async () => {
  await cleanupTestData(TEST_USER_ID);
});

async function seedCard(opts: { chunk: string; due: Date; category?: string }) {
  return testPrisma.card.create({
    data: {
      userId: TEST_USER_ID,
      chunk: opts.chunk,
      meaning: "test meaning",
      tense: "N/A",
      wordType: "N/A",
      language: "en-US",
      category: opts.category ?? "General",
      ...createNewCardFields(),
      due: opts.due,
    },
  });
}

function makeRequest(params: Record<string, string> = {}) {
  const url = new URL("http://localhost:3000/api/cards/due");
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  return new NextRequest(url.toString());
}

// ─── E4: GET /api/cards/due ──────────────────────────────────────────────────

describe("GET /api/cards/due", () => {
  it("E4-1 — returns only cards with due <= now", async () => {
    const pastDue = new Date(Date.now() - 60000); // 1 min ago
    const futureDue = new Date(Date.now() + 86400000); // tomorrow

    await seedCard({ chunk: "overdue", due: pastDue });
    await seedCard({ chunk: "notdue", due: futureDue });

    mockSession(TEST_USER_ID);
    const req = makeRequest({ mode: "due" });
    const res = await GET(req);
    const data = (await res.json()) as CardsDueResponse;

    expect(res.status).toBe(200);
    const chunks = data.cards.map((c) => c.chunk);
    expect(chunks).toContain("overdue");
    expect(chunks).not.toContain("notdue");

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("E4-2 — mode=all returns all cards regardless of due date", async () => {
    const pastDue = new Date(Date.now() - 60000);
    const futureDue = new Date(Date.now() + 86400000);

    await seedCard({ chunk: "past", due: pastDue });
    await seedCard({ chunk: "future", due: futureDue });

    mockSession(TEST_USER_ID);
    const req = makeRequest({ mode: "all" });
    const res = await GET(req);
    const data = (await res.json()) as CardsDueResponse;

    expect(res.status).toBe(200);
    const chunks = data.cards.map((c) => c.chunk);
    expect(chunks).toContain("past");
    expect(chunks).toContain("future");

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("E4-3 — respects category filter", async () => {
    const pastDue = new Date(Date.now() - 60000);

    await seedCard({ chunk: "sciword", due: pastDue, category: "Science" });
    await seedCard({ chunk: "artword", due: pastDue, category: "Art" });

    mockSession(TEST_USER_ID);
    const req = makeRequest({ mode: "due", category: "Science" });
    const res = await GET(req);
    const data = (await res.json()) as CardsDueResponse;

    expect(res.status).toBe(200);
    expect(data.cards.every((c) => c.category === "Science")).toBe(true);

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("E4-4 — returns 401 when unauthenticated", async () => {
    mockUnauthenticated();
    const req = makeRequest();
    const res = await GET(req);
    expect(res.status).toBe(401);
  });
});
