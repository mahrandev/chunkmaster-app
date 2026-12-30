import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { HIDDEN_READING_ITEM_IDS } from "@/features/reading/library-visibility";
import { computeHasWeeklyExamReady } from "@/lib/weekly-exam-types";

/**
 * GET /api/layout-shell
 * Lightweight authenticated endpoint powering the static (app)/layout.tsx shell
 * (sidebar user avatar, live due count, and weekly exam dot).
 */
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const now = new Date();

    const [dbUser, dueCount, hasLesson, hasReading, latestSession] =
      await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: { name: true, email: true, image: true },
        }),
        prisma.card.count({
          where: { userId, due: { lte: now } },
        }),
        prisma.userLessonCompletion.findFirst({
          where: { userId },
          select: { id: true },
        }),
        prisma.readingProgress.findFirst({
          where: {
            userId,
            itemId: { notIn: [...HIDDEN_READING_ITEM_IDS] },
            OR: [
              { maxProgressPercentage: { gte: 100 } },
              { progressPercentage: { gte: 100 } },
            ],
          },
          select: { id: true },
        }),
        prisma.weeklyExamSession.findFirst({
          where: { userId },
          orderBy: { generatedAt: "desc" },
          select: { status: true, generatedAt: true, expiresAt: true },
        }),
      ]);

    const user = {
      name: dbUser?.name ?? session.user.name ?? null,
      email: dbUser?.email ?? session.user.email ?? "",
      image: dbUser ? dbUser.image : (session.user.image || null),
    };

    const hasWeeklyExamReady = computeHasWeeklyExamReady({
      hasAnyCompletion: Boolean(hasLesson || hasReading),
      latestSession,
      now,
    });

    return NextResponse.json(
      {
        user,
        initialDueCount: dueCount,
        hasWeeklyExamReady,
      },
      {
        headers: {
          "Cache-Control": "private, max-age=30",
        },
      }
    );
  } catch (error) {
    return handleApiError(error, "Failed to load layout shell");
  }
}
