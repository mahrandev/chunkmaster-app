import { rejectUnsafeWrite, readApiText, readApiJson } from "@/lib/api-write";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import {
  getVapidConfig,
  isWebPushConfigured,
  pushSubscriptionSchema,
} from "@/lib/web-push";

const MAX_SUBSCRIPTIONS_PER_USER = 10;

const unsubscribeBodySchema = z
  .object({
    endpoint: z.string().trim().max(2048).optional(),
    disableReminders: z.boolean().optional(),
  })
  .optional();

// GET /api/push/subscribe — Return VAPID public key & user subscription count
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const config = getVapidConfig();
    const subscriptionCount = await prisma.pushSubscription.count({
      where: { userId: session.user.id },
    });

    return NextResponse.json({
      configured: Boolean(config),
      vapidPublicKey: config ? config.publicKey : null,
      subscriptionCount,
    });
  } catch (error) {
    return handleApiError(error, "Failed to inspect push subscription status");
  }
}

// POST /api/push/subscribe — Register or refresh a device Web Push subscription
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

  let body: unknown;
  try {
    body = await readApiJson(req);
  } catch {
    return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
  }

  const parsed = pushSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid push subscription", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const userId = session.user.id;

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userAgent = req.headers.get("user-agent")?.slice(0, 255) || null;
    const { endpoint, keys } = parsed.data;

    const subscription = await prisma.pushSubscription.upsert({
      where: { endpoint },
      update: {
        userId,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent,
      },
      create: {
        userId,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent,
      },
      select: { id: true },
    });

    // Enforce per-user device cap to prevent unbounded stale subscriptions
    const existingSubs = await prisma.pushSubscription.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    });
    if (existingSubs.length > MAX_SUBSCRIPTIONS_PER_USER) {
      const idsToDelete = existingSubs
        .slice(MAX_SUBSCRIPTIONS_PER_USER)
        .map((row) => row.id);
      if (idsToDelete.length > 0) {
        await prisma.pushSubscription.deleteMany({
          where: { id: { in: idsToDelete }, userId },
        });
      }
    }

    await prisma.userPreference.upsert({
      where: { userId },
      update: { reminderEnabled: true },
      create: {
        userId,
        theme: "light",
        language: req.cookies.get("chunkmaster_language")?.value === "ar" ? "ar" : "en",
        showArabicAlways: false,
        reminderEnabled: true,
        reminderTime: "09:00",
        seenHelpKeys: "[]",
      },
    });

    return NextResponse.json({ ok: true, id: subscription.id });
  } catch (error) {
    return handleApiError(error, "Failed to save push subscription");
  }
}

// DELETE /api/push/subscribe — Unsubscribe this device (or all user devices)
export async function DELETE(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let rawBody: unknown = undefined;
  const rawText = await readApiText(req).catch(() => null);
  if (rawText === null) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
  if (rawText.trim()) {
    try {
      rawBody = JSON.parse(rawText);
    } catch {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
  }

  const parsed = unsubscribeBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid unsubscribe payload", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const userId = session.user.id;
  const endpoint = parsed.data?.endpoint;
  const disableReminders = parsed.data?.disableReminders !== false;

  try {
    const deleteResult = await prisma.pushSubscription.deleteMany({
      where: endpoint ? { userId, endpoint } : { userId },
    });

    const remainingCount = await prisma.pushSubscription.count({
      where: { userId },
    });

    if (remainingCount === 0 && disableReminders) {
      await prisma.userPreference.updateMany({
        where: { userId },
        data: { reminderEnabled: false },
      });
    }

    return NextResponse.json({
      ok: true,
      deletedCount: deleteResult.count,
      remainingCount,
    });
  } catch (error) {
    return handleApiError(error, "Failed to remove push subscription");
  }
}
