"use client";

import React, { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import type {
  CurriculumLevel,
  EssentialBookNumber,
} from "@/data/curriculum-levels";
import type { BookUnitSummary } from "@/types/vocabulary";
import {
  clampToUnlockedLevel,
  getActiveLevelClient,
  getUnlockedLevelClient,
  resolveActiveCurriculumLevel,
} from "@/lib/active-level";
import { fetchCourseAccess } from "@/lib/course-access-client-cache";
import { VocabularyClient } from "./vocabulary-client";

interface EssentialBookSummaryMeta {
  num: EssentialBookNumber;
  levelCode: string;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  totalWords: number;
}

interface VocabularyStaticShellProps {
  booksMeta: EssentialBookSummaryMeta[];
  unitsByBook: Record<number, BookUnitSummary[]>;
}

export function VocabularyStaticShell({
  booksMeta,
  unitsByBook,
}: VocabularyStaticShellProps) {
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const isGuest = status !== "authenticated" || !userId;

  const [levelState, setLevelState] = useState<{
    initialLevel: CurriculumLevel;
    hubLevel: CurriculumLevel | null;
    maxUnlockedLevel: CurriculumLevel;
    completedUnitIds: string[];
  }>({
    initialLevel: "A1",
    hubLevel: null,
    maxUnlockedLevel: "B2",
    completedUnitIds: [],
  });

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedLevel = resolveActiveCurriculumLevel(params.get("level"));

    if (isGuest) {
      const timer = window.setTimeout(() => {
        const guestActive = getActiveLevelClient();
        const guestMax = getUnlockedLevelClient() ?? guestActive ?? "A1";
        const hubLevel = requestedLevel
          ? clampToUnlockedLevel(requestedLevel, guestMax)
          : null;
        const initialLevel = hubLevel ?? clampToUnlockedLevel(guestActive, guestMax);
        setLevelState({
          initialLevel,
          hubLevel,
          maxUnlockedLevel: guestMax,
          completedUnitIds: [],
        });
      }, 0);
      return () => window.clearTimeout(timer);
    }

    let active = true;
    void fetchCourseAccess(userId).then((data) => {
      if (!active || !data) return;
      const hubLevel = requestedLevel
        ? clampToUnlockedLevel(requestedLevel, data.maxUnlockedLevel)
        : null;
      setLevelState({
        initialLevel: hubLevel ?? data.activeLevel,
        hubLevel,
        maxUnlockedLevel: data.maxUnlockedLevel,
        completedUnitIds: data.completedVocabUnits,
      });
    });

    return () => {
      active = false;
    };
  }, [isGuest, userId]);

  return (
    <VocabularyClient
      booksMeta={booksMeta}
      unitsByBook={unitsByBook}
      initialLevel={levelState.initialLevel}
      hubLevel={levelState.hubLevel}
      maxUnlockedLevel={levelState.maxUnlockedLevel}
      initialCompletedUnitIds={levelState.completedUnitIds}
      isGuest={isGuest}
    />
  );
}
