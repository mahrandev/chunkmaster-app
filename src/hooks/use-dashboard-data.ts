import { useState, useEffect, useMemo } from "react";
import { getGreeting, getLast7Days } from "@/lib/date-utils";
import { useTranslation } from "@/hooks/use-translation";

export interface DashboardData {
  totalCards: number;
  dueCards: number;
  streak: number;
  successRate: number;
  stats: { date: string; cardsStudied: number; correctCount: number }[];
  categories: { name: string; count: number }[];
}

interface UseDashboardDataOptions {
  serverData?: DashboardData;
  userName?: string | null;
  isGuest?: boolean;
}

export function useDashboardData({
  serverData,
  userName,
  isGuest = false,
}: UseDashboardDataOptions) {
  const { t } = useTranslation();
  const [data, setData] = useState<DashboardData>(
    serverData || {
      totalCards: 0,
      dueCards: 0,
      streak: 0,
      successRate: 0,
      stats: [],
      categories: [],
    }
  );
  const [loading, setLoading] = useState(!serverData);

  useEffect(() => {
    if (!isGuest && serverData) {
      return;
    }

    async function loadData() {
      try {
        const { getGuestDb } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        const now = new Date();

        const [allCards, allStats] = await Promise.all([
          db.guestCards.toArray(),
          db.guestStats.toArray(),
        ]);

        const dueCards = allCards.filter(
          (c) => new Date(c.due) <= now
        ).length;

        // Category breakdown
        const catMap = new Map<string, number>();
        for (const card of allCards) {
          if (card.category) {
            catMap.set(card.category, (catMap.get(card.category) ?? 0) + 1);
          }
        }
        const categories = Array.from(catMap.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([name, count]) => ({ name, count }));

        // Stats (last 365 days)
        const oneYearAgo = new Date();
        oneYearAgo.setDate(oneYearAgo.getDate() - 365);
        const oneYearAgoStr = oneYearAgo.toISOString().split("T")[0];

        const statsLastYear = allStats
          .filter((s) => s.date >= oneYearAgoStr)
          .sort((a, b) => a.date.localeCompare(b.date));

        // Streak calculation
        const dateSet = new Set(
          allStats.filter((s) => s.cardsStudied > 0).map((s) => s.date)
        );
        const todayStr = now.toISOString().split("T")[0];
        const yesterdayStr = new Date(Date.now() - 86400000)
          .toISOString()
          .split("T")[0];
        let streak = 0;
        if (dateSet.has(todayStr) || dateSet.has(yesterdayStr)) {
          const start = dateSet.has(todayStr) ? new Date() : new Date(Date.now() - 86400000);
          const check = new Date(start.getFullYear(), start.getMonth(), start.getDate());
          while (true) {
            const ds = check.toISOString().split("T")[0];
            if (dateSet.has(ds)) {
              streak++;
              check.setDate(check.getDate() - 1);
            } else break;
          }
        }

        // Success rate
        const totalStudied = allStats.reduce((s, r) => s + r.cardsStudied, 0);
        const totalCorrect = allStats.reduce((s, r) => s + r.correctCount, 0);
        const successRate =
          totalStudied > 0 ? Math.round((totalCorrect / totalStudied) * 100) : 0;

        setData({
          totalCards: allCards.length,
          dueCards,
          streak,
          successRate,
          stats: statsLastYear,
          categories,
        });
      } catch (err) {
        console.error("Failed to load dashboard guest data:", err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [isGuest, serverData]);

  const greeting = useMemo(() => getGreeting(t), [t]);
  const name = useMemo(() => userName?.split(" ")[0] ?? "Learner", [userName]);
  const chartData = useMemo(() => getLast7Days(data.stats, t), [data.stats, t]);
  const maxStudied = useMemo(() => Math.max(...chartData.map((d) => d.cardsStudied), 1), [chartData]);

  return {
    data,
    loading,
    greeting,
    name,
    chartData,
    maxStudied,
  };
}
