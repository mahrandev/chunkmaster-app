import { prisma } from "@/lib/prisma";
import { awardXP } from "@/lib/xp";
import { getAchievementXpReward } from "@/data/achievements-catalog";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import type { Prisma } from "@prisma/client";

const SPECIALIZED_CATEGORIES = SPECIALIZED_BOOKS.map((book) => book.categoryName);

async function countJourneyActivity(
  client: Prisma.TransactionClient | typeof prisma,
  userId: string
): Promise<number> {
  const [legacyCount, careerUnitCount, careerCardCount] = await Promise.all([
    typeof client.journeyProgress?.count === "function"
      ? client.journeyProgress.count({ where: { userId, progress: { gt: 0 } } })
      : Promise.resolve(0),
    typeof client.userLessonCompletion?.count === "function"
      ? client.userLessonCompletion.count({
          where: { userId, contentType: "CAREER_UNIT" },
        })
      : Promise.resolve(0),
    typeof client.card?.count === "function"
      ? client.card.count({
          where: { userId, category: { in: SPECIALIZED_CATEGORIES } },
        })
      : Promise.resolve(0),
  ]);
  return legacyCount + careerUnitCount + careerCardCount;
}

export interface AchievementDetails {
  id: string;
  key: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  icon: string;
  type: string;
  targetValue: number;
  xpAwarded?: number;
}

type Metric = () => Promise<number>;

const COURSE_CONTENT_TYPES = ["VOCAB_UNIT", "LISTENING", "SHADOWING", "READING"] as const;

export interface PrecomputedAchievementMetricsInput {
  user?: { currentStreak: number; bestStreak: number; xp: number } | null;
  vocabCount?: number;
  dueCount?: number;
  hardCardsCount?: number;
  reviewsCount?: number;
  lessonRows?: Array<{ contentType: string; score: number | null }>;
  testCount?: number;
  hasPerfectTest?: boolean;
  maxDailyCards?: number;
  journeyActiveCount?: number;
}

/**
 * Fetches a lightweight snapshot of every achievement metric for a user in a single
 * parallel batch so the UI can show live progress bars on locked achievements.
 * Callers that already fetched user, card counts, study stats, or lesson completions
 * may pass `precomputed` to eliminate redundant SQL queries.
 */
export async function getUserAchievementMetrics(
  userId: string,
  tx?: Prisma.TransactionClient,
  precomputed?: PrecomputedAchievementMetricsInput
): Promise<Record<string, number>> {
  const client = tx || prisma;
  const now = new Date();
  const hasLessonRows = precomputed?.lessonRows !== undefined;
  const needsCounts =
    precomputed?.user === undefined ||
    precomputed?.vocabCount === undefined ||
    precomputed?.dueCount === undefined ||
    precomputed?.hardCardsCount === undefined;

  const [
    user,
    vocabCount,
    dueCount,
    hardCardsCount,
    reviewsCount,
    completionsByType,
    highScoreCount,
    perfectLesson,
    testCount,
    perfectTest,
    maxDailyStat,
    journeyCount,
  ] = await Promise.all([
    precomputed?.user !== undefined
      ? Promise.resolve(precomputed.user)
      : client.user.findUnique({
          where: { id: userId },
          select: { currentStreak: true, bestStreak: true, xp: true },
        }),
    precomputed?.vocabCount !== undefined
      ? Promise.resolve(precomputed.vocabCount)
      : client.card.count({ where: { userId, reps: { gt: 0 } } }),
    precomputed?.dueCount !== undefined
      ? Promise.resolve(precomputed.dueCount)
      : client.card.count({ where: { userId, due: { lte: now } } }),
    precomputed?.hardCardsCount !== undefined
      ? Promise.resolve(precomputed.hardCardsCount)
      : client.card.count({ where: { userId, reps: { gt: 0 }, difficulty: { gte: 7.0 } } }),
    precomputed?.reviewsCount !== undefined
      ? Promise.resolve(precomputed.reviewsCount)
      : client.reviewLog.count({ where: { userId } }),
    hasLessonRows
      ? Promise.resolve(null)
      : client.userLessonCompletion.groupBy({
          by: ["contentType"],
          where: { userId, contentType: { in: [...COURSE_CONTENT_TYPES] } },
          _count: { _all: true },
        }),
    hasLessonRows
      ? Promise.resolve(0)
      : client.userLessonCompletion.count({ where: { userId, score: { gte: 90 } } }),
    hasLessonRows
      ? Promise.resolve(null)
      : client.userLessonCompletion.findFirst({
          where: { userId, score: { gte: 100 } },
          select: { id: true },
        }),
    precomputed?.testCount !== undefined
      ? Promise.resolve(precomputed.testCount)
      : client.testAttempt.count({ where: { userId } }),
    precomputed?.hasPerfectTest !== undefined
      ? Promise.resolve(precomputed.hasPerfectTest ? { id: "precomputed" } : null)
      : client.testAttempt.findFirst({
          where: { userId, overallScore: { gte: 100 } },
          select: { id: true },
        }),
    precomputed?.maxDailyCards !== undefined
      ? Promise.resolve({ _max: { cardsStudied: precomputed.maxDailyCards } })
      : client.studyStat.aggregate({
          where: { userId },
          _max: { cardsStudied: true },
        }),
    precomputed?.journeyActiveCount !== undefined
      ? Promise.resolve(precomputed.journeyActiveCount)
      : countJourneyActivity(client, userId),
  ]);

  void needsCounts;

  const countsMap = new Map<string, number>();
  let computedHighScore = highScoreCount;
  let hasPerfectLesson = Boolean(perfectLesson);

  if (hasLessonRows && precomputed?.lessonRows) {
    const courseSet = new Set<string>(COURSE_CONTENT_TYPES);
    computedHighScore = 0;
    hasPerfectLesson = false;
    for (const row of precomputed.lessonRows) {
      if (courseSet.has(row.contentType)) {
        countsMap.set(row.contentType, (countsMap.get(row.contentType) ?? 0) + 1);
      }
      if (typeof row.score === "number") {
        if (row.score >= 90) computedHighScore += 1;
        if (row.score >= 100) hasPerfectLesson = true;
      }
    }
  } else if (completionsByType) {
    for (const row of completionsByType) {
      countsMap.set(row.contentType, row._count._all);
    }
  }

  return {
    STREAK: user ? Math.max(user.currentStreak, user.bestStreak) : 0,
    XP: user?.xp ?? 0,
    VOCAB: vocabCount,
    DIFFICULT: hardCardsCount,
    REVIEWS: reviewsCount,
    VOCAB_UNIT: countsMap.get("VOCAB_UNIT") ?? 0,
    LISTENING: countsMap.get("LISTENING") ?? 0,
    SHADOWING: countsMap.get("SHADOWING") ?? 0,
    READING: countsMap.get("READING") ?? 0,
    EXPLORER: countsMap.size,
    HIGH_SCORE: computedHighScore,
    TEST: testCount,
    INBOX_ZERO: vocabCount >= 10 && dueCount === 0 ? 1 : 0,
    PERFECT_SCORE: hasPerfectLesson || perfectTest ? 1 : 0,
    DAILY_CARDS: maxDailyStat._max.cardsStudied ?? 0,
    JOURNEY: journeyCount,
  };
}

/**
 * Checks if the user qualifies for any new achievements, unlocks them, and awards
 * tier-based XP idempotently via `awardXP` (`dedupeKey: achievement:<key>`).
 * Returns the list of newly unlocked achievements.
 *
 * Metrics are computed lazily: only the achievement types that still have a locked
 * entry trigger a database query, and each metric is evaluated at most once.
 */
export async function checkAndUnlockAchievements(
  userId: string,
  tx?: Prisma.TransactionClient
): Promise<AchievementDetails[]> {
  const client = tx || prisma;

  const user = await client.user.findUnique({
    where: { id: userId },
    select: { currentStreak: true, bestStreak: true, xp: true },
  });

  if (!user) {
    return [];
  }

  const [alreadyUnlocked, allAchievements] = await Promise.all([
    client.userAchievement.findMany({ where: { userId }, select: { achievementId: true } }),
    client.achievement.findMany(),
  ]);
  const alreadyUnlockedIds = new Set(alreadyUnlocked.map((a: { achievementId: string }) => a.achievementId));

  const countCompletions = (contentType: string) => () =>
    client.userLessonCompletion.count({ where: { userId, contentType } });

  const metricCache = new Map<string, Promise<number>>();

  const metricFactories: Record<string, Metric> = {
    STREAK: async () => Math.max(user.currentStreak, user.bestStreak),
    XP: async () => user.xp,
    VOCAB: () => client.card.count({ where: { userId, reps: { gt: 0 } } }),
    DIFFICULT: () =>
      client.card.count({ where: { userId, reps: { gt: 0 }, difficulty: { gte: 7.0 } } }),
    REVIEWS: () => client.reviewLog.count({ where: { userId } }),
    VOCAB_UNIT: countCompletions("VOCAB_UNIT"),
    LISTENING: countCompletions("LISTENING"),
    SHADOWING: countCompletions("SHADOWING"),
    READING: countCompletions("READING"),
    TEST: () => client.testAttempt.count({ where: { userId } }),
    HIGH_SCORE: () =>
      client.userLessonCompletion.count({ where: { userId, score: { gte: 90 } } }),
    EXPLORER: async () => {
      const rows = await client.userLessonCompletion.findMany({
        where: { userId, contentType: { in: [...COURSE_CONTENT_TYPES] } },
        distinct: ["contentType"],
        select: { contentType: true },
      });
      return rows.length;
    },
    INBOX_ZERO: async () => {
      const [vocabCount, dueCount] = await Promise.all([
        getMetric("VOCAB"),
        client.card.count({ where: { userId, due: { lte: new Date() } } }),
      ]);
      return vocabCount >= 10 && dueCount === 0 ? 1 : 0;
    },
    PERFECT_SCORE: async () => {
      const [perfectLesson, perfectTest] = await Promise.all([
        client.userLessonCompletion.findFirst({
          where: { userId, score: { gte: 100 } },
          select: { id: true },
        }),
        client.testAttempt.findFirst({
          where: { userId, overallScore: { gte: 100 } },
          select: { id: true },
        }),
      ]);
      return perfectLesson || perfectTest ? 1 : 0;
    },
    DAILY_CARDS: async () => {
      const agg = await client.studyStat.aggregate({
        where: { userId },
        _max: { cardsStudied: true },
      });
      return agg._max.cardsStudied ?? 0;
    },
    JOURNEY: () => countJourneyActivity(client, userId),
  };

  const getMetric = (type: string): Promise<number> => {
    const factory = metricFactories[type];
    if (!factory) return Promise.resolve(0);
    let cached = metricCache.get(type);
    if (!cached) {
      cached = factory();
      metricCache.set(type, cached);
    }
    return cached;
  };

  const newlyUnlocked: AchievementDetails[] = [];

  for (const achievement of allAchievements) {
    if (alreadyUnlockedIds.has(achievement.id)) {
      continue;
    }

    const value = await getMetric(achievement.type);
    if (value < achievement.targetValue) {
      continue;
    }

    // Use upsert to prevent race condition/double-insert errors in rapid requests
    await client.userAchievement.upsert({
      where: {
        userId_achievementId: {
          userId,
          achievementId: achievement.id,
        },
      },
      update: {},
      create: {
        userId,
        achievementId: achievement.id,
      },
    });

    const xpReward = getAchievementXpReward(achievement.key);
    const xpResult = await awardXP(
      userId,
      xpReward,
      `Achievement unlocked: ${achievement.key}`,
      tx,
      {
        sourceType: "ACHIEVEMENT",
        sourceId: achievement.id,
        dedupeKey: `achievement:${achievement.key}`,
      }
    );

    newlyUnlocked.push({ ...achievement, xpAwarded: xpResult.amount });
  }

  return newlyUnlocked;
}
