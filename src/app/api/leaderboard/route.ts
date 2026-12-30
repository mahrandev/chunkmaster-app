import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/error-handler";
import {
  getCachedWeeklyLeaderboard,
  getCachedAllTimeLeaderboard,
  getCachedWeeklyRank,
  getCachedAllTimeRank,
} from "@/lib/cache";

function leaderboardEntry(user: { id: string; name: string | null; image: string | null; xp: number }) {
  return { id: user.id, name: user.name || "User", image: user.image, streak: user.xp };
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    // Parallelize independent leaderboard & current-user reads
    const [weeklyLeaders, topAllTime, currentUserWeeklyEvent, currentUser] =
      await Promise.all([
        getCachedWeeklyLeaderboard(),
        getCachedAllTimeLeaderboard(),
        prisma.xpEvent.aggregate({
          where: {
            userId,
            createdAt: { gte: sevenDaysAgo },
          },
          _sum: {
            amount: true,
          },
        }),
        prisma.user.findUnique({
          where: { id: userId },
          select: { xp: true },
        }),
      ]);

    const topWeekly = weeklyLeaders.map(leaderboardEntry);

    const currentUserWeeklyXp = currentUserWeeklyEvent._sum.amount ?? 0;
    const currentUserAllTimeXp = currentUser?.xp ?? 0;

    const isUserInTopWeekly = topWeekly.some((u) => u.id === userId);
    const isUserInTopAllTime = topAllTime.some((u) => u.id === userId);

    const [currentUserRankWeekly, currentUserRankAllTime] = await Promise.all([
      !isUserInTopWeekly && currentUserWeeklyXp > 0
        ? getCachedWeeklyRank(currentUserWeeklyXp)
        : Promise.resolve(
            isUserInTopWeekly ? topWeekly.findIndex((u) => u.id === userId) + 1 : null
          ),
      !isUserInTopAllTime && currentUserAllTimeXp > 0
        ? getCachedAllTimeRank(currentUserAllTimeXp)
        : Promise.resolve(
            isUserInTopAllTime ? topAllTime.findIndex((u) => u.id === userId) + 1 : null
          ),
    ]);

    return NextResponse.json(
      {
        currentStreak: {
          top: topWeekly,
          currentUserRank: currentUserRankWeekly,
          currentUserStreak: currentUserWeeklyXp,
        },
        bestStreak: {
          top: topAllTime.map(leaderboardEntry),
          currentUserRank: currentUserRankAllTime,
          currentUserStreak: currentUserAllTimeXp,
        },
      },
      {
        headers: {
          "Cache-Control": "private, max-age=30",
        },
      }
    );
  } catch (error) {
    return handleApiError(error, "Failed to retrieve leaderboard data");
  }
}
