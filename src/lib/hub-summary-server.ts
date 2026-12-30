import { prisma } from "@/lib/prisma";
import { computeActiveStreakFromStats } from "@/lib/streak";
import { getCachedAchievementsList } from "@/lib/cache";
import { getUserAchievementMetrics } from "@/lib/achievements";
import { getWeeklyChallengesSnapshot } from "@/lib/weekly-challenges";
import type {
  CurriculumLevel,
  LevelCompletionSummary,
} from "@/data/curriculum-levels";
import { getUserCompletionSnapshot } from "@/lib/completions";
import { computeCooldownStatus } from "@/lib/placement-scoring";
import type { LevelHubData } from "@/components/hub/level-hub-client";
import { discordConfig } from "@/lib/discord/config";
import type { SyncHint } from "@/lib/discord/sync";

export interface AuthenticatedHubPayload {
  discordLink: SyncHint | null;
  hubData: LevelHubData;
  dbCefrLevel: string | null;
  serverNowIso: string;
  byLevel: Record<CurriculumLevel, LevelCompletionSummary>;
}

export async function getAuthenticatedHubData(
  userId: string
): Promise<AuthenticatedHubPayload> {
  const now = new Date();
  const oneYearAgo = new Date(now);
  oneYearAgo.setDate(oneYearAgo.getDate() - 365);
  const oneYearAgoStr = oneYearAgo.toISOString().split("T")[0];

  const cardCountsPromise =
    typeof prisma.$queryRaw === "function"
      ? prisma
          .$queryRaw<
            Array<{
              totalCards: number;
              dueCards: number;
              vocabStudied: number;
              hardCards: number;
            }>
          >`
            SELECT
              COUNT(*)::int AS "totalCards",
              COUNT(*) FILTER (WHERE "due" <= ${now})::int AS "dueCards",
              COUNT(*) FILTER (WHERE "reps" > 0)::int AS "vocabStudied",
              COUNT(*) FILTER (WHERE "reps" > 0 AND "difficulty" >= 7.0)::int AS "hardCards"
            FROM "Card"
            WHERE "userId" = ${userId}
          `
          .then((rows) => rows[0] ?? { totalCards: 0, dueCards: 0, vocabStudied: 0, hardCards: 0 })
      : Promise.all([
          prisma.card.count({ where: { userId } }),
          prisma.card.count({ where: { userId, due: { lte: now } } }),
          prisma.card.count({ where: { userId, reps: { gt: 0 } } }),
          prisma.card.count({ where: { userId, reps: { gt: 0 }, difficulty: { gte: 7.0 } } }),
        ]).then(([totalCards, dueCards, vocabStudied, hardCards]) => ({
          totalCards,
          dueCards,
          vocabStudied,
          hardCards,
        }));

  // Phase 1: Single parallel batch — eliminates duplicate User, Card, StudyStat, and Completion reads.
  const [
    cardCounts,
    statsRaw,
    currentUser,
    allAchievements,
    userAchievements,
    completionSnapshot,
    latestWeeklySession,
    latestWeeklyAttempt,
    testAttemptsCount,
    hasPerfectTestRow,
  ] = await Promise.all([
    cardCountsPromise,
    prisma.studyStat.findMany({
      where: { userId, date: { gte: oneYearAgoStr } },
      orderBy: { date: "asc" },
      select: { date: true, cardsStudied: true, correctCount: true },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        xp: true,
        name: true,
        image: true,
        cefrLevel: true,
        currentStreak: true,
        bestStreak: true,
        ...(discordConfig()
          ? {
              discordLink: {
                select: {
                  status: true,
                  retryAt: true,
                  leaseUntil: true,
                  unlinkAt: true,
                  appliedLevel: true,
                  failures: true,
                },
              },
            }
          : {}),
      },
    }),
    getCachedAchievementsList(),
    prisma.userAchievement.findMany({
      where: { userId },
      select: { achievementId: true, unlockedAt: true },
    }),
    getUserCompletionSnapshot(userId),
    prisma.weeklyExamSession.findFirst({
      where: { userId },
      orderBy: { generatedAt: "desc" },
      select: {
        id: true,
        status: true,
        attemptId: true,
        generatedAt: true,
        expiresAt: true,
      },
    }),
    prisma.testAttempt.findFirst({
      where: { userId, testType: "WEEKLY_AI_PROGRESS" },
      orderBy: { createdAt: "desc" },
      select: { id: true },
    }),
    prisma.testAttempt.count({ where: { userId } }),
    prisma.testAttempt.findFirst({
      where: { userId, overallScore: { gte: 100 } },
      select: { id: true },
    }),
  ]);

  let latestStudiedDate: string | null = null;
  let maxDailyCards = 0;
  let totalStudied = 0;
  let totalCorrect = 0;
  for (const s of statsRaw) {
    totalStudied += s.cardsStudied;
    totalCorrect += s.correctCount;
    if (s.cardsStudied > maxDailyCards) maxDailyCards = s.cardsStudied;
    if (s.cardsStudied > 0) latestStudiedDate = s.date;
  }

  const streakInfo = computeActiveStreakFromStats(
    currentUser?.currentStreak ?? 0,
    currentUser?.bestStreak ?? 0,
    latestStudiedDate,
    now
  );
  const streak = streakInfo.currentStreak;
  const successRate =
    totalStudied > 0 ? Math.round((totalCorrect / totalStudied) * 100) : 0;

  // Phase 2: Reuse fetched rows so achievements + weekly challenges only fetch missing deltas.
  const [achievementMetrics, weeklyChallenges] = await Promise.all([
    getUserAchievementMetrics(userId, undefined, {
      user: currentUser
        ? {
            currentStreak: currentUser.currentStreak,
            bestStreak: currentUser.bestStreak,
            xp: currentUser.xp,
          }
        : null,
      vocabCount: cardCounts.vocabStudied,
      dueCount: cardCounts.dueCards,
      hardCardsCount: cardCounts.hardCards,
      lessonRows: completionSnapshot.rawLessonRows,
      testCount: testAttemptsCount,
      hasPerfectTest: Boolean(hasPerfectTestRow),
      maxDailyCards,
      journeyActiveCount: completionSnapshot.journeyActiveCount,
    }),
    getWeeklyChallengesSnapshot(userId, now, {
      studyStats: statsRaw,
      completions: completionSnapshot.rawLessonRows,
    }),
  ]);

  const unlockedMap = new Map<string, Date>(
    userAchievements.map((ua) => [ua.achievementId, ua.unlockedAt])
  );

  const achievements = allAchievements.map((ach) => {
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
      currentValue: achievementMetrics[ach.type] ?? 0,
      isUnlocked: Boolean(unlockedAt),
      unlockedAt: unlockedAt || null,
    };
  });

  const { completions, byLevel } = completionSnapshot;

  const hasActiveWeeklySession = Boolean(
    latestWeeklySession &&
      latestWeeklySession.status === "IN_PROGRESS" &&
      now.getTime() < latestWeeklySession.expiresAt.getTime()
  );

  const weeklyCooldown =
    latestWeeklySession && !hasActiveWeeklySession
      ? computeCooldownStatus(latestWeeklySession.generatedAt, 7, now)
      : null;

  return {
    discordLink: (currentUser?.discordLink as SyncHint | null | undefined) ?? null,
    dbCefrLevel: currentUser?.cefrLevel ?? null,
    serverNowIso: now.toISOString(),
    byLevel,
    hubData: {
      totalCards: cardCounts.totalCards,
      dueCards: cardCounts.dueCards,
      streak,
      successRate,
      stats: statsRaw.map((s) => ({
        date: s.date,
        cardsStudied: s.cardsStudied,
        correctCount: s.correctCount,
      })),
      completions,
      achievements,
      weeklyChallenges,
      currentUser: {
        id: userId,
        name: currentUser?.name || null,
        image: currentUser?.image || null,
        cefrLevel: currentUser?.cefrLevel || null,
        xp: currentUser?.xp ?? 0,
      },
      weeklyExam: {
        eligible: completions.length >= 1,
        completedCount: completions.length,
        cooldown: weeklyCooldown,
        lastAttemptId:
          latestWeeklySession?.attemptId ?? latestWeeklyAttempt?.id ?? null,
        activeSessionId: hasActiveWeeklySession
          ? latestWeeklySession!.id
          : null,
      },
    },
  };
}
