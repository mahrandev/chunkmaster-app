"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";

export interface SavedChunkInfo {
  id: string;
  chunk: string;
  due: string;
  fsrsState: number;
}

/**
 * Formats a concise localized label for when a saved FSRS card is next due.
 */
export function formatNextReviewLabel(
  dueIso: string | undefined,
  locale: "en" | "ar"
): string {
  if (!dueIso) return "";
  const dueMs = new Date(dueIso).getTime();
  if (!Number.isFinite(dueMs)) return "";

  const nowMs = Date.now();
  if (dueMs <= nowMs) {
    return locale === "ar" ? "مستحقة الآن" : "Due now";
  }

  const diffDays = Math.ceil((dueMs - nowMs) / (1000 * 60 * 60 * 24));
  if (diffDays <= 1) {
    return locale === "ar" ? "غداً" : "Tomorrow";
  }
  if (diffDays < 30) {
    return locale === "ar" ? `بعد ${diffDays} أيام` : `In ${diffDays}d`;
  }

  try {
    return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
      month: "short",
      day: "numeric",
    }).format(new Date(dueMs));
  } catch {
    return "";
  }
}

const EMPTY_SAVED_MAP: Record<string, SavedChunkInfo> = {};

export function useSavedChunksLookup(
  chunks: readonly string[],
  isGuest: boolean
) {
  const [savedState, setSavedState] = useState<{
    key: string;
    map: Record<string, SavedChunkInfo>;
  }>({ key: "", map: EMPTY_SAVED_MAP });
  const [refreshTick, setRefreshTick] = useState(0);

  const uniqueChunks = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const raw of chunks) {
      const key = normalizeChunkKey(raw);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push(raw.trim());
    }
    return list.slice(0, 30);
  }, [chunks]);

  const requestKey = useMemo(
    () =>
      uniqueChunks
        .map((c) => normalizeChunkKey(c))
        .sort()
        .join("|"),
    [uniqueChunks]
  );

  useEffect(() => {
    const handleDueChanged = () => {
      setRefreshTick((n) => n + 1);
    };
    window.addEventListener("chunkmaster-due-changed", handleDueChanged);
    return () => {
      window.removeEventListener("chunkmaster-due-changed", handleDueChanged);
    };
  }, []);

  useEffect(() => {
    if (!requestKey) {
      return;
    }

    let active = true;
    const controller = new AbortController();

    if (isGuest) {
      import("@/lib/db/guest-db")
        .then(async ({ getGuestDb }) => {
          const db = getGuestDb();
          if (typeof db.guestCards?.toArray !== "function") return;
          const allCards = await db.guestCards.toArray();
          if (!active) return;

          const targetKeys = new Set(requestKey.split("|").filter(Boolean));
          const nextMap: Record<string, SavedChunkInfo> = {};
          for (const card of allCards) {
            const key = normalizeChunkKey(card.chunk);
            if (!key || !targetKeys.has(key)) continue;
            if (!nextMap[key]) {
              nextMap[key] = {
                id: card.id,
                chunk: card.chunk,
                due: card.due,
                fsrsState: card.fsrsState,
              };
            }
          }
          setSavedState({ key: requestKey, map: nextMap });
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }

    fetch("/api/cards/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chunks: uniqueChunks }),
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : { saved: {} }))
      .then((json: { saved?: Record<string, SavedChunkInfo> }) => {
        if (!active) return;
        setSavedState({ key: requestKey, map: json.saved ?? {} });
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError" && active) {
          setSavedState({ key: requestKey, map: {} });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [requestKey, uniqueChunks, isGuest, refreshTick]);

  const savedMap =
    requestKey && savedState.key === requestKey ? savedState.map : EMPTY_SAVED_MAP;

  const getSavedInfo = useCallback(
    (chunk: string): SavedChunkInfo | null => {
      const key = normalizeChunkKey(chunk);
      if (!key) return null;
      return savedMap[key] ?? null;
    },
    [savedMap]
  );

  const isSaved = useCallback(
    (chunk: string): boolean => Boolean(getSavedInfo(chunk)),
    [getSavedInfo]
  );

  const markAsSaved = useCallback(
    (chunk: string, info?: Partial<SavedChunkInfo>) => {
      const key = normalizeChunkKey(chunk);
      if (!key) return;
      setSavedState((prev) => {
        const baseMap = prev.key === requestKey ? prev.map : EMPTY_SAVED_MAP;
        return {
          key: requestKey,
          map: {
            ...baseMap,
            [key]: {
              id: info?.id ?? baseMap[key]?.id ?? key,
              chunk: info?.chunk ?? baseMap[key]?.chunk ?? chunk,
              due: info?.due ?? baseMap[key]?.due ?? new Date().toISOString(),
              fsrsState: info?.fsrsState ?? baseMap[key]?.fsrsState ?? 0,
            },
          },
        };
      });
    },
    [requestKey]
  );

  return {
    savedMap,
    isSaved,
    getSavedInfo,
    markAsSaved,
  };
}
