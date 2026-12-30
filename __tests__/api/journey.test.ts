/**
 * __tests__/api/journey.test.ts
 *
 * Integration tests for GET/POST/PUT/PATCH/DELETE /api/journey
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

import { GET, POST, PUT, PATCH, DELETE } from "@/app/api/journey/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";
import { createNewCardFields } from "@/lib/srs";

const TEST_USER_ID = randomUUID();

interface JourneyResponse {
  progress: Array<{
    level: string;
    isActive: boolean;
    dailyTarget: number;
  }>;
}

beforeAll(async () => {
  await createTestUser(TEST_USER_ID);
});

afterAll(async () => {
  await cleanupTestData(TEST_USER_ID);
});

function makeGet(params: Record<string, string> = {}) {
  const url = new URL("http://localhost:3000/api/journey");
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  return new NextRequest(url.toString());
}

function makePost(body: object) {
  return new NextRequest("http://localhost:3000/api/journey", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function makePut(body: object) {
  return new NextRequest("http://localhost:3000/api/journey", {
    method: "PUT",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function makePatch(body: object) {
  return new NextRequest("http://localhost:3000/api/journey", {
    method: "PATCH",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

function makeDelete(levelQuery?: string) {
  const url = new URL("http://localhost:3000/api/journey");
  if (levelQuery !== undefined) {
    url.searchParams.set("level", levelQuery);
  }
  return new NextRequest(url.toString(), { method: "DELETE" });
}

// ─── E5 ──────────────────────────────────────────────────────────────────────

describe("GET /api/journey", () => {
  it("E5-1 — returns all journey records for user", async () => {
    mockSession(TEST_USER_ID);

    await testPrisma.journeyProgress.create({
      data: { userId: TEST_USER_ID, level: "A1", progress: 0, dailyTarget: 10, isActive: true },
    });

    const res = await GET(makeGet());
    const data = (await res.json()) as JourneyResponse;

    expect(res.status).toBe(200);
    expect(data.progress.some((j) => j.level === "A1")).toBe(true);
  });

  it("E5-2 — filters by level query param", async () => {
    mockSession(TEST_USER_ID);

    const res = await GET(makeGet({ level: "A1" }));
    const data = (await res.json()) as JourneyResponse;

    expect(res.status).toBe(200);
    expect(data.progress.every((j) => j.level === "A1")).toBe(true);
  });
});

describe("POST /api/journey", () => {
  it("E5-3 — creates/upserts journey level", async () => {
    mockSession(TEST_USER_ID);

    const res = await POST(makePost({ level: "B1", dailyTarget: 15 }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.journey.level).toBe("B1");
    expect(data.journey.dailyTarget).toBe(15);
    expect(data.journey.isActive).toBe(true);
  });

  it("E5-4 — returns 400 when level is missing", async () => {
    mockSession(TEST_USER_ID);
    const res = await POST(makePost({ dailyTarget: 10 }));
    expect(res.status).toBe(400);
  });

  it("E5-8 — keeps multiple books active concurrently", async () => {
    mockSession(TEST_USER_ID);

    const res1 = await POST(makePost({ level: "4000_Book_1", dailyTarget: 5 }));
    const res2 = await POST(makePost({ level: "4000_Book_2", dailyTarget: 8 }));
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);

    const [b1, b2] = await Promise.all([
      testPrisma.journeyProgress.findUnique({
        where: { userId_level: { userId: TEST_USER_ID, level: "4000_Book_1" } },
      }),
      testPrisma.journeyProgress.findUnique({
        where: { userId_level: { userId: TEST_USER_ID, level: "4000_Book_2" } },
      }),
    ]);

    expect(b1?.isActive).toBe(true);
    expect(b2?.isActive).toBe(true);
  });

  it("E5-8b — rejects removed C1 level across POST, PUT, PATCH, and DELETE with 400", async () => {
    mockSession(TEST_USER_ID);

    const postRes = await POST(makePost({ level: "C1", dailyTarget: 10 }));
    expect(postRes.status).toBe(400);

    const putRes = await PUT(makePut({ level: "C1" }));
    expect(putRes.status).toBe(400);

    const patchRes = await PATCH(makePatch({ level: "C1", action: "pause" }));
    expect(patchRes.status).toBe(400);

    const delRes = await DELETE(makeDelete("C1"));
    expect(delRes.status).toBe(400);
  });
});

describe("PUT /api/journey", () => {
  it("E5-5 — unlocks words batch and increments progress", async () => {
    mockSession(TEST_USER_ID);

    await testPrisma.journeyProgress.upsert({
      where: { userId_level: { userId: TEST_USER_ID, level: "A2" } },
      update: {},
      create: { userId: TEST_USER_ID, level: "A2", progress: 0, dailyTarget: 5, isActive: true },
    });

    const wordsToAdd = [
      { chunk: "achieve", meaning: "to succeed in doing something", category: "Journey: A2" },
      { chunk: "benefit", meaning: "an advantage or profit", category: "Journey: A2" },
    ];

    const res = await PUT(makePut({ level: "A2", wordsToAdd }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.addedCount).toBe(2);
    expect(data.journey.progress).toBeGreaterThanOrEqual(2);
  });

  it("E5-6 — returns 404 for non-enrolled valid journey level and 400 for unknown level", async () => {
    mockSession(TEST_USER_ID);
    const missingRes = await PUT(makePut({ level: "4000_Book_6" }));
    expect(missingRes.status).toBe(404);

    const invalidRes = await PUT(makePut({ level: "C9" }));
    expect(invalidRes.status).toBe(400);
  });

  it("E5-7 — returns 400 for invalid wordsToAdd format", async () => {
    mockSession(TEST_USER_ID);
    const res = await PUT(makePut({ level: "A1", wordsToAdd: "not-an-array" }));
    expect(res.status).toBe(400);
  });
});

describe("PATCH /api/journey", () => {
  it("E5-9 — pauses one book without deactivating other active books", async () => {
    mockSession(TEST_USER_ID);

    await POST(makePost({ level: "4000_Book_1", dailyTarget: 5 }));
    await POST(makePost({ level: "4000_Book_2", dailyTarget: 5 }));

    const res = await PATCH(makePatch({ level: "4000_Book_2", action: "pause" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.journey.level).toBe("4000_Book_2");
    expect(data.journey.isActive).toBe(false);

    const book1 = await testPrisma.journeyProgress.findUnique({
      where: { userId_level: { userId: TEST_USER_ID, level: "4000_Book_1" } },
    });
    expect(book1?.isActive).toBe(true);
  });

  it("E5-10 — resumes a paused book and optionally updates dailyTarget", async () => {
    mockSession(TEST_USER_ID);

    const res = await PATCH(
      makePatch({ level: "4000_Book_2", action: "resume", dailyTarget: 12 })
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.journey.isActive).toBe(true);
    expect(data.journey.dailyTarget).toBe(12);
  });

  it("E5-11 — updates dailyTarget without altering paused state", async () => {
    mockSession(TEST_USER_ID);

    await PATCH(makePatch({ level: "4000_Book_2", action: "pause" }));
    const res = await PATCH(
      makePatch({ level: "4000_Book_2", action: "update_target", dailyTarget: 15 })
    );
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.journey.isActive).toBe(false);
    expect(data.journey.dailyTarget).toBe(15);
  });

  it("E5-12 — validates update_target, missing track, and auth", async () => {
    mockSession(TEST_USER_ID);
    const missingTarget = await PATCH(
      makePatch({ level: "4000_Book_2", action: "update_target" })
    );
    expect(missingTarget.status).toBe(400);

    const notFound = await PATCH(makePatch({ level: "4000_Book_5", action: "pause" }));
    expect(notFound.status).toBe(404);

    mockUnauthenticated();
    const unauth = await PATCH(makePatch({ level: "4000_Book_2", action: "pause" }));
    expect(unauth.status).toBe(401);
  });
});

describe("DELETE /api/journey", () => {
  it("E5-13 — removes target book progress and cards without touching other books or manual cards", async () => {
    mockSession(TEST_USER_ID);

    await POST(makePost({ level: "4000_Book_1", dailyTarget: 5 }));
    await POST(makePost({ level: "4000_Book_2", dailyTarget: 5 }));
    await POST(makePost({ level: "Legal_Book", dailyTarget: 5 }));

    await testPrisma.card.createMany({
      data: [
        {
          userId: TEST_USER_ID,
          chunk: "journey-b1-word",
          meaning: "meaning 1",
          category: "Journey: 3600 Essential Words - Book 1",
          ...createNewCardFields(),
        },
        {
          userId: TEST_USER_ID,
          chunk: "journey-b2-word-1",
          meaning: "meaning 2",
          category: "Journey: 3600 Essential Words - Book 2",
          ...createNewCardFields(),
        },
        {
          userId: TEST_USER_ID,
          chunk: "journey-b2-word-2",
          meaning: "meaning 3",
          category: "Journey: 3600 Essential Words - Book 2",
          ...createNewCardFields(),
        },
        {
          userId: TEST_USER_ID,
          chunk: "journey-legal-word",
          meaning: "legal journey meaning",
          category: "Journey: Legal English",
          ...createNewCardFields(),
        },
        {
          userId: TEST_USER_ID,
          chunk: "manual-legal-word",
          meaning: "manual legal meaning",
          category: "Legal English",
          ...createNewCardFields(),
        },
      ],
      skipDuplicates: true,
    });

    // Delete Book 2
    const delBook2 = await DELETE(makeDelete("4000_Book_2"));
    const delBook2Json = await delBook2.json();
    expect(delBook2.status).toBe(200);
    expect(delBook2Json.success).toBe(true);
    expect(delBook2Json.deletedCardsCount).toBe(2);

    // Book 2 progress & cards gone; Book 1 & manual Legal card intact
    const b2Prog = await testPrisma.journeyProgress.findUnique({
      where: { userId_level: { userId: TEST_USER_ID, level: "4000_Book_2" } },
    });
    expect(b2Prog).toBeNull();

    const b1Card = await testPrisma.card.findFirst({
      where: { userId: TEST_USER_ID, chunk: "journey-b1-word" },
    });
    expect(b1Card).not.toBeNull();

    // Delete Legal_Book — MUST NOT touch manual "Legal English" card
    const delLegal = await DELETE(makeDelete("Legal_Book"));
    const delLegalJson = await delLegal.json();
    expect(delLegal.status).toBe(200);
    expect(delLegalJson.deletedCardsCount).toBe(1);

    const journeyLegalCard = await testPrisma.card.findFirst({
      where: { userId: TEST_USER_ID, chunk: "journey-legal-word" },
    });
    const manualLegalCard = await testPrisma.card.findFirst({
      where: { userId: TEST_USER_ID, chunk: "manual-legal-word" },
    });
    expect(journeyLegalCard).toBeNull();
    expect(manualLegalCard).not.toBeNull();
  });

  it("E5-14 — rejects invalid level, returns 404 when absent, and enforces auth", async () => {
    mockSession(TEST_USER_ID);
    const invalid = await DELETE(makeDelete("Legal English"));
    expect(invalid.status).toBe(400);

    const absent = await DELETE(makeDelete("4000_Book_6"));
    expect(absent.status).toBe(404);

    mockUnauthenticated();
    const unauth = await DELETE(makeDelete("4000_Book_1"));
    expect(unauth.status).toBe(401);
  });
});
