import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/error-handler";
import { getCachedAchievementsList } from "@/lib/cache";
import { getUserAchievementMetrics } from "@/lib/achievements";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Fetch static achievements list, user's unlocked entries, and live progress metrics in parallel
    const [allAchievements, userAchievements, metrics] = await Promise.all([
      getCachedAchievementsList(),
      prisma.userAchievement.findMany({
        where: { userId },
        select: { achievementId: true, unlockedAt: true },
      }),
      getUserAchievementMetrics(userId),
    ]);

    const unlockedMap = new Map<string, Date>(
      userAchievements.map((ua) => [ua.achievementId, ua.unlockedAt])
    );

    const formatted = allAchievements.map((ach) => {
      const unlockedAt = unlockedMap.get(ach.id);
      return {
        id: ach.id,
        key: ach.key,
        nameEn: ach.nameEn,
        nameAr: ach.nameAr,
        descriptionEn: ach.descriptionEn,
        descriptionAr: ach.descriptionAr,
        icon: ach.icon,
        type: ach.type,
        targetValue: ach.targetValue,
        currentValue: metrics[ach.type] ?? 0,
        isUnlocked: !!unlockedAt,
        unlockedAt: unlockedAt || null,
      };
    });

    return NextResponse.json({ achievements: formatted });
  } catch (error) {
    return handleApiError(error, "Failed to fetch achievements");
  }
}
