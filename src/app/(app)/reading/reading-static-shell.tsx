"use client";

import React, { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import type { ReadingItemMetadata } from "@/types";
import {
  clampToUnlockedLevel,
  getActiveLevelClient,
  getUnlockedLevelClient,
  resolveActiveCurriculumLevel,
} from "@/lib/active-level";
import {
  fetchCourseAccess,
  type CourseAccessProgressItem,
} from "@/lib/course-access-client-cache";
import { ReadingClient } from "./reading-client";

interface ReadingStaticShellProps {
  books: ReadingItemMetadata[];
}

export function ReadingStaticShell({ books }: ReadingStaticShellProps) {
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const isGuest = status !== "authenticated" || !userId;

  const [state, setState] = useState<{
    initialLevel: CurriculumLevel;
    hubLevel: CurriculumLevel | null;
    maxUnlockedLevel: CurriculumLevel;
    progress: CourseAccessProgressItem[];
  }>({
    initialLevel: "A1",
    hubLevel: null,
    maxUnlockedLevel: "B2",
    progress: [],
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
        setState({
          initialLevel: hubLevel ?? clampToUnlockedLevel(guestActive, guestMax),
          hubLevel,
          maxUnlockedLevel: guestMax,
          progress: [],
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
      setState({
        initialLevel: hubLevel ?? data.activeLevel,
        hubLevel,
        maxUnlockedLevel: data.maxUnlockedLevel,
        progress: data.readingProgress,
      });
    });

    return () => {
      active = false;
    };
  }, [isGuest, userId]);

  return (
    <ReadingClient
      books={books}
      initialProgress={state.progress}
      isGuest={isGuest}
      initialLevel={state.initialLevel}
      hubLevel={state.hubLevel}
      maxUnlockedLevel={state.maxUnlockedLevel}
    />
  );
}
