/**
 * __tests__/api/categories.test.ts
 *
 * Integration tests for GET /api/categories
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "crypto";
import { GET } from "@/app/api/categories/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession } from "../helpers/test-auth";
import { createNewCardFields } from "@/lib/srs";

const TEST_USER_ID = randomUUID();

beforeAll(async () => {
  await createTestUser(TEST_USER_ID);
});

afterAll(async () => {
  await cleanupTestData(TEST_USER_ID);
});

describe("GET /api/categories", () => {
  it("E8-1 — returns distinct categories from user's cards", async () => {
    await testPrisma.card.createMany({
      data: [
        { userId: TEST_USER_ID, chunk: "atom", meaning: "m", tense: "N/A", wordType: "N/A", language: "en-US", category: "Science", ...createNewCardFields() },
        { userId: TEST_USER_ID, chunk: "molecule", meaning: "m", tense: "N/A", wordType: "N/A", language: "en-US", category: "Science", ...createNewCardFields() },
        { userId: TEST_USER_ID, chunk: "canvas", meaning: "m", tense: "N/A", wordType: "N/A", language: "en-US", category: "Art", ...createNewCardFields() },
      ],
    });

    mockSession(TEST_USER_ID);
    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.categories).toContain("Science");
    expect(data.categories).toContain("Art");
    // Distinct — Science should appear only once
    const scienceCount = data.categories.filter((c: string) => c === "Science").length;
    expect(scienceCount).toBe(1);

    await testPrisma.card.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("E8-2 — returns empty array when user has no cards", async () => {
    mockSession(TEST_USER_ID);
    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.categories).toEqual([]);
  });
});
