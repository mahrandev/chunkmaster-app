import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  createSlidingWindowRateLimiter,
  getClientIp,
} from "@/lib/rate-limit";
import { isSafePushEndpoint } from "@/lib/web-push";
import { safeOptionalUrl } from "@/lib/card-validation";
import { isAllowedOrigin } from "@/lib/request-origin";
import { serializeJsonLd } from "@/lib/seo";
import { getTrackExamSigningSecret } from "@/lib/track-exam-engine";
import { signGuestPlacementToken } from "@/lib/guest-placement-token";

describe("security hardening helpers", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("rate-limit", () => {
    it("uses the platform address on Vercel", () => {
      vi.stubEnv("VERCEL", "1");
      const request = new NextRequest("https://example.invalid/api/test", {
        headers: { "x-vercel-forwarded-for": "203.0.113.6", "x-real-ip": "192.0.2.9" },
      });
      expect(getClientIp(request)).toBe("203.0.113.6");
    });

    it("resolves client IP from x-real-ip, then first x-forwarded-for, then local", () => {
      const withReal = new NextRequest("http://localhost:3000/api/test", {
        headers: {
          "x-real-ip": "203.0.113.10",
          "x-forwarded-for": "198.51.100.1, 198.51.100.2",
        },
      });
      expect(getClientIp(withReal)).toBe("203.0.113.10");

      const withXff = new NextRequest("http://localhost:3000/api/test", {
        headers: { "x-forwarded-for": "198.51.100.1, 198.51.100.2" },
      });
      expect(getClientIp(withXff)).toBe("198.51.100.1");

      const bare = new NextRequest("http://localhost:3000/api/test");
      expect(getClientIp(bare)).toBe("local");
    });

    it("enforces sliding window limits and resets after window expiry", () => {
      const limiter = createSlidingWindowRateLimiter({
        windowMs: 1000,
        maxRequests: 2,
      });

      expect(limiter.isRateLimited("user-1", 100)).toBe(false);
      expect(limiter.isRateLimited("user-1", 200)).toBe(false);
      expect(limiter.isRateLimited("user-1", 300)).toBe(true);
      expect(limiter.isRateLimited("user-2", 300)).toBe(false);
      expect(limiter.isRateLimited("user-1", 1200)).toBe(false);

      limiter.reset();
      expect(limiter.isRateLimited("user-1", 1200)).toBe(false);
    });

    it("evicts oldest keys when maxEntries is exceeded", () => {
      const limiter = createSlidingWindowRateLimiter({
        windowMs: 60_000,
        maxRequests: 1,
        maxEntries: 2,
      });

      expect(limiter.isRateLimited("ip-1", 1000)).toBe(false);
      expect(limiter.isRateLimited("ip-2", 1001)).toBe(false);
      expect(limiter.isRateLimited("ip-3", 1002)).toBe(false);

      // ip-1 was evicted when ip-3 pushed the map past maxEntries=2
      expect(limiter.isRateLimited("ip-1", 1003)).toBe(false);
      // ip-3 is still tracked and limited
      expect(limiter.isRateLimited("ip-3", 1004)).toBe(true);
    });
  });

  describe("isSafePushEndpoint", () => {
    it("allows legitimate public HTTPS push endpoints", () => {
      expect(isSafePushEndpoint("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
      expect(isSafePushEndpoint("https://web.push.apple.com/Q12345")).toBe(true);
      expect(
        isSafePushEndpoint("https://updates.push.services.mozilla.com/wpush/v2/xyz")
      ).toBe(true);
      expect(isSafePushEndpoint("https://fcm.googleapis.com:443/fcm/send/abc")).toBe(true);
    });

    it("blocks IPv6, IPv4 literals, credentials, non-443 ports, and local domains", () => {
      expect(isSafePushEndpoint("https://[::1]/push")).toBe(false);
      expect(isSafePushEndpoint("https://[::]/push")).toBe(false);
      expect(isSafePushEndpoint("https://[fc00::1]/push")).toBe(false);
      expect(isSafePushEndpoint("https://[fe80::1]/push")).toBe(false);
      expect(isSafePushEndpoint("https://[::ffff:127.0.0.1]/push")).toBe(false);
      expect(isSafePushEndpoint("https://[::ffff:169.254.169.254]/push")).toBe(false);
      expect(isSafePushEndpoint("https://127.0.0.1/push")).toBe(false);
      expect(isSafePushEndpoint("https://10.0.0.1/push")).toBe(false);
      expect(isSafePushEndpoint("https://100.64.0.1/push")).toBe(false);
      expect(isSafePushEndpoint("https://8.8.8.8/push")).toBe(false);
      expect(isSafePushEndpoint("https://user:pass@fcm.googleapis.com/push")).toBe(false);
      expect(isSafePushEndpoint("https://fcm.googleapis.com:8443/push")).toBe(false);
      expect(isSafePushEndpoint("https://intranet/push")).toBe(false);
      expect(isSafePushEndpoint("https://service.local/push")).toBe(false);
      expect(isSafePushEndpoint("https://metadata.internal/push")).toBe(false);
      expect(isSafePushEndpoint("http://fcm.googleapis.com/fcm/send/abc")).toBe(false);
    });
  });

  describe("safeOptionalUrl", () => {
    it("allows empty, single-slash relative, and https URLs", () => {
      expect(safeOptionalUrl.safeParse("").success).toBe(true);
      expect(safeOptionalUrl.safeParse("/audio/sample.mp3").success).toBe(true);
      expect(safeOptionalUrl.safeParse("https://example.com/a.mp3").success).toBe(true);
    });

    it("rejects protocol-relative, javascript, and http URLs", () => {
      expect(safeOptionalUrl.safeParse("//evil.com/a.mp3").success).toBe(false);
      expect(safeOptionalUrl.safeParse("javascript:alert(1)").success).toBe(false);
      expect(safeOptionalUrl.safeParse("http://example.com/a.mp3").success).toBe(false);
    });
  });

  describe("isAllowedOrigin", () => {
    it("enforces Origin or Referer in production when requireOriginInProd is true", () => {
      vi.stubEnv("NODE_ENV", "production");

      const matchingOrigin = new NextRequest("https://chunkmaster.app/api/tts", {
        headers: {
          host: "chunkmaster.app",
          origin: "https://chunkmaster.app",
        },
      });
      expect(isAllowedOrigin(matchingOrigin, { requireOriginInProd: true })).toBe(true);

      const matchingReferer = new NextRequest("https://chunkmaster.app/api/tts", {
        headers: {
          host: "chunkmaster.app",
          referer: "https://chunkmaster.app/study",
        },
      });
      expect(isAllowedOrigin(matchingReferer, { requireOriginInProd: true })).toBe(true);

      const missingBoth = new NextRequest("https://chunkmaster.app/api/tts", {
        headers: { host: "chunkmaster.app" },
      });
      expect(isAllowedOrigin(missingBoth, { requireOriginInProd: true })).toBe(false);
      expect(isAllowedOrigin(missingBoth)).toBe(true);

      const foreignOrigin = new NextRequest("https://chunkmaster.app/api/tts", {
        headers: {
          host: "chunkmaster.app",
          origin: "https://evil.example",
        },
      });
      expect(isAllowedOrigin(foreignOrigin, { requireOriginInProd: true })).toBe(false);

      const foreignReferer = new NextRequest("https://chunkmaster.app/api/tts", {
        headers: {
          host: "chunkmaster.app",
          referer: "https://evil.example/page",
        },
      });
      expect(isAllowedOrigin(foreignReferer, { requireOriginInProd: true })).toBe(false);
    });
  });

  describe("serializeJsonLd", () => {
    it("escapes <, >, &, U+2028, and U+2029", () => {
      const output = serializeJsonLd({
        text: "</script><script>alert(1)</script> & line\u2028sep\u2029end",
      });
      expect(output).not.toContain("<");
      expect(output).not.toContain(">");
      expect(output).not.toContain("&");
      expect(output).not.toContain("\u2028");
      expect(output).not.toContain("\u2029");
      expect(output).toContain("\\u003c");
      expect(output).toContain("\\u003e");
      expect(output).toContain("\\u0026");
      expect(output).toContain("\\u2028");
      expect(output).toContain("\\u2029");
    });
  });

  describe("fail-closed cryptographic secrets in production", () => {
    it("throws when AUTH_SECRET and NEXTAUTH_SECRET are missing in production", () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_SECRET", "");
      vi.stubEnv("NEXTAUTH_SECRET", "");

      expect(() => getTrackExamSigningSecret()).toThrow(
        "AUTH_SECRET must be configured in production"
      );

      expect(() =>
        signGuestPlacementToken({
          formId: "form_a",
          version: 1,
          cefrLevel: "B1",
          overallScore: 70,
          sectionScores: {
            grammarVocab: 70,
            reading: 70,
            listening: 70,
            writing: 70,
          },
          objective: {
            grammarCorrect: 7,
            grammarTotal: 10,
            readingCorrect: 7,
            readingTotal: 10,
            listeningCorrect: 7,
            listeningTotal: 10,
          },
          writingFeedback: {
            task1Score: 70,
            task2Score: 70,
            overallWritingScore: 70,
            strengthEn: "Good",
            strengthAr: "جيد",
            improveEn: "Keep practicing",
            improveAr: "استمر",
            usedFallback: false,
          },
          examinerReport: {
            overallSummaryEn: "Summary",
            overallSummaryAr: "ملخص",
            strengthsEn: ["Good"],
            strengthsAr: ["جيد"],
            weaknessesEn: ["None"],
            weaknessesAr: ["لا يوجد"],
            actionPlanEn: ["Study"],
            actionPlanAr: ["ذاكر"],
          },
          cappedReason: null,
          recommendedTrack: {
            code: "B1",
            labelEn: "B1",
            labelAr: "B1",
          },
          completedAt: new Date().toISOString(),
        })
      ).toThrow("AUTH_SECRET must be configured in production");
    });
  });
});
