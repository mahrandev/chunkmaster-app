"use client";

import React, { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import {
  clampToUnlockedLevel,
  getActiveLevelClient,
  getUnlockedLevelClient,
  resolveActiveCurriculumLevel,
} from "@/lib/active-level";
import { fetchCourseAccess } from "@/lib/course-access-client-cache";
import { ListeningGalleryClient } from "./listening-gallery-client";

export function ListeningStaticShell() {
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const isGuest = status !== "authenticated" || !userId;

  const [state, setState] = useState<{
    initialLevel: CurriculumLevel;
    hubLevel: CurriculumLevel | null;
    maxUnlockedLevel: CurriculumLevel;
    completedIds: string[];
  }>({
    initialLevel: "A1",
    hubLevel: null,
    maxUnlockedLevel: "B2",
    completedIds: [],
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
          completedIds: [],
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
        completedIds: data.completedListeningIds,
      });
    });

    return () => {
      active = false;
    };
  }, [isGuest, userId]);

  return (
    <ListeningGalleryClient
      initialLevel={state.initialLevel}
      hubLevel={state.hubLevel}
      maxUnlockedLevel={state.maxUnlockedLevel}
      initialCompletedIds={state.completedIds}
      isGuest={isGuest}
    />
  );
}
