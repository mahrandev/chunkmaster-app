/**
 * __tests__/api/cards-id.test.ts
 *
 * Integration tests for GET/PUT/DELETE /api/cards/[id]
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

import { GET, PUT, DELETE } from "@/app/api/cards/[id]/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession } from "../helpers/test-auth";
import { createNewCardFields } from "@/lib/srs";

const TEST_USER_ID = randomUUID();
const OTHER_USER_ID = randomUUID();

beforeAll(async () => {
  await createTestUser(TEST_USER_ID);
  await createTestUser(OTHER_USER_ID);
});

afterAll(async () => {
  await cleanupTestData(TEST_USER_ID);
  await cleanupTestData(OTHER_USER_ID);
});

// ─── Helper ───────────────────────────────────────────────────────────────────

async function seedCard(userId = TEST_USER_ID, chunk = "serendipity") {
  return testPrisma.card.create({
    data: {
      userId,
      chunk,
      meaning: "finding something good without looking for it",
      tense: "N/A",
      wordType: "N/A",
      language: "en-US",
      ...createNewCardFields(),
    },
  });
}

function makeParams(id: string) {
  return { params: Promise.resolve({ id }) };
}

// ─── E2: GET /api/cards/[id] ─────────────────────────────────────────────────

describe("GET /api/cards/[id]", () => {
  it("E2-1 — returns own card with 200", async () => {
    mockSession(TEST_USER_ID);
    const card = await seedCard();

    const req = new NextRequest(`http://localhost:3000/api/cards/${card.id}`);
    const res = await GET(req, makeParams(card.id));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.card.id).toBe(card.id);
    expect(data.card.chunk).toBe("serendipity");

    await testPrisma.card.delete({ where: { id: card.id } });
  });

  it("E2-2 — returns 404 for non-existent card ID", async () => {
    mockSession(TEST_USER_ID);
    const fakeId = randomUUID();

    const req = new NextRequest(`http://localhost:3000/api/cards/${fakeId}`);
    const res = await GET(req, makeParams(fakeId));

    expect(res.status).toBe(404);
  });

  it("E2-3 — returns 403 when accessing another user's card", async () => {
    mockSession(TEST_USER_ID);
    const otherCard = await seedCard(OTHER_USER_ID, "ubiquitous");

    const req = new NextRequest(`http://localhost:3000/api/cards/${otherCard.id}`);
    const res = await GET(req, makeParams(otherCard.id));

    expect(res.status).toBe(403);

    await testPrisma.card.delete({ where: { id: otherCard.id } });
  });
});

// ─── E2: PUT /api/cards/[id] ─────────────────────────────────────────────────

describe("PUT /api/cards/[id]", () => {
  it("E2-4 — updates a card and returns 200", async () => {
    mockSession(TEST_USER_ID);
    const card = await seedCard();

    const req = new NextRequest(`http://localhost:3000/api/cards/${card.id}`, {
      method: "PUT",
      body: JSON.stringify({ meaning: "updated meaning here" }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await PUT(req, makeParams(card.id));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.card.meaning).toBe("updated meaning here");

    await testPrisma.card.delete({ where: { id: card.id } });
  });

  it("E2-5 — returns 400 for invalid data (empty chunk)", async () => {
    mockSession(TEST_USER_ID);
    const card = await seedCard();

    const req = new NextRequest(`http://localhost:3000/api/cards/${card.id}`, {
      method: "PUT",
      body: JSON.stringify({ chunk: "" }), // empty string fails min(1)
      headers: { "Content-Type": "application/json" },
    });
    const res = await PUT(req, makeParams(card.id));

    expect(res.status).toBe(400);

    await testPrisma.card.delete({ where: { id: card.id } });
  });
});

// ─── E2: DELETE /api/cards/[id] ──────────────────────────────────────────────

describe("DELETE /api/cards/[id]", () => {
  it("E2-6 — deletes own card and returns success", async () => {
    mockSession(TEST_USER_ID);
    const card = await seedCard();

    const req = new NextRequest(`http://localhost:3000/api/cards/${card.id}`, {
      method: "DELETE",
    });
    const res = await DELETE(req, makeParams(card.id));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);

    // Verify actually deleted
    const deleted = await testPrisma.card.findUnique({ where: { id: card.id } });
    expect(deleted).toBeNull();
  });

  it("E2-7 — returns 403 when deleting another user's card", async () => {
    mockSession(TEST_USER_ID);
    const otherCard = await seedCard(OTHER_USER_ID, "ubiquitous");

    const req = new NextRequest(`http://localhost:3000/api/cards/${otherCard.id}`, {
      method: "DELETE",
    });
    const res = await DELETE(req, makeParams(otherCard.id));

    expect(res.status).toBe(403);

    // Card should still exist
    const stillExists = await testPrisma.card.findUnique({ where: { id: otherCard.id } });
    expect(stillExists).not.toBeNull();

    await testPrisma.card.delete({ where: { id: otherCard.id } });
  });
});
