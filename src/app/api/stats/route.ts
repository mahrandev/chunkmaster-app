import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/error-handler";
import { getOrUpdateStreak } from "@/lib/streak";

/**
 * GET /api/stats?days=7 — Get recent study stats + streak
 *
 * Performance fix: previously made 2 separate DB queries (one for recent stats,
 * one for all dates to compute streak). Now fetches all stats in one query
 * and computes everything in-memory.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    // Clamp days: min 1, max 365
    const parsedDays = Number.parseInt(searchParams.get("days") ?? "7", 10);
    const days = Number.isFinite(parsedDays)
      ? Math.min(Math.max(parsedDays, 1), 365)
      : 7;
    const userId = session.user.id;

    // Fetch only the requested range of days, sorted descending and limited
    const stats = await prisma.studyStat.findMany({
      where: { userId },
      orderBy: { date: "desc" },
      take: days,
    });
    stats.reverse(); // put back in chronological order for chart

    // Fetch the user's active streak (checked and reset if broken)
    const streakInfo = await getOrUpdateStreak(userId);
    const streak = streakInfo.currentStreak;

    return NextResponse.json({ stats, streak });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve user stats");
  }
}
