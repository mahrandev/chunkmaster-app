import { prisma } from "@/lib/prisma";
import { todayString, yesterdayString } from "@/lib/utils";

/**
 * Calculates current and best streaks based on studied dates.
 */
export function calculateStreaks(dates: string[]): { currentStreak: number; bestStreak: number } {
  if (dates.length === 0) return { currentStreak: 0, bestStreak: 0 };

  const uniqueDates = Array.from(new Set(dates)).sort();
  if (uniqueDates.length === 0) return { currentStreak: 0, bestStreak: 0 };

  let bestStreak = 0;
  let tempStreak = 0;
  let prevDate: Date | null = null;

  for (const dateStr of uniqueDates) {
    const [year, month, day] = dateStr.split("-").map(Number);
    const currentDate = new Date(Date.UTC(year, month - 1, day));

    if (!prevDate) {
      tempStreak = 1;
    } else {
      const diffTime = Math.abs(currentDate.getTime() - prevDate.getTime());
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        tempStreak++;
      } else if (diffDays > 1) {
        tempStreak = 1;
      }
    }
    if (tempStreak > bestStreak) {
      bestStreak = tempStreak;
    }
    prevDate = currentDate;
  }

  const todayStr = todayString();
  const yesterdayStr = yesterdayString();
  const dateSet = new Set(uniqueDates);

  let currentStreak = 0;
  if (dateSet.has(todayStr) || dateSet.has(yesterdayStr)) {
    const startFrom = dateSet.has(todayStr) ? new Date() : new Date(Date.now() - 86400000);
    const checkDate = new Date(startFrom.getFullYear(), startFrom.getMonth(), startFrom.getDate());
    while (true) {
      const dateStr = `${checkDate.getFullYear()}-${String(checkDate.getMonth() + 1).padStart(2, "0")}-${String(
        checkDate.getDate()
      ).padStart(2, "0")}`;
      if (dateSet.has(dateStr)) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }
  }

  if (currentStreak > bestStreak) {
    bestStreak = currentStreak;
  }

  return { currentStreak, bestStreak };
}

/**
 * Re-calculates and updates currentStreak and bestStreak fields for a given user in the database.
 * Optional prisma client/transaction can be passed in.
 *
 * Performance optimization:
 * - If forceFullRecalculation is false (default for daily updates), we fetch:
 *   - The user's cached currentStreak and bestStreak.
 *   - The 2 most recent StudyStats for the user with cardsStudied > 0.
 * - This avoids loading hundreds of daily stats from the DB on every single card review.
 * - If forceFullRecalculation is true (used in migration or data resets), we fetch all dates
 *   to recalculate from scratch.
 */
export async function updateUserStreak(
  userId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tx?: any,
  forceFullRecalculation = false
) {
  const client = tx || prisma;

  if (forceFullRecalculation) {
    // Get all dates where this user studied at least 1 card
    const studiedStats = await client.studyStat.findMany({
      where: { userId, cardsStudied: { gt: 0 } },
      select: { date: true },
      orderBy: { date: "asc" },
    });

    const dates = studiedStats.map((s: { date: string }) => s.date);
    const { currentStreak, bestStreak } = calculateStreaks(dates);

    return await client.user.update({
      where: { id: userId },
      data: { currentStreak, bestStreak },
    });
  }

  // O(1) Fast path: fetch cached user streaks and last 2 study dates
  const user = await client.user.findUnique({
    where: { id: userId },
    select: { currentStreak: true, bestStreak: true },
  });

  if (!user) return null;

  const recentStats = await client.studyStat.findMany({
    where: { userId, cardsStudied: { gt: 0 } },
    select: { date: true, cardsStudied: true },
    orderBy: { date: "desc" },
    take: 2,
  });

  const recentDates = recentStats.map((s: { date: string }) => s.date);
  const today = todayString();
  const yesterday = yesterdayString();

  let newCurrentStreak = user.currentStreak;

  if (recentDates.length === 0) {
    newCurrentStreak = 0;
  } else {
    const latestDate = recentDates[0];
    if (latestDate === today) {
      // User studied today
      const todayStat = recentStats[0];
      if (todayStat.cardsStudied === 1) {
        // Today is the first card studied today! Increment the streak.
        const secondLatestDate = recentDates[1];
        if (secondLatestDate === yesterday) {
          // Continued streak from yesterday
          newCurrentStreak = user.currentStreak + 1;
        } else {
          // Streak broke (second latest was not yesterday) or it's the first ever study
          newCurrentStreak = 1;
        }
      } else {
        // Already studied today (cardsStudied > 1), so streak is already updated today.
        // Keep the current streak as is.
      }
    } else if (latestDate === yesterday) {
      // User studied yesterday, but has not studied today yet.
      // So the streak is yesterday's active streak (user.currentStreak).
      // Keep it as is.
    } else {
      // User has not studied today or yesterday. Streak broke.
      newCurrentStreak = 0;
    }
  }

  const newBestStreak = Math.max(newCurrentStreak, user.bestStreak);

  return await client.user.update({
    where: { id: userId },
    data: {
      currentStreak: newCurrentStreak,
      bestStreak: newBestStreak,
    },
  });
}

/**
 * Pure helper computing active streak from already-fetched user streak fields and the latest
 * study date (`YYYY-MM-DD`) with `cardsStudied > 0`. Safe for GET routes (never mutates DB).
 */
export function computeActiveStreakFromStats(
  currentStreak: number,
  bestStreak: number,
  latestStudiedDate: string | null | undefined,
  now: Date = new Date()
): { currentStreak: number; bestStreak: number } {
  if (currentStreak <= 0) {
    return { currentStreak: 0, bestStreak };
  }
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
  const y = new Date(now.getTime() - 86_400_000);
  const yesterday = `${y.getFullYear()}-${String(y.getMonth() + 1).padStart(2, "0")}-${String(
    y.getDate()
  ).padStart(2, "0")}`;
  if (!latestStudiedDate || (latestStudiedDate !== today && latestStudiedDate !== yesterday)) {
    return { currentStreak: 0, bestStreak };
  }
  return { currentStreak, bestStreak };
}

/**
 * Returns the user's active streak, lazily resetting it to 0 in the database if it is broken.
 */
export async function getOrUpdateStreak(
  userId: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  tx?: any
): Promise<{ currentStreak: number; bestStreak: number }> {
  const client = tx || prisma;

  const user = await client.user.findUnique({
    where: { id: userId },
    select: { currentStreak: true, bestStreak: true },
  });

  if (!user) return { currentStreak: 0, bestStreak: 0 };

  if (user.currentStreak > 0) {
    const latestStat = await client.studyStat.findFirst({
      where: { userId, cardsStudied: { gt: 0 } },
      orderBy: { date: "desc" },
    });

    const today = todayString();
    const yesterday = yesterdayString();
    if (!latestStat || (latestStat.date !== today && latestStat.date !== yesterday)) {
      // Return 0 for currentStreak in memory to make this function safe for GET requests.
      // The database value will be updated to 0 when the user performs a write action (e.g. card review or migration).
      return { currentStreak: 0, bestStreak: user.bestStreak };
    }
  }

  return user;
}
