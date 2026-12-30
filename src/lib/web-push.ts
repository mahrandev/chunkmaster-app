import * as webpush from "web-push";
import { z } from "zod";

const RAW_IPV4_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;

/**
 * Validates whether a push endpoint URL is a safe public HTTPS origin (SSRF-guarded).
 * Rejects embedded credentials, non-443 ports, single-label/local hosts, and all raw IP literals.
 */
export function isSafePushEndpoint(rawUrl: string): boolean {
  if (!rawUrl || rawUrl.length > 2048) return false;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    if (parsed.username || parsed.password) return false;
    if (parsed.port && parsed.port !== "443") return false;

    const host = parsed.hostname.toLowerCase().replace(/\.+$/, "");
    if (!host || !host.includes(".")) return false;
    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return false;
    }
    if (host.startsWith("[") || host.includes(":")) {
      return false;
    }
    if (RAW_IPV4_REGEX.test(host)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export const pushSubscriptionSchema = z.object({
  endpoint: z
    .string()
    .trim()
    .max(2048, "Push endpoint URL is too long")
    .refine(isSafePushEndpoint, "Invalid or unsafe push endpoint URL"),
  keys: z.object({
    p256dh: z.string().trim().min(16, "Invalid p256dh key").max(512),
    auth: z.string().trim().min(8, "Invalid auth key").max(256),
  }),
});

export interface VapidConfig {
  publicKey: string;
  privateKey: string;
  subject: string;
}

/**
 * Reads VAPID configuration from environment variables.
 * Returns null if public/private keys are absent or subject is invalid.
 */
export function getVapidConfig(): VapidConfig | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  const rawSubject = process.env.VAPID_SUBJECT?.trim() || "mailto:support@chunkmaster.app";

  if (!publicKey || !privateKey) return null;
  if (!rawSubject.startsWith("mailto:") && !rawSubject.startsWith("https://")) {
    return null;
  }

  return {
    publicKey,
    privateKey,
    subject: rawSubject,
  };
}

export function isWebPushConfigured(): boolean {
  return getVapidConfig() !== null;
}

export interface ReviewPushPayload {
  title: string;
  body: string;
  badgeCount: number;
  url: string;
  tag: string;
  lang: "en" | "ar";
}

function formatArabicDueCount(count: number): string {
  if (count === 1) return "بطاقة واحدة جاهزة للمراجعة";
  if (count === 2) return "بطاقتان جاهزتان للمراجعة";
  if (count >= 3 && count <= 10) return `${count} بطاقات جاهزة للمراجعة`;
  return `${count} بطاقة جاهزة للمراجعة`;
}

/**
 * Builds a localized Web Push payload carrying the red app badge count (`badgeCount`).
 */
export function buildReviewReminderPayload({
  dueCount,
  language = "en",
  streak = 0,
  isTest = false,
}: {
  dueCount: number;
  language?: string | null;
  streak?: number;
  isTest?: boolean;
}): ReviewPushPayload {
  const safeCount = Math.max(0, Math.floor(Number.isFinite(dueCount) ? dueCount : 0));
  const lang: "en" | "ar" = language === "ar" ? "ar" : "en";
  const safeStreak = Math.max(0, Math.floor(Number.isFinite(streak) ? streak : 0));

  if (lang === "ar") {
    const dueText = formatArabicDueCount(Math.max(1, safeCount));
    const streakSuffix =
      safeStreak > 0 ? ` حافظ على سلسلتك (${safeStreak} يوم)!` : " ابدأ مراجعتك الآن.";
    return {
      title: isTest ? "تجربة إشعار المراجعة — ChunkMaster" : "ChunkMaster — حان وقت المراجعة",
      body: isTest
        ? `الإشعار التجريبي شغّال! لديك ${dueText}.`
        : `لديك ${dueText} اليوم.${streakSuffix}`,
      badgeCount: safeCount,
      url: "/study",
      tag: "chunkmaster-due-review",
      lang,
    };
  }

  const cardWord = safeCount === 1 ? "card" : "cards";
  const streakSuffix =
    safeStreak > 0 ? ` Keep your ${safeStreak}-day streak alive!` : " Tap to review now.";
  return {
    title: isTest ? "ChunkMaster — Test Review Alert" : "ChunkMaster — Time to Review",
    body: isTest
      ? `Push alerts are active! ${Math.max(1, safeCount)} ${
          Math.max(1, safeCount) === 1 ? "card" : "cards"
        } queued for FSRS review.`
      : `You have ${safeCount} ${cardWord} due for FSRS review today.${streakSuffix}`,
    badgeCount: safeCount,
    url: "/study",
    tag: "chunkmaster-due-review",
    lang,
  };
}

export interface SendPushResult {
  ok: boolean;
  expired?: boolean;
  statusCode?: number;
  error?: string;
}

/**
 * Dispatches a Web Push message using configured VAPID credentials.
 * Marks 404/410 responses as `expired` so callers can prune dead endpoints.
 */
export async function sendWebPushNotification(
  sub: { endpoint: string; p256dh: string; auth: string },
  payload: ReviewPushPayload
): Promise<SendPushResult> {
  if (!isSafePushEndpoint(sub.endpoint)) {
    return { ok: false, error: "Invalid or unsafe push endpoint URL" };
  }

  const config = getVapidConfig();
  if (!config) {
    return { ok: false, error: "Web Push VAPID credentials are not configured" };
  }

  webpush.setVapidDetails(config.subject, config.publicKey, config.privateKey);

  try {
    await webpush.sendNotification(
      {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth,
        },
      },
      JSON.stringify(payload),
      {
        TTL: 43200,
        urgency: "normal",
      }
    );
    return { ok: true };
  } catch (err) {
    const statusCode =
      typeof err === "object" && err !== null && "statusCode" in err
        ? Number((err as { statusCode?: unknown }).statusCode)
        : undefined;
    const message = err instanceof Error ? err.message : "Failed to send Web Push notification";

    return {
      ok: false,
      statusCode: Number.isFinite(statusCode) ? statusCode : undefined,
      expired: statusCode === 404 || statusCode === 410,
      error: message,
    };
  }
}
