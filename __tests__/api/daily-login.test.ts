import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/user/daily-login/route";

import { cleanupTestArtifacts, createUniqueTestUser } from "../helpers/factories";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";
import { testPrisma } from "../helpers/test-prisma";

describe("POST /api/user/daily-login", () => {
  let userId: string;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-20T10:00:00.000Z"));
    const user = await createUniqueTestUser();
    userId = user.id;
  });

  afterEach(async () => {
    vi.useRealTimers();
    await cleanupTestArtifacts({ userIds: [userId] });
  });

  it("returns 401 when user is unauthenticated", async () => {
    mockUnauthenticated();

    const res = await POST(new Request("http://localhost/api/user/daily-login", { method: "POST" }));

    expect(res.status).toBe(401);
  });

  it("awards daily login XP and records one event on the first login of the day", async () => {
    mockSession(userId);

    const res = await POST(new Request("http://localhost/api/user/daily-login", { method: "POST" }));
    const data = await res.json();

    const user = await testPrisma.user.findUnique({
      where: { id: userId },
      select: { xp: true, lastLoginDate: true },
    });
    const events = await testPrisma.xpEvent.findMany({
      where: { userId, reason: "daily_login" },
    });

    expect(res.status).toBe(200);
    expect(data.xpAwarded).toBe(5);
    expect(user?.xp).toBe(5);
    expect(user?.lastLoginDate).toBe("2026-06-20");
    expect(events).toHaveLength(1);
    expect(events[0].amount).toBe(5);
  });

  it("does not award XP twice on the same local calendar day", async () => {
    mockSession(userId);

    await POST(new Request("http://localhost/api/user/daily-login", { method: "POST" }));
    const second = await POST(new Request("http://localhost/api/user/daily-login", { method: "POST" }));
    const secondData = await second.json();

    const user = await testPrisma.user.findUnique({
      where: { id: userId },
      select: { xp: true },
    });
    const eventCount = await testPrisma.xpEvent.count({
      where: { userId, reason: "daily_login" },
    });

    expect(second.status).toBe(200);
    expect(secondData.xpAwarded).toBe(0);
    expect(user?.xp).toBe(5);
    expect(eventCount).toBe(1);
  });

  it("awards again on the next local calendar day", async () => {
    mockSession(userId);

    await POST(new Request("http://localhost/api/user/daily-login", { method: "POST" }));
    vi.setSystemTime(new Date("2026-06-21T10:00:00.000Z"));
    const nextDay = await POST(new Request("http://localhost/api/user/daily-login", { method: "POST" }));
    const data = await nextDay.json();

    const user = await testPrisma.user.findUnique({
      where: { id: userId },
      select: { xp: true, lastLoginDate: true },
    });
    const eventCount = await testPrisma.xpEvent.count({
      where: { userId, reason: "daily_login" },
    });

    expect(nextDay.status).toBe(200);
    expect(data.xpAwarded).toBe(5);
    expect(user?.xp).toBe(10);
    expect(user?.lastLoginDate).toBe("2026-06-21");
    expect(eventCount).toBe(2);
  });

  it("awards only once for concurrent same-day requests", async () => {
    mockSession(userId);

    const responses = await Promise.all([POST(new Request("http://localhost/api/user/daily-login", { method: "POST" })), POST(new Request("http://localhost/api/user/daily-login", { method: "POST" }))]);
    const payloads = await Promise.all(responses.map((res) => res.json()));

    const user = await testPrisma.user.findUnique({
      where: { id: userId },
      select: { xp: true },
    });
    const eventCount = await testPrisma.xpEvent.count({
      where: { userId, reason: "daily_login" },
    });

    expect(responses.map((res) => res.status)).toEqual([200, 200]);
    expect(payloads.map((payload) => payload.xpAwarded).sort()).toEqual([0, 5]);
    expect(user?.xp).toBe(5);
    expect(eventCount).toBe(1);
  });
});
