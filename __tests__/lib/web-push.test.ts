import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildReviewReminderPayload,
  isSafePushEndpoint,
  pushSubscriptionSchema,
} from "@/lib/web-push";
import { syncAppBadge, urlBase64ToUint8Array } from "@/lib/push-client";

describe("Web Push payload, validation, and Badging API", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("validates safe HTTPS push endpoints and blocks SSRF targets", () => {
    expect(isSafePushEndpoint("https://fcm.googleapis.com/fcm/send/abc123")).toBe(true);
    expect(isSafePushEndpoint("https://web.push.apple.com/Q123456")).toBe(true);
    expect(isSafePushEndpoint("http://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    expect(isSafePushEndpoint("https://localhost/push")).toBe(false);
    expect(isSafePushEndpoint("https://127.0.0.1/push")).toBe(false);
    expect(isSafePushEndpoint("https://10.0.0.5/push")).toBe(false);
    expect(isSafePushEndpoint("https://192.168.1.10/push")).toBe(false);
    expect(isSafePushEndpoint("https://172.16.0.1/push")).toBe(false);
    expect(isSafePushEndpoint("https://169.254.169.254/latest")).toBe(false);

    const valid = pushSubscriptionSchema.safeParse({
      endpoint: "https://fcm.googleapis.com/fcm/send/token-123",
      keys: {
        p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8p8REfXAk",
        auth: "tBHItJI5svbpez7KI4CCXg",
      },
    });
    expect(valid.success).toBe(true);

    const invalidKeys = pushSubscriptionSchema.safeParse({
      endpoint: "https://fcm.googleapis.com/fcm/send/token-123",
      keys: { p256dh: "short", auth: "x" },
    });
    expect(invalidKeys.success).toBe(false);
  });

  it("builds localized English and Arabic payloads with accurate pluralization and badgeCount", () => {
    const enSingle = buildReviewReminderPayload({ dueCount: 1, language: "en", streak: 4 });
    expect(enSingle.lang).toBe("en");
    expect(enSingle.badgeCount).toBe(1);
    expect(enSingle.url).toBe("/study");
    expect(enSingle.body).toContain("1 card due");
    expect(enSingle.body).toContain("4-day streak");

    const enPlural = buildReviewReminderPayload({ dueCount: 7, language: "en", streak: 0 });
    expect(enPlural.badgeCount).toBe(7);
    expect(enPlural.body).toContain("7 cards due");

    const arOne = buildReviewReminderPayload({ dueCount: 1, language: "ar", streak: 0 });
    expect(arOne.lang).toBe("ar");
    expect(arOne.badgeCount).toBe(1);
    expect(arOne.body).toContain("بطاقة واحدة جاهزة للمراجعة");

    const arTwo = buildReviewReminderPayload({ dueCount: 2, language: "ar", streak: 3 });
    expect(arTwo.body).toContain("بطاقتان جاهزتان للمراجعة");
    expect(arTwo.body).toContain("3 يوم");

    const arFew = buildReviewReminderPayload({ dueCount: 5, language: "ar" });
    expect(arFew.body).toContain("5 بطاقات جاهزة للمراجعة");

    const arMany = buildReviewReminderPayload({ dueCount: 14, language: "ar" });
    expect(arMany.body).toContain("14 بطاقة جاهزة للمراجعة");

    const testPayload = buildReviewReminderPayload({
      dueCount: 3,
      language: "ar",
      isTest: true,
    });
    expect(testPayload.title).toContain("تجربة");
    expect(testPayload.badgeCount).toBe(3);
  });

  it("converts URL-safe base64 VAPID keys into Uint8Array", () => {
    const bytes = urlBase64ToUint8Array("SGVsbG8td29ybGRf");
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.length).toBeGreaterThan(0);
  });

  describe("syncAppBadge", () => {
    beforeEach(() => {
      vi.clearAllMocks();
    });

    it("calls setAppBadge/clearAppBadge and posts SET_APP_BADGE to Service Worker", async () => {
      const setAppBadgeMock = vi.fn().mockResolvedValue(undefined);
      const clearAppBadgeMock = vi.fn().mockResolvedValue(undefined);
      const postMessageMock = vi.fn();

      vi.stubGlobal("navigator", {
        setAppBadge: setAppBadgeMock,
        clearAppBadge: clearAppBadgeMock,
        serviceWorker: {
          controller: { postMessage: postMessageMock },
        },
      });

      await syncAppBadge(5);
      expect(setAppBadgeMock).toHaveBeenCalledWith(5);
      expect(postMessageMock).toHaveBeenCalledWith({
        type: "SET_APP_BADGE",
        count: 5,
      });

      await syncAppBadge(0);
      expect(clearAppBadgeMock).toHaveBeenCalledTimes(1);
      expect(postMessageMock).toHaveBeenCalledWith({
        type: "SET_APP_BADGE",
        count: 0,
      });
    });
  });

  it("ships public/sw.js with push, notificationclick, Badging API, and notification cleanup", () => {
    const swContent = readFileSync(join(process.cwd(), "public", "sw.js"), "utf8");
    expect(swContent).toContain("setAppBadge");
    expect(swContent).toContain("clearAppBadge");
    expect(swContent).toContain("showNotification");
    expect(swContent).toContain("notificationclick");
    expect(swContent).toContain("SET_APP_BADGE");
    expect(swContent).toContain("getNotifications");
    expect(swContent).toContain("chunkmaster-due-review");
  });
});
