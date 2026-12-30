/**
 * __tests__/api/achievements-check.test.ts
 *
 * Integration tests for POST /api/achievements/check
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { randomUUID } from "crypto";

import { POST } from "@/app/api/achievements/check/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";

const TEST_USER_ID = randomUUID();

interface AchievementsCheckResponse {
  success: boolean;
  newlyUnlocked: Array<{
    key: string;
  }>;
}

beforeAll(async () => {
  await createTestUser(TEST_USER_ID);
});

afterAll(async () => {
  await cleanupTestData(TEST_USER_ID);
});

describe("POST /api/achievements/check", () => {
  it("should return newly unlocked achievements", async () => {
    mockSession(TEST_USER_ID);

    // Update user's streak to 7 to qualify for the streak_7 achievement
    await testPrisma.user.update({
      where: { id: TEST_USER_ID },
      data: { currentStreak: 7, bestStreak: 7 },
    });

    const res = await POST(new Request("http://localhost/api/achievements/check", { method: "POST" }));
    const data = (await res.json()) as AchievementsCheckResponse;

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.newlyUnlocked).toBeDefined();
    expect(data.newlyUnlocked.some((a) => a.key === "streak_7")).toBe(true);

    // Clean up
    await testPrisma.userAchievement.deleteMany({ where: { userId: TEST_USER_ID } });
  });

  it("should return 401 when unauthenticated", async () => {
    mockUnauthenticated();
    const res = await POST(new Request("http://localhost/api/achievements/check", { method: "POST" }));
    expect(res.status).toBe(401);
  });
});
