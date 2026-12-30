import { prisma } from "@/lib/prisma";

export type WeeklyChallengeMetric =
  | "reviews"
  | "active_days"
  | "listening"
  | "shadowing"
  | "vocab_units"
  | "high_score";

export interface WeeklyChallengeDef {
  id: string;
  metric: WeeklyChallengeMetric;
  target: number;
  xpReward: number;
  titleEn: string;
  titleAr: string;
}

export interface WeeklyChallengeItem {
  id: string;
  titleEn: string;
  titleAr: string;
  target: number;
  current: number;
  xpReward: number;
  completed: boolean;
  claimed: boolean;
}

export interface WeeklyChallengesSnapshot {
  weekId: string;
  daysRemaining: number;
  items: WeeklyChallengeItem[];
}

export interface IsoWeekBounds {
  weekId: string;
  weekNumber: number;
  weekStart: Date;
  weekStartDateStr: string;
  weekEnd: Date;
  daysRemaining: number;
}

const CONSISTENCY_POOL: readonly WeeklyChallengeDef[] = [
  {
    id: "weekly_reviews_60",
    metric: "reviews",
    target: 60,
    xpReward: 50,
    titleEn: "Review 60 cards",
    titleAr: "راجع 60 بطاقة",
  },
  {
    id: "weekly_active_4d",
    metric: "active_days",
    target: 4,
    xpReward: 60,
    titleEn: "Study 4 days",
    titleAr: "ذاكر 4 أيام",
  },
];

const COURSE_POOL: readonly WeeklyChallengeDef[] = [
  {
    id: "weekly_listening_2",
    metric: "listening",
    target: 2,
    xpReward: 50,
    titleEn: "Complete 2 listening tracks",
    titleAr: "أكمل مسارَين استماع",
  },
  {
    id: "weekly_shadowing_2",
    metric: "shadowing",
    target: 2,
    xpReward: 50,
    titleEn: "Complete 2 shadowing scenes",
    titleAr: "أكمل مشهدَين شادوينج",
  },
  {
    id: "weekly_vocab_2",
    metric: "vocab_units",
    target: 2,
    xpReward: 50,
    titleEn: "Complete 2 vocabulary units",
    titleAr: "أكمل وحدتَين كلمات",
  },
];

const HIGH_SCORE_CHALLENGE: WeeklyChallengeDef = {
  id: "weekly_high_score_2",
  metric: "high_score",
  target: 2,
  xpReward: 75,
  titleEn: "Score 85%+ twice",
  titleAr: "احصل على 85%+ مرتين",
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Pure UTC ISO-8601 week calculation (weeks start Monday 00:00:00.000Z).
 */
export function getIsoWeekBounds(now: Date = new Date()): IsoWeekBounds {
  const utcDay = now.getUTCDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const daysSinceMonday = (utcDay + 6) % 7;

  const weekStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysSinceMonday)
  );
  const weekEnd = new Date(weekStart.getTime() + 7 * MS_PER_DAY);

  // ISO week year & week number via the Thursday of the current week
  const thursday = new Date(weekStart.getTime() + 3 * MS_PER_DAY);
  const isoYear = thursday.getUTCFullYear();
  const jan4 = new Date(Date.UTC(isoYear, 0, 4));
  const jan4DayOffset = (jan4.getUTCDay() + 6) % 7;
  const firstMonday = new Date(jan4.getTime() - jan4DayOffset * MS_PER_DAY);
  const weekNumber = Math.floor((weekStart.getTime() - firstMonday.getTime()) / (7 * MS_PER_DAY)) + 1;

  const weekId = `${isoYear}-W${String(weekNumber).padStart(2, "0")}`;
  const weekStartDateStr = weekStart.toISOString().split("T")[0];
  const daysRemaining = Math.max(1, Math.ceil((weekEnd.getTime() - now.getTime()) / MS_PER_DAY));

  return {
    weekId,
    weekNumber,
    weekStart,
    weekStartDateStr,
    weekEnd,
    daysRemaining,
  };
}

export function getWeeklyChallengesForWeek(weekNumber: number): WeeklyChallengeDef[] {
  const safeWeek = Math.max(0, Math.floor(weekNumber));
  const first = CONSISTENCY_POOL[safeWeek % CONSISTENCY_POOL.length];
  const second = COURSE_POOL[safeWeek % COURSE_POOL.length];
  const third =
    safeWeek % 2 === 0
      ? HIGH_SCORE_CHALLENGE
      : COURSE_POOL[(safeWeek + 1) % COURSE_POOL.length];

  return [first, second, third];
}

export function getWeeklyChallengeDedupeKey(weekId: string, challengeId: string): string {
  return `weekly_challenge:${weekId}:${challengeId}`;
}

export interface PrecomputedWeeklyChallengesInput {
  studyStats?: Array<{ date: string; cardsStudied: number }>;
  completions?: Array<{ contentType: string; score: number | null; completedAt: Date }>;
}

export async function getWeeklyChallengesSnapshot(
  userId: string,
  now: Date = new Date(),
  precomputed?: PrecomputedWeeklyChallengesInput
): Promise<WeeklyChallengesSnapshot> {
  const { weekId, weekNumber, weekStart, weekStartDateStr, daysRemaining } = getIsoWeekBounds(now);
  const defs = getWeeklyChallengesForWeek(weekNumber);
  const dedupeKeys = defs.map((d) => getWeeklyChallengeDedupeKey(weekId, d.id));

  const [studyStats, completions, claimedEvents] = await Promise.all([
    precomputed?.studyStats !== undefined
      ? Promise.resolve(precomputed.studyStats.filter((s) => s.date >= weekStartDateStr))
      : prisma.studyStat.findMany({
          where: { userId, date: { gte: weekStartDateStr } },
          select: { cardsStudied: true },
        }),
    precomputed?.completions !== undefined
      ? Promise.resolve(precomputed.completions.filter((c) => c.completedAt >= weekStart))
      : prisma.userLessonCompletion.findMany({
          where: { userId, completedAt: { gte: weekStart } },
          select: { contentType: true, score: true },
        }),
    prisma.xpEvent.findMany({
      where: { userId, dedupeKey: { in: dedupeKeys } },
      select: { dedupeKey: true },
    }),
  ]);

  const metrics: Record<WeeklyChallengeMetric, number> = {
    reviews: studyStats.reduce((sum, s) => sum + s.cardsStudied, 0),
    active_days: studyStats.filter((s) => s.cardsStudied > 0).length,
    listening: completions.filter((c) => c.contentType === "LISTENING").length,
    shadowing: completions.filter((c) => c.contentType === "SHADOWING").length,
    vocab_units: completions.filter((c) => c.contentType === "VOCAB_UNIT").length,
    high_score: completions.filter((c) => typeof c.score === "number" && c.score >= 85).length,
  };

  const claimedSet = new Set(
    claimedEvents
      .map((e) => e.dedupeKey)
      .filter((k): k is string => typeof k === "string")
  );

  const items: WeeklyChallengeItem[] = defs.map((def) => {
    const current = metrics[def.metric] ?? 0;
    const dedupeKey = getWeeklyChallengeDedupeKey(weekId, def.id);
    return {
      id: def.id,
      titleEn: def.titleEn,
      titleAr: def.titleAr,
      target: def.target,
      current,
      xpReward: def.xpReward,
      completed: current >= def.target,
      claimed: claimedSet.has(dedupeKey),
    };
  });

  return {
    weekId,
    daysRemaining,
    items,
  };
}
