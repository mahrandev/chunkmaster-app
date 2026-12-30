import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { GET } from "@/app/api/cron/cleanup-xp-events/route";

import {
  cleanupTestArtifacts,
  createTestXpEvent,
  createUniqueTestUser,
} from "../helpers/factories";
import { withEnvOverride } from "../helpers/env";
import { testPrisma } from "../helpers/test-prisma";

function makeCronRequest(secret?: string) {
  const headers = new Headers();
  if (secret) {
    headers.set("Authorization", `Bearer ${secret}`);
  }
  return new NextRequest("http://localhost:3000/api/cron/cleanup-xp-events", {
    method: "GET",
    headers,
  });
}

describe("GET /api/cron/cleanup-xp-events", () => {
  let userId: string;

  beforeAll(async () => {
    const user = await createUniqueTestUser();
    userId = user.id;
  });

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-20T10:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    await cleanupTestArtifacts({ userIds: [userId] });
  });

  it("returns 503 when CRON_SECRET is missing", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    const res = await withEnvOverride({ CRON_SECRET: undefined }, () =>
      GET(makeCronRequest("anything"))
    );

    expect(res.status).toBe(503);
    expect(consoleError).toHaveBeenCalled();
  });

  it("returns 401 when Authorization header does not match CRON_SECRET", async () => {
    const res = await withEnvOverride({ CRON_SECRET: "correct-secret" }, () =>
      GET(makeCronRequest("wrong-secret"))
    );

    expect(res.status).toBe(401);
  });

  it("deletes only XP events older than 90 days and is idempotent", async () => {
    const now = Date.now();
    const olderThanWindow = await createTestXpEvent({
      userId,
      amount: 1,
      reason: "cron_old",
      createdAt: new Date(now - 91 * 24 * 60 * 60 * 1000),
    });
    const exactlyAtWindow = await createTestXpEvent({
      userId,
      amount: 2,
      reason: "cron_boundary",
      createdAt: new Date(now - 90 * 24 * 60 * 60 * 1000),
    });
    const recent = await createTestXpEvent({
      userId,
      amount: 3,
      reason: "cron_recent",
      createdAt: new Date(now - 89 * 24 * 60 * 60 * 1000),
    });

    const first = await withEnvOverride({ CRON_SECRET: "cron-secret" }, () =>
      GET(makeCronRequest("cron-secret"))
    );
    const firstData = await first.json();
    const second = await withEnvOverride({ CRON_SECRET: "cron-secret" }, () =>
      GET(makeCronRequest("cron-secret"))
    );
    const secondData = await second.json();

    const deletedOld = await testPrisma.xpEvent.findUnique({
      where: { id: olderThanWindow.id },
    });
    const retainedBoundary = await testPrisma.xpEvent.findUnique({
      where: { id: exactlyAtWindow.id },
    });
    const retainedRecent = await testPrisma.xpEvent.findUnique({
      where: { id: recent.id },
    });

    expect(first.status).toBe(200);
    expect(firstData.deletedCount).toBeGreaterThanOrEqual(1);
    expect(second.status).toBe(200);
    expect(secondData.deletedCount).toBe(0);
    expect(deletedOld).toBeNull();
    expect(retainedBoundary?.amount).toBe(2);
    expect(retainedRecent?.amount).toBe(3);
  });
});
