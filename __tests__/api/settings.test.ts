/**
 * __tests__/api/settings.test.ts
 *
 * Integration tests for GET/PUT/DELETE /api/settings
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

import { GET, PUT, DELETE } from "@/app/api/settings/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";
import { createNewCardFields } from "@/lib/srs";

const TEST_USER_ID = randomUUID();

beforeAll(async () => {
  await createTestUser(TEST_USER_ID);
});

afterAll(async () => {
  await cleanupTestData(TEST_USER_ID);
});

function makePut(body: object) {
  return new NextRequest("http://localhost:3000/api/settings", {
    method: "PUT",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

// ─── E7 ──────────────────────────────────────────────────────────────────────

describe("GET /api/settings", () => {
  it("E7-1 — creates default preferences for new user and returns them", async () => {
    mockSession(TEST_USER_ID);
    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.preferences).toBeDefined();
    expect(data.preferences.theme).toBe("light");
    expect(data.preferences.language).toBe("en");
    expect(data.preferences.reminderEnabled).toBe(false);
    expect(data.cardCount).toBeGreaterThanOrEqual(0);
  });
});

describe("PUT /api/settings", () => {
  it("E7-2 — updates theme successfully", async () => {
    mockSession(TEST_USER_ID);
    const res = await PUT(makePut({ theme: "dark" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.preferences.theme).toBe("dark");
  });

  it("E7-3 — returns 400 for invalid reminderTime format", async () => {
    mockSession(TEST_USER_ID);
    const res = await PUT(makePut({ reminderTime: "25:99" }));
    expect(res.status).toBe(400);
  });

  it("E7-4 — returns 400 for invalid seenHelpKeys (not JSON array)", async () => {
    mockSession(TEST_USER_ID);
    const res = await PUT(makePut({ seenHelpKeys: "not-a-json-array" }));
    expect(res.status).toBe(400);
  });
});

describe("DELETE /api/settings", () => {
  it("E7-5 — wipes all user data (cards, journey, stats)", async () => {
    mockSession(TEST_USER_ID);

    // Seed some data to delete
    await testPrisma.card.create({
      data: {
        userId: TEST_USER_ID,
        chunk: "ephemeral",
        meaning: "temporary",
        tense: "N/A",
        wordType: "N/A",
        language: "en-US",
        ...createNewCardFields(),
      },
    });
    await testPrisma.journeyProgress.upsert({
      where: { userId_level: { userId: TEST_USER_ID, level: "A1_DEL_TEST" } },
      create: { userId: TEST_USER_ID, level: "A1_DEL_TEST", progress: 0, dailyTarget: 5, isActive: false },
      update: {},
    });

    const res = await DELETE(new Request("http://localhost/api/settings", { method: "DELETE" }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);

    // Verify data is gone
    const cards = await testPrisma.card.findMany({ where: { userId: TEST_USER_ID } });
    const journey = await testPrisma.journeyProgress.findMany({ where: { userId: TEST_USER_ID } });
    expect(cards).toHaveLength(0);
    expect(journey).toHaveLength(0);
  });

  it("E7-6 — returns 401 when unauthenticated", async () => {
    mockUnauthenticated();
    const res = await DELETE(new Request("http://localhost/api/settings", { method: "DELETE" }));
    expect(res.status).toBe(401);
  });
});
