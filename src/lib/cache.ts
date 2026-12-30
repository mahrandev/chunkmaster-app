import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { unstable_cache } from "next/cache";

type Leader = { id: string; name: string | null; image: string | null; xp: number };

// Strip large inline images in Postgres, before transport and shared caching.
const leaderFields = Prisma.sql`
  u.id, u.name, CASE WHEN u.image LIKE 'data:%' AND length(u.image) > 2048
    THEN NULL ELSE u.image END AS image
`;
const leaderboardPolicy = { tags: ["leaderboard"], revalidate: 60 };

export const getCachedWeeklyLeaderboard = unstable_cache(
  async () => {
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    return prisma.$queryRaw<Leader[]>`
      WITH weekly AS (
        SELECT "userId", sum(amount)::float8 AS xp FROM "XpEvent"
        WHERE "createdAt" >= ${since} AND amount > 0
        GROUP BY "userId" ORDER BY xp DESC, "userId" LIMIT 5
      )
      SELECT ${leaderFields}, weekly.xp FROM weekly JOIN "User" u ON u.id = weekly."userId"
      ORDER BY weekly.xp DESC, u.id
    `;
  },
  ["weekly-leaders-v2"],
  leaderboardPolicy
);

export const getCachedAllTimeLeaderboard = unstable_cache(
  async () => prisma.$queryRaw<Leader[]>`
    SELECT ${leaderFields}, u.xp FROM "User" u WHERE u.xp > 0
    ORDER BY u.xp DESC, u."createdAt", u.id LIMIT 5
  `,
  ["all-time-leaders-v2"],
  leaderboardPolicy
);

// 3. Cache static system achievements (revalidate: 1 hour)
export const getCachedAchievementsList = unstable_cache(
  async () => {
    return await prisma.achievement.findMany({
      orderBy: { targetValue: "asc" },
    });
  },
  ["static-achievements-list-v3"],
  { revalidate: 3600 }
);

// Ranks share the same refresh policy as the two public top lists.
export const getCachedWeeklyRank = unstable_cache(
  async (xpThreshold: number) => {
    if (xpThreshold <= 0) return 0;
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const weeklyRankQueryResult = await prisma.$queryRaw<Array<{ count: number }>>`
      SELECT COUNT(*)::int as count FROM (
        SELECT "userId"
        FROM "XpEvent"
        WHERE "createdAt" >= ${sevenDaysAgo}
        GROUP BY "userId"
        HAVING SUM("amount") > ${xpThreshold}
      ) as higher_users
    `;
    return (weeklyRankQueryResult[0]?.count ?? 0) + 1;
  },
  ["weekly-rank-count"],
  leaderboardPolicy
);

export const getCachedAllTimeRank = unstable_cache(
  async (xpThreshold: number) => {
    if (xpThreshold <= 0) return 0;
    const count = await prisma.user.count({
      where: { xp: { gt: xpThreshold } }
    });
    return count + 1;
  },
  ["all-time-rank-count"],
  leaderboardPolicy
);
