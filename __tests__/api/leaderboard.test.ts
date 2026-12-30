import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({
  unstable_cache: (fn: unknown) => fn,
  revalidateTag: vi.fn(),
}));

import { GET } from "@/app/api/leaderboard/route";

import {
  cleanupTestArtifacts,
  createTestXpEvent,
  createUniqueTestUser,
} from "../helpers/factories";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";

describe("GET /api/leaderboard", () => {
  const now = new Date("2026-06-20T10:00:00.000Z");
  const topAmounts = [2_000_000_000, 1_999_999_999, 1_999_999_998, 1_999_999_997, 1_999_999_996];
  const currentAmount = 1_999_999_990;
  const userIds: string[] = [];
  let currentUserId: string;
  let tieUserId: string;

  beforeAll(async () => {
    for (const [index, xp] of topAmounts.entries()) {
      const user = await createUniqueTestUser({
        name: `Leaderboard Top ${index + 1}`,
        image: index === 0 ? "data:image/png;base64," + "A".repeat(3000) : "/avatars/fox.svg",
        xp,
      });
      userIds.push(user.id);
      await createTestXpEvent({
        userId: user.id,
        amount: xp,
        reason: "leaderboard_seed",
        createdAt: now,
      });
    }

    const current = await createUniqueTestUser({
      name: "Leaderboard Current",
      xp: currentAmount,
    });
    currentUserId = current.id;
    userIds.push(current.id);
    await createTestXpEvent({
      userId: current.id,
      amount: currentAmount,
      reason: "leaderboard_seed",
      createdAt: now,
    });
    await createTestXpEvent({
      userId: current.id,
      amount: 1000,
      reason: "leaderboard_old_seed",
      createdAt: new Date(now.getTime() - 8 * 24 * 60 * 60 * 1000),
    });

    const tie = await createUniqueTestUser({
      name: "Leaderboard Tie",
      xp: currentAmount,
    });
    tieUserId = tie.id;
    userIds.push(tie.id);
    await createTestXpEvent({
      userId: tie.id,
      amount: currentAmount,
      reason: "leaderboard_seed",
      createdAt: now,
    });

    const zero = await createUniqueTestUser({
      name: "Leaderboard Zero",
      xp: 0,
    });
    userIds.push(zero.id);
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await cleanupTestArtifacts({ userIds });
  });

  it("returns 401 when user is unauthenticated", async () => {
    mockUnauthenticated();

    const res = await GET();

    expect(res.status).toBe(401);
  });

  it("returns weekly and all-time XP leaderboards with current user ranks", async () => {
    mockSession(currentUserId);

    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.currentStreak.top).toHaveLength(5);
    for (const list of [data.currentStreak.top, data.bestStreak.top]) {
      expect(list[0].image).toBeNull();
      expect(list[1].image).toBe("/avatars/fox.svg");
    }
    expect(data.currentStreak.top.map((entry: { streak: number }) => entry.streak)).toEqual(topAmounts);
    expect(data.currentStreak.top.some((entry: { id: string }) => entry.id === currentUserId)).toBe(false);
    expect(data.currentStreak.top.some((entry: { id: string }) => entry.id === tieUserId)).toBe(false);
    expect(data.currentStreak.currentUserStreak).toBe(currentAmount);
    expect(data.currentStreak.currentUserRank).toBe(6);

    expect(data.bestStreak.top).toHaveLength(5);
    expect(data.bestStreak.top.map((entry: { streak: number }) => entry.streak)).toEqual(topAmounts);
    expect(data.bestStreak.currentUserStreak).toBe(currentAmount);
    expect(data.bestStreak.currentUserRank).toBe(6);
  });
});
