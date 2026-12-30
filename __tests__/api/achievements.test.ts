import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
}));

import { GET } from "@/app/api/achievements/route";

import {
  cleanupTestArtifacts,
  createUniqueTestAchievement,
  createUniqueTestUser,
} from "../helpers/factories";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";
import { testPrisma } from "../helpers/test-prisma";

describe("GET /api/achievements", () => {
  let userId: string;
  let unlockedKey: string;
  let lockedKey: string;

  beforeAll(async () => {
    const user = await createUniqueTestUser();
    userId = user.id;

    const unlocked = await createUniqueTestAchievement({
      nameEn: "Unlocked Test Achievement",
      targetValue: 1,
    });
    const locked = await createUniqueTestAchievement({
      nameEn: "Locked Test Achievement",
      targetValue: 2,
    });
    unlockedKey = unlocked.key;
    lockedKey = locked.key;

    await testPrisma.userAchievement.create({
      data: {
        userId,
        achievementId: unlocked.id,
      },
    });
  });

  afterAll(async () => {
    await cleanupTestArtifacts({
      userIds: [userId],
      achievementKeys: [unlockedKey, lockedKey],
    });
  });

  it("returns 401 when user is unauthenticated", async () => {
    mockUnauthenticated();

    const res = await GET();

    expect(res.status).toBe(401);
  });

  it("returns locked and unlocked achievements with stable UI fields", async () => {
    mockSession(userId);

    const res = await GET();
    const data = await res.json();

    const unlocked = data.achievements.find((achievement: { key: string }) => achievement.key === unlockedKey);
    const locked = data.achievements.find((achievement: { key: string }) => achievement.key === lockedKey);

    expect(res.status).toBe(200);
    expect(unlocked).toMatchObject({
      key: unlockedKey,
      nameEn: "Unlocked Test Achievement",
      icon: "Trophy",
      type: "TEST",
      targetValue: 1,
      isUnlocked: true,
    });
    expect(unlocked.unlockedAt).toBeTruthy();
    expect(locked).toMatchObject({
      key: lockedKey,
      nameEn: "Locked Test Achievement",
      icon: "Trophy",
      type: "TEST",
      targetValue: 2,
      isUnlocked: false,
      unlockedAt: null,
    });
  });
});
