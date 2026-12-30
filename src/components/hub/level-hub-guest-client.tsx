"use client";

import React, { useEffect, useMemo, useState } from "react";
import type {
  CompletedItemRecord,
  CurriculumLevel,
} from "@/data/curriculum-levels";
import {
  countEssentialBookCardsFromCategories,
  mergeUserCompletions,
} from "@/lib/completions-merge";
import { useDashboardData } from "@/hooks/use-dashboard-data";
import {
  clampToUnlockedLevel,
  computeEffectiveMaxUnlockedLevel,
  getActiveLevelClient,
  getLevelRank,
  getUnlockedLevelClient,
  setUnlockedLevelClient,
} from "@/lib/active-level";
import {
  LevelHubClient,
  type LevelHubData,
} from "@/components/hub/level-hub-client";

interface LevelHubGuestClientProps {
  initialLevel: CurriculumLevel;
  initialMaxUnlockedLevel?: CurriculumLevel;
}

export function LevelHubGuestClient({
  initialLevel,
  initialMaxUnlockedLevel,
}: LevelHubGuestClientProps) {
  const { data, loading } = useDashboardData({ isGuest: true });
  const [guestCompletions, setGuestCompletions] = useState<
    CompletedItemRecord[]
  >([]);
  const [maxUnlockedLevel, setMaxUnlockedLevel] = useState<CurriculumLevel>(
    initialMaxUnlockedLevel ?? initialLevel
  );
  const [clientLevel, setClientLevel] = useState<CurriculumLevel>(() =>
    clampToUnlockedLevel(initialLevel, initialMaxUnlockedLevel ?? initialLevel)
  );

  useEffect(() => {
    let active = true;
    const savedActive = getActiveLevelClient();
    const savedUnlocked =
      getUnlockedLevelClient() ?? initialMaxUnlockedLevel ?? initialLevel;

    import("@/lib/db/guest-db")
      .then(async ({ getGuestDb }) => {
        const db = getGuestDb();
        const maybeLessonTable = (
          db as unknown as {
            guestLessonCompletions?: {
              toArray: () => Promise<
                Array<{
                  contentType: "VOCAB_UNIT" | "SHADOWING" | "LISTENING";
                  contentId: string;
                  level: CurriculumLevel;
                  score?: number | null;
                  completedAt: string;
                }>
              >;
            };
          }
        ).guestLessonCompletions;

        const maybeJourneyTable = (
          db as unknown as {
            guestJourneyProgress?: {
              toArray: () => Promise<
                Array<{ level: string; progress: number }>
              >;
            };
          }
        ).guestJourneyProgress;

        const maybeCardsTable = (
          db as unknown as {
            guestCards?: {
              toArray: () => Promise<Array<{ category?: string | null }>>;
            };
          }
        ).guestCards;

        const [readingItems, lessonRows, journeyRows, guestCards] =
          await Promise.all([
            db.guestReadingProgress.toArray(),
            maybeLessonTable && typeof maybeLessonTable.toArray === "function"
              ? maybeLessonTable.toArray()
              : Promise.resolve([]),
            maybeJourneyTable && typeof maybeJourneyTable.toArray === "function"
              ? maybeJourneyTable.toArray()
              : Promise.resolve([]),
            maybeCardsTable && typeof maybeCardsTable.toArray === "function"
              ? maybeCardsTable.toArray()
              : Promise.resolve([]),
          ]);

        const { bookCardCounts, cefrCardCounts } =
          countEssentialBookCardsFromCategories(
            guestCards.map((c) => ({ category: c.category }))
          );

        const { completions, byLevel } = mergeUserCompletions(
          lessonRows,
          readingItems,
          {
            journeyProgress: journeyRows,
            bookCardCounts,
            cefrCardCounts,
          }
        );

        const effectiveMax = computeEffectiveMaxUnlockedLevel(
          savedUnlocked,
          byLevel
        );
        if (getLevelRank(effectiveMax) > getLevelRank(savedUnlocked)) {
          setUnlockedLevelClient(effectiveMax);
        }

        const effectiveActive = clampToUnlockedLevel(
          savedActive ?? initialLevel,
          effectiveMax
        );

        if (active) {
          setMaxUnlockedLevel(effectiveMax);
          setClientLevel(effectiveActive);
          setGuestCompletions(completions);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [initialLevel, initialMaxUnlockedLevel]);

  const hubData: LevelHubData = useMemo(
    () => ({
      totalCards: data.totalCards,
      dueCards: data.dueCards,
      streak: data.streak,
      successRate: data.successRate,
      stats: data.stats,
      completions: guestCompletions,
      achievements: [],
      currentUser: {
        id: "guest",
        name: null,
        image: null,
        cefrLevel: null,
      },
      weeklyExam: {
        eligible: false,
        completedCount: guestCompletions.length,
        cooldown: null,
      },
    }),
    [data, guestCompletions]
  );

  if (loading) {
    return (
      <div className="space-y-6 max-w-6xl mx-auto animate-pulse">
        <div className="h-8 bg-muted rounded w-56" />
        <div className="h-36 bg-muted rounded-2xl border border-border/60" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 bg-muted rounded-2xl border border-border/60" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <LevelHubClient
      key={`${maxUnlockedLevel}-${clientLevel}`}
      initialLevel={clientLevel}
      maxUnlockedLevel={maxUnlockedLevel}
      data={hubData}
      isGuest={true}
    />
  );
}
