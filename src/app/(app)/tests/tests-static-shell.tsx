"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import type { TrackExamMeta } from "@/lib/track-exam-loader";
import {
  getPlacementCooldownStatus,
  type PlacementCooldownStatus,
} from "@/lib/placement-scoring";
import type {
  WeeklyExamAttemptSummary,
  WeeklyExamStatusPayload,
} from "@/lib/weekly-exam-types";
import {
  TestsClient,
  type SerializedTestAttempt,
  type TestsHubTab,
  type TrackAttemptSummary,
} from "./tests-client";

const VALID_TABS = new Set<TestsHubTab>([
  "weekly-ai",
  "placement",
  "books",
  "specialized",
]);

interface TestsHubStatusPayload {
  cefrLevel: string | null;
  cefrUpdatedAt: string | null;
  cooldown: PlacementCooldownStatus;
  attempts: SerializedTestAttempt[];
  trackSummaries: Record<string, TrackAttemptSummary>;
  weeklyStatus: WeeklyExamStatusPayload | null;
  weeklyAttempts: WeeklyExamAttemptSummary[];
  serverNowIso: string;
}

interface TestsStaticShellProps {
  trackMetas: TrackExamMeta[];
}

export function TestsStaticShell({ trackMetas }: TestsStaticShellProps) {
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const isAuthenticated = status === "authenticated" && Boolean(userId);

  const [queryState, setQueryState] = useState<{
    selectedTrack: string | null;
    tab: TestsHubTab | null;
  }>({ selectedTrack: null, tab: null });

  const [hubStatus, setHubStatus] = useState<TestsHubStatusPayload | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      const rawTrack = params.get("track");
      const rawTab = params.get("tab");
      const selectedTrack =
        rawTrack && trackMetas.some((m) => m.trackKey === rawTrack)
          ? rawTrack
          : null;
      const tab =
        rawTab && VALID_TABS.has(rawTab as TestsHubTab)
          ? (rawTab as TestsHubTab)
          : null;
      setQueryState({ selectedTrack, tab });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [trackMetas]);

  useEffect(() => {
    if (!isAuthenticated || !userId) return;

    let active = true;
    void fetch("/api/tests/hub-status", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as TestsHubStatusPayload;
      })
      .then((json) => {
        if (active && json) setHubStatus(json);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isAuthenticated, userId]);

  const fallbackCooldown = useMemo(() => getPlacementCooldownStatus(null), []);

  if (isAuthenticated && hubStatus) {
    return (
      <TestsClient
        key={`auth:${userId}:${hubStatus.serverNowIso}`}
        isGuest={false}
        initialCefrLevel={hubStatus.cefrLevel}
        initialCefrUpdatedAt={hubStatus.cefrUpdatedAt}
        initialCooldown={hubStatus.cooldown}
        initialAttempts={hubStatus.attempts}
        trackMetas={trackMetas}
        initialTrackSummaries={hubStatus.trackSummaries}
        initialSelectedTrack={queryState.selectedTrack}
        initialTab={queryState.tab}
        initialWeeklyStatus={hubStatus.weeklyStatus}
        initialWeeklyAttempts={hubStatus.weeklyAttempts}
        serverNowIso={hubStatus.serverNowIso}
      />
    );
  }

  return (
    <TestsClient
      key={`guest:${queryState.tab ?? ""}:${queryState.selectedTrack ?? ""}`}
      isGuest={true}
      initialCefrLevel={null}
      initialCefrUpdatedAt={null}
      initialCooldown={fallbackCooldown}
      initialAttempts={[]}
      trackMetas={trackMetas}
      initialTrackSummaries={{}}
      initialSelectedTrack={queryState.selectedTrack}
      initialTab={queryState.tab}
      initialWeeklyStatus={null}
      initialWeeklyAttempts={[]}
    />
  );
}
