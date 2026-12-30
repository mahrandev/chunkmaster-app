import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { prisma } from "@/lib/prisma";
import { awardXP } from "@/lib/xp";

describe("XP System Helper Tests", () => {
  let userId: string;

  beforeEach(async () => {
    // Clean user-specific data from previous test run if any
    if (userId) {
      await prisma.xpEvent.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }

    // Create a test user
    const user = await prisma.user.create({
      data: {
        name: "Test XP User",
        email: `test-xp-${Date.now()}-${Math.random()}@example.com`,
      },
    });
    userId = user.id;
  });

  it("should successfully award XP, update User model and log an XpEvent", async () => {
    // Initial XP should be 0
    const initialUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { xp: true },
    });
    expect(initialUser?.xp).toBe(0);

    // Award +5 XP
    await awardXP(userId, 5, "daily_login");

    // Verify User model got incremented
    const updatedUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { xp: true },
    });
    expect(updatedUser?.xp).toBe(5);

    // Verify XpEvent was created
    const events = await prisma.xpEvent.findMany({
      where: { userId },
    });
    expect(events.length).toBe(1);
    expect(events[0].amount).toBe(5);
    expect(events[0].reason).toBe("daily_login");
  });

  it("should do nothing if amount <= 0 (safety guard)", async () => {
    await awardXP(userId, 0, "test_zero");
    await awardXP(userId, -10, "test_negative");

    const updatedUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { xp: true },
    });
    expect(updatedUser?.xp).toBe(0);

    const events = await prisma.xpEvent.findMany({
      where: { userId },
    });
    expect(events.length).toBe(0);
  });

  it("should execute within transaction when tx client is passed", async () => {
    await prisma.$transaction(async (tx) => {
      await awardXP(userId, 20, "txn_test", tx);
    });

    const updatedUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { xp: true },
    });
    expect(updatedUser?.xp).toBe(20);

    const events = await prisma.xpEvent.findMany({
      where: { userId },
    });
    expect(events.length).toBe(1);
    expect(events[0].amount).toBe(20);
    expect(events[0].reason).toBe("txn_test");
  });

  it("should award only once when a dedupeKey is provided", async () => {
    const first = await awardXP(userId, 20, "practice_challenge", undefined, {
      sourceType: "practice_challenge",
      sourceId: "challenge-1",
      dedupeKey: "practice:challenge-1:completed",
    });
    const second = await awardXP(userId, 20, "practice_challenge", undefined, {
      sourceType: "practice_challenge",
      sourceId: "challenge-1",
      dedupeKey: "practice:challenge-1:completed",
    });

    const updatedUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { xp: true },
    });
    const events = await prisma.xpEvent.findMany({
      where: { userId, reason: "practice_challenge" },
    });

    expect(first).toEqual({ awarded: true, amount: 20 });
    expect(second).toEqual({ awarded: false, amount: 0 });
    expect(updatedUser?.xp).toBe(20);
    expect(events.length).toBe(1);
  });

  it("should award only once for concurrent duplicate dedupeKey calls", async () => {
    const results = await Promise.all([
      awardXP(userId, 20, "practice_challenge", undefined, {
        sourceType: "practice_challenge",
        sourceId: "challenge-concurrent",
        dedupeKey: "practice:challenge-concurrent:completed",
      }),
      awardXP(userId, 20, "practice_challenge", undefined, {
        sourceType: "practice_challenge",
        sourceId: "challenge-concurrent",
        dedupeKey: "practice:challenge-concurrent:completed",
      }),
    ]);

    const updatedUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { xp: true },
    });
    const events = await prisma.xpEvent.findMany({
      where: { userId, dedupeKey: "practice:challenge-concurrent:completed" },
    });

    expect(results.map((result) => result.amount).sort((a, b) => a - b)).toEqual([0, 20]);
    expect(updatedUser?.xp).toBe(20);
    expect(events).toHaveLength(1);
  });

  it("should not leave partial XP or event state when the parent transaction rolls back", async () => {
    await expect(
      prisma.$transaction(async (tx) => {
        await awardXP(userId, 10, "rollback_test", tx);
        throw new Error("force rollback");
      })
    ).rejects.toThrow("force rollback");

    const updatedUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { xp: true },
    });
    const events = await prisma.xpEvent.findMany({
      where: { userId, reason: "rollback_test" },
    });

    expect(updatedUser?.xp).toBe(0);
    expect(events).toHaveLength(0);
  });

  afterAll(async () => {
    if (userId) {
      await prisma.xpEvent.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }
  });
});
