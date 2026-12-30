import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.fn();
const userFindUniqueMock = vi.fn();
const cardCountMock = vi.fn();
const cardGroupByMock = vi.fn();
const prefUpsertMock = vi.fn();
const prefUpdateManyMock = vi.fn();
const pushCountMock = vi.fn();
const pushUpsertMock = vi.fn();
const pushFindManyMock = vi.fn();
const pushDeleteManyMock = vi.fn();
const pushUpdateManyMock = vi.fn();
const sendNotificationMock = vi.fn();
const setVapidDetailsMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => userFindUniqueMock(...args),
    },
    card: {
      count: (...args: unknown[]) => cardCountMock(...args),
      groupBy: (...args: unknown[]) => cardGroupByMock(...args),
    },
    userPreference: {
      upsert: (...args: unknown[]) => prefUpsertMock(...args),
      updateMany: (...args: unknown[]) => prefUpdateManyMock(...args),
    },
    pushSubscription: {
      count: (...args: unknown[]) => pushCountMock(...args),
      upsert: (...args: unknown[]) => pushUpsertMock(...args),
      findMany: (...args: unknown[]) => pushFindManyMock(...args),
      deleteMany: (...args: unknown[]) => pushDeleteManyMock(...args),
      updateMany: (...args: unknown[]) => pushUpdateManyMock(...args),
    },
  },
}));

vi.mock("web-push", () => ({
  setVapidDetails: (...args: unknown[]) => setVapidDetailsMock(...args),
  sendNotification: (...args: unknown[]) => sendNotificationMock(...args),
}));

import { GET as getSub, POST as postSub, DELETE as deleteSub } from "@/app/api/push/subscribe/route";
import { POST as postTestPush, resetPushTestRateLimitForTests } from "@/app/api/push/test/route";
import { GET as runReminderCron } from "@/app/api/cron/send-review-reminders/route";

const VALID_SUB = {
  endpoint: "https://fcm.googleapis.com/fcm/send/device-token-abc",
  keys: {
    p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8p8REfXAk",
    auth: "tBHItJI5svbpez7KI4CCXg",
  },
};

describe("Web Push API routes & daily reminder cron", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    resetPushTestRateLimitForTests();
    vi.stubEnv("NEXT_PUBLIC_VAPID_PUBLIC_KEY", "BPublicTestKey1234567890");
    vi.stubEnv("VAPID_PRIVATE_KEY", "PrivateTestKey1234567890");
    vi.stubEnv("VAPID_SUBJECT", "mailto:support@chunkmaster.app");
    vi.stubEnv("CRON_SECRET", "super-secret-cron-token");
  });

  describe("/api/push/subscribe", () => {
    it("rejects unauthenticated GET, POST, and DELETE requests", async () => {
      authMock.mockResolvedValue(null);

      expect((await getSub()).status).toBe(401);

      const postReq = new NextRequest("http://localhost:3000/api/push/subscribe", {
        method: "POST",
        body: JSON.stringify(VALID_SUB),
      });
      expect((await postSub(postReq)).status).toBe(401);

      const delReq = new NextRequest("http://localhost:3000/api/push/subscribe", {
        method: "DELETE",
      });
      expect((await deleteSub(delReq)).status).toBe(401);
    });

    it("rejects SSRF / invalid push endpoints with 400", async () => {
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });

      const req = new NextRequest("http://localhost:3000/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: "https://127.0.0.1/internal-push",
          keys: VALID_SUB.keys,
        }),
      });

      const res = await postSub(req);
      expect(res.status).toBe(400);
      expect(pushUpsertMock).not.toHaveBeenCalled();
    });

    it("upserts push subscription and enables reminders on POST", async () => {
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      userFindUniqueMock.mockResolvedValueOnce({ id: "user_1" });
      pushUpsertMock.mockResolvedValueOnce({ id: "sub_1" });
      pushFindManyMock.mockResolvedValueOnce([{ id: "sub_1" }]);
      prefUpsertMock.mockResolvedValueOnce({ userId: "user_1", reminderEnabled: true });

      const req = new NextRequest("http://localhost:3000/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json", "user-agent": "TestBrowser/1.0" },
        body: JSON.stringify(VALID_SUB),
      });

      const res = await postSub(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json).toEqual({ ok: true, id: "sub_1" });
      expect(pushUpsertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { endpoint: VALID_SUB.endpoint },
          create: expect.objectContaining({ userId: "user_1" }),
        })
      );
      expect(prefUpsertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          update: { reminderEnabled: true },
        })
      );
    });

    it("deletes scoped subscription and disables reminders when 0 devices remain", async () => {
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      pushDeleteManyMock.mockResolvedValueOnce({ count: 1 });
      pushCountMock.mockResolvedValueOnce(0);
      prefUpdateManyMock.mockResolvedValueOnce({ count: 1 });

      const req = new NextRequest("http://localhost:3000/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: VALID_SUB.endpoint }),
      });

      const res = await deleteSub(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json).toEqual({ ok: true, deletedCount: 1, remainingCount: 0 });
      expect(pushDeleteManyMock).toHaveBeenCalledWith({
        where: { userId: "user_1", endpoint: VALID_SUB.endpoint },
      });
      expect(prefUpdateManyMock).toHaveBeenCalledWith({
        where: { userId: "user_1" },
        data: { reminderEnabled: false },
      });
    });
  });

  describe("POST /api/push/test", () => {
    it("returns 400 when user has no active subscriptions", async () => {
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      pushFindManyMock.mockResolvedValueOnce([]);
      cardCountMock.mockResolvedValueOnce(4);
      userFindUniqueMock.mockResolvedValueOnce({
        currentStreak: 2,
        preference: { language: "ar" },
      });

      const req = new NextRequest("http://localhost:3000/api/push/test", {
        method: "POST",
      });
      const res = await postTestPush(req);
      expect(res.status).toBe(400);
    });

    it("sends test notification and prunes 410 expired devices", async () => {
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      pushFindManyMock.mockResolvedValueOnce([
        { id: "sub_live", endpoint: VALID_SUB.endpoint, p256dh: VALID_SUB.keys.p256dh, auth: VALID_SUB.keys.auth },
        { id: "sub_dead", endpoint: "https://fcm.googleapis.com/fcm/send/gone", p256dh: VALID_SUB.keys.p256dh, auth: VALID_SUB.keys.auth },
      ]);
      cardCountMock.mockResolvedValueOnce(6);
      userFindUniqueMock.mockResolvedValueOnce({
        currentStreak: 5,
        preference: { language: "ar" },
      });
      sendNotificationMock
        .mockResolvedValueOnce({ statusCode: 201 })
        .mockRejectedValueOnce({ statusCode: 410, message: "Gone" });
      pushDeleteManyMock.mockResolvedValueOnce({ count: 1 });

      const req = new NextRequest("http://localhost:3000/api/push/test", {
        method: "POST",
      });
      const res = await postTestPush(req);
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json).toEqual({ ok: true, sent: 1, failed: 1, pruned: 1, dueCount: 6 });
      expect(pushDeleteManyMock).toHaveBeenCalledWith({
        where: { id: { in: ["sub_dead"] }, userId: "user_1" },
      });
    });
  });

  describe("GET /api/cron/send-review-reminders", () => {
    it("enforces CRON_SECRET presence and bearer authorization", async () => {
      vi.stubEnv("CRON_SECRET", "");
      const unconfiguredRes = await runReminderCron(
        new NextRequest("http://localhost:3000/api/cron/send-review-reminders")
      );
      expect(unconfiguredRes.status).toBe(503);

      vi.stubEnv("CRON_SECRET", "super-secret-cron-token");
      const unauthorizedRes = await runReminderCron(
        new NextRequest("http://localhost:3000/api/cron/send-review-reminders", {
          headers: { Authorization: "Bearer wrong-token" },
        })
      );
      expect(unauthorizedRes.status).toBe(401);
    });

    it("delivers push badges only to users with due cards and prunes expired subscriptions", async () => {
      pushFindManyMock.mockResolvedValueOnce([
        {
          id: "sub_u1",
          userId: "user_due",
          endpoint: VALID_SUB.endpoint,
          p256dh: VALID_SUB.keys.p256dh,
          auth: VALID_SUB.keys.auth,
          user: { currentStreak: 3, preference: { language: "en" } },
        },
        {
          id: "sub_u2",
          userId: "user_zero",
          endpoint: "https://fcm.googleapis.com/fcm/send/zero",
          p256dh: VALID_SUB.keys.p256dh,
          auth: VALID_SUB.keys.auth,
          user: { currentStreak: 0, preference: { language: "en" } },
        },
        {
          id: "sub_u3",
          userId: "user_expired",
          endpoint: "https://fcm.googleapis.com/fcm/send/expired",
          p256dh: VALID_SUB.keys.p256dh,
          auth: VALID_SUB.keys.auth,
          user: { currentStreak: 1, preference: { language: "ar" } },
        },
      ]);

      cardGroupByMock.mockResolvedValueOnce([
        { userId: "user_due", _count: { _all: 9 } },
        { userId: "user_expired", _count: { _all: 2 } },
      ]);

      sendNotificationMock
        .mockResolvedValueOnce({ statusCode: 201 })
        .mockRejectedValueOnce({ statusCode: 404, message: "Not Found" });
      pushUpdateManyMock.mockResolvedValueOnce({ count: 1 });
      pushDeleteManyMock.mockResolvedValueOnce({ count: 1 });

      const res = await runReminderCron(
        new NextRequest("http://localhost:3000/api/cron/send-review-reminders", {
          headers: { Authorization: "Bearer super-secret-cron-token" },
        })
      );
      const json = await res.json();

      expect(res.status).toBe(200);
      expect(json).toEqual({
        success: true,
        usersEvaluated: 3,
        usersWithDue: 2,
        notificationsSent: 1,
        failed: 1,
        prunedExpired: 1,
      });

      expect(sendNotificationMock).toHaveBeenCalledTimes(2);
      const firstPayload = JSON.parse(sendNotificationMock.mock.calls[0][1] as string);
      expect(firstPayload.badgeCount).toBe(9);
      expect(firstPayload.url).toBe("/study");

      expect(pushUpdateManyMock).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ["sub_u1"] } },
        })
      );
      expect(pushDeleteManyMock).toHaveBeenCalledWith({
        where: { id: { in: ["sub_u3"] } },
      });
    });
  });
});
