import { rejectUnsafeWrite } from "@/lib/api-write";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import {
  buildReviewReminderPayload,
  isWebPushConfigured,
  sendWebPushNotification,
} from "@/lib/web-push";

const TEST_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const TEST_RATE_LIMIT_MAX = 5;
const testRateLimitMap = new Map<string, number[]>();

function isTestRateLimited(userId: string, nowMs: number): boolean {
  const cutoff = nowMs - TEST_RATE_LIMIT_WINDOW_MS;
  const recent = (testRateLimitMap.get(userId) ?? []).filter((ts) => ts > cutoff);
  if (recent.length >= TEST_RATE_LIMIT_MAX) {
    testRateLimitMap.set(userId, recent);
    return true;
  }
  recent.push(nowMs);
  testRateLimitMap.set(userId, recent);
  return false;
}

export function resetPushTestRateLimitForTests() {
  testRateLimitMap.clear();
}

// POST /api/push/test — Send an immediate test Web Push alert + red icon badge
export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isWebPushConfigured()) {
    return NextResponse.json(
      { error: "Web Push notifications are not configured on the server" },
      { status: 503 }
    );
  }

  const userId = session.user.id;
  if (isTestRateLimited(userId, Date.now())) {
    return NextResponse.json(
      { error: "Too many test alerts. Please wait a few minutes." },
      { status: 429 }
    );
  }

  try {
    const now = new Date();
    const [subscriptions, dueCount, user] = await Promise.all([
      prisma.pushSubscription.findMany({
        where: { userId },
        select: { id: true, endpoint: true, p256dh: true, auth: true },
      }),
      prisma.card.count({
        where: { userId, due: { lte: now } },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          currentStreak: true,
          preference: { select: { language: true } },
        },
      }),
    ]);

    if (subscriptions.length === 0) {
      return NextResponse.json(
        { error: "No active push subscription found for this account" },
        { status: 400 }
      );
    }

    const badgeCount = Math.max(1, dueCount);
    const payload = buildReviewReminderPayload({
      dueCount: badgeCount,
      language: user?.preference?.language ?? "en",
      streak: user?.currentStreak ?? 0,
      isTest: true,
    });

    const results = await Promise.allSettled(
      subscriptions.map((sub) => sendWebPushNotification(sub, payload))
    );

    let sent = 0;
    let failed = 0;
    const expiredIds: string[] = [];

    results.forEach((res, idx) => {
      const sub = subscriptions[idx];
      if (res.status === "fulfilled" && res.value.ok) {
        sent += 1;
      } else {
        failed += 1;
        if (res.status === "fulfilled" && res.value.expired) {
          expiredIds.push(sub.id);
        }
      }
    });

    if (expiredIds.length > 0) {
      await prisma.pushSubscription.deleteMany({
        where: { id: { in: expiredIds }, userId },
      });
    }

    return NextResponse.json({
      ok: sent > 0,
      sent,
      failed,
      pruned: expiredIds.length,
      dueCount: badgeCount,
    });
  } catch (error) {
    return handleApiError(error, "Failed to send test push notification");
  }
}
