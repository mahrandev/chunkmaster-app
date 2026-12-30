import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import {
  buildReviewReminderPayload,
  isWebPushConfigured,
  sendWebPushNotification,
} from "@/lib/web-push";

const COOLDOWN_MS = 20 * 60 * 60 * 1000;
const BATCH_SIZE = 20;

function isValidCronAuth(authHeader: string | null, cronSecret: string): boolean {
  if (typeof authHeader !== "string") return false;
  const expectedBuf = Buffer.from(`Bearer ${cronSecret}`, "utf8");
  const providedBuf = Buffer.from(authHeader, "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return timingSafeEqual(expectedBuf, providedBuf);
}

// GET /api/cron/send-review-reminders — Daily Hobby cron sending Web Push due reminders
export async function GET(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (!cronSecret) {
      console.error("[Cron] CRON_SECRET is not configured.");
      return NextResponse.json({ error: "Cron is not configured" }, { status: 503 });
    }

    const authHeader = req.headers.get("Authorization");
    if (!isValidCronAuth(authHeader, cronSecret)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isWebPushConfigured()) {
      return NextResponse.json(
        { error: "Web Push VAPID keys are not configured" },
        { status: 503 }
      );
    }

    const force = req.nextUrl.searchParams.get("force") === "1";
    const now = new Date();
    const cooldownCutoff = new Date(now.getTime() - COOLDOWN_MS);

    const subscriptions = await prisma.pushSubscription.findMany({
      where: {
        user: {
          preference: {
            is: { reminderEnabled: true },
          },
        },
        ...(force
          ? {}
          : {
              OR: [
                { lastNotifiedAt: null },
                { lastNotifiedAt: { lt: cooldownCutoff } },
              ],
            }),
      },
      select: {
        id: true,
        userId: true,
        endpoint: true,
        p256dh: true,
        auth: true,
        user: {
          select: {
            currentStreak: true,
            preference: {
              select: { language: true },
            },
          },
        },
      },
    });

    if (subscriptions.length === 0) {
      return NextResponse.json({
        success: true,
        usersEvaluated: 0,
        usersWithDue: 0,
        notificationsSent: 0,
        failed: 0,
        prunedExpired: 0,
      });
    }

    const userIds = Array.from(new Set(subscriptions.map((sub) => sub.userId)));

    const dueGroups = await prisma.card.groupBy({
      by: ["userId"],
      where: {
        userId: { in: userIds },
        due: { lte: now },
      },
      _count: { _all: true },
    });

    const dueCountByUser = new Map<string, number>();
    for (const group of dueGroups) {
      if (group._count._all > 0) {
        dueCountByUser.set(group.userId, group._count._all);
      }
    }

    const deliverableSubs = subscriptions.filter((sub) =>
      dueCountByUser.has(sub.userId)
    );

    const succeededIds: string[] = [];
    const expiredIds: string[] = [];
    let failed = 0;

    for (let i = 0; i < deliverableSubs.length; i += BATCH_SIZE) {
      const batch = deliverableSubs.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.allSettled(
        batch.map((sub) => {
          const dueCount = dueCountByUser.get(sub.userId) ?? 0;
          const payload = buildReviewReminderPayload({
            dueCount,
            language: sub.user.preference?.language ?? "en",
            streak: sub.user.currentStreak ?? 0,
          });
          return sendWebPushNotification(sub, payload);
        })
      );

      batchResults.forEach((result, idx) => {
        const sub = batch[idx];
        if (result.status === "fulfilled" && result.value.ok) {
          succeededIds.push(sub.id);
        } else {
          failed += 1;
          if (result.status === "fulfilled" && result.value.expired) {
            expiredIds.push(sub.id);
          }
        }
      });
    }

    if (succeededIds.length > 0) {
      await prisma.pushSubscription.updateMany({
        where: { id: { in: succeededIds } },
        data: { lastNotifiedAt: now },
      });
    }

    if (expiredIds.length > 0) {
      await prisma.pushSubscription.deleteMany({
        where: { id: { in: expiredIds } },
      });
    }

    return NextResponse.json({
      success: true,
      usersEvaluated: userIds.length,
      usersWithDue: dueCountByUser.size,
      notificationsSent: succeededIds.length,
      failed,
      prunedExpired: expiredIds.length,
    });
  } catch (error) {
    return handleApiError(error, "Failed to run cron send-review-reminders");
  }
}
