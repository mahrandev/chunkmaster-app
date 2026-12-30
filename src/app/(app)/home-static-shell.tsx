"use client";

import React, { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import {
  clampToUnlockedLevel,
  getActiveLevelClient,
  getUnlockedLevelClient,
} from "@/lib/active-level";
import { EntryGate } from "@/components/hub/entry-gate";
import {
  LevelHubClient,
  type LevelHubData,
} from "@/components/hub/level-hub-client";
import { LevelHubGuestClient } from "@/components/hub/level-hub-guest-client";
import { SpeakingLink, SyncPractice } from "@/components/discord/practice";

interface HubSummaryPayload {
  showEntryGate: boolean;
  initialLevel: CurriculumLevel;
  maxUnlockedLevel: CurriculumLevel;
  hubData: LevelHubData;
  serverNowIso: string;
  showSpeakingLink: boolean;
  showSyncPractice: boolean;
}

const HUB_CACHE_PREFIX = "cm_hub_summary:";
const HUB_CACHE_TTL_MS = 60_000;
const hubMemoryCache = new Map<
  string,
  { data: HubSummaryPayload; expiresAt: number }
>();
let hubInflight: { userId: string; promise: Promise<HubSummaryPayload | null> } | null = null;

function readHubCache(userId: string): HubSummaryPayload | null {
  const mem = hubMemoryCache.get(userId);
  if (mem && Date.now() < mem.expiresAt) return mem.data;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`${HUB_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      data?: HubSummaryPayload;
      expiresAt?: number;
    } | null;
    if (!parsed?.data || typeof parsed.expiresAt !== "number" || Date.now() >= parsed.expiresAt) {
      window.sessionStorage.removeItem(`${HUB_CACHE_PREFIX}${userId}`);
      return null;
    }
    hubMemoryCache.set(userId, { data: parsed.data, expiresAt: parsed.expiresAt });
    return parsed.data;
  } catch {
    return null;
  }
}

function writeHubCache(userId: string, data: HubSummaryPayload): void {
  const entry = { data, expiresAt: Date.now() + HUB_CACHE_TTL_MS };
  hubMemoryCache.set(userId, entry);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`${HUB_CACHE_PREFIX}${userId}`, JSON.stringify(entry));
  } catch {}
}

async function fetchHubSummary(userId: string): Promise<HubSummaryPayload | null> {
  const cached = readHubCache(userId);
  if (cached) return cached;
  if (hubInflight?.userId === userId) return hubInflight.promise;

  const promise = fetch("/api/hub-summary", { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json()) as HubSummaryPayload;
      if (!json || typeof json !== "object") return null;
      writeHubCache(userId, json);
      return json;
    })
    .catch(() => null)
    .finally(() => {
      if (hubInflight?.userId === userId && hubInflight.promise === promise) {
        hubInflight = null;
      }
    });

  hubInflight = { userId, promise };
  return promise;
}

export function HomeStaticShell() {
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const isAuthenticated = status === "authenticated" && Boolean(userId);

  const [guestLevels, setGuestLevels] = useState<{
    chosen: boolean;
    initialLevel: CurriculumLevel;
    maxUnlocked: CurriculumLevel;
  } | null>(null);

  const [authPayload, setAuthPayload] = useState<HubSummaryPayload | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    if (isAuthenticated) return;
    const timer = window.setTimeout(() => {
      const cookieLevel = getActiveLevelClient();
      const cookieUnlocked = getUnlockedLevelClient();
      const maxUnlocked = cookieUnlocked ?? cookieLevel ?? "A1";
      const initialLevel = cookieLevel
        ? clampToUnlockedLevel(cookieLevel, maxUnlocked)
        : maxUnlocked;
      setGuestLevels({
        chosen: Boolean(cookieLevel || cookieUnlocked),
        initialLevel,
        maxUnlocked,
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated || !userId) return;
    let active = true;
    const timer = window.setTimeout(() => {
      const cached = readHubCache(userId);
      if (cached) {
        if (active) setAuthPayload(cached);
        return;
      }
      if (active) setAuthLoading(true);
      void fetchHubSummary(userId)
        .then((data) => {
          if (active && data) {
            setAuthPayload(data);
          }
        })
        .finally(() => {
          if (active) setAuthLoading(false);
        });
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [isAuthenticated, userId]);

  if (isAuthenticated) {
    if (!authPayload) {
      return (
        <div
          className="max-w-6xl mx-auto px-4 py-8 space-y-6"
          aria-busy={authLoading}
        >
          <div className="h-32 rounded-3xl bg-muted/60 animate-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="h-44 rounded-2xl bg-muted/60 animate-pulse" />
            <div className="h-44 rounded-2xl bg-muted/60 animate-pulse" />
            <div className="h-44 rounded-2xl bg-muted/60 animate-pulse" />
            <div className="h-44 rounded-2xl bg-muted/60 animate-pulse" />
          </div>
        </div>
      );
    }

    if (authPayload.showEntryGate) {
      return (
        <>
          <EntryGate isGuest={false} />
          {authPayload.showSpeakingLink && <SpeakingLink />}
          {authPayload.showSyncPractice && <SyncPractice />}
        </>
      );
    }

    return (
      <>
        <LevelHubClient
          initialLevel={authPayload.initialLevel}
          maxUnlockedLevel={authPayload.maxUnlockedLevel}
          data={authPayload.hubData}
          isGuest={false}
          serverNowIso={authPayload.serverNowIso}
        />
        {authPayload.showSpeakingLink && <SpeakingLink />}
        {authPayload.showSyncPractice && <SyncPractice />}
      </>
    );
  }

  if (guestLevels?.chosen) {
    return (
      <LevelHubGuestClient
        initialLevel={guestLevels.initialLevel}
        initialMaxUnlockedLevel={guestLevels.maxUnlocked}
      />
    );
  }

  return <EntryGate isGuest={true} />;
}
