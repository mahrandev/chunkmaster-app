"use client";

import { useEffect, useRef, useState } from "react";

interface UseLiveDueCountOptions {
  isGuest: boolean;
  initialDueCount: number;
  pathname: string;
}

/**
 * Tracks due flashcard count for both SSR-hydrated authenticated users and
 * IndexedDB-backed guest users, reacting immediately to `chunkmaster-due-changed` events.
 */
export function useLiveDueCount({
  isGuest,
  initialDueCount,
  pathname,
}: UseLiveDueCountOptions): number {
  const [dueCount, setDueCount] = useState(initialDueCount);
  const [prevInitialDueCount, setPrevInitialDueCount] = useState(initialDueCount);
  const hydratedRef = useRef(!isGuest);
  const pendingDeltaRef = useRef(0);

  if (initialDueCount !== prevInitialDueCount) {
    setDueCount(initialDueCount);
    setPrevInitialDueCount(initialDueCount);
  }

  useEffect(() => {
    if (!isGuest) {
      hydratedRef.current = true;
      pendingDeltaRef.current = 0;
      return;
    }

    let active = true;
    hydratedRef.current = false;
    pendingDeltaRef.current = 0;

    import("@/lib/db/guest-db")
      .then(({ getGuestDb }) => {
        const db = getGuestDb();
        return db.guestCards.where("due").belowOrEqual(new Date().toISOString()).count();
      })
      .then((count) => {
        if (!active) return;
        hydratedRef.current = true;
        const pending = pendingDeltaRef.current;
        pendingDeltaRef.current = 0;
        setDueCount(Math.max(0, count + pending));
      })
      .catch(() => {
        if (active) {
          hydratedRef.current = true;
          pendingDeltaRef.current = 0;
        }
      });

    return () => {
      active = false;
    };
  }, [isGuest, pathname]);

  useEffect(() => {
    const handleDueChanged = (event: Event) => {
      const customEvent = event as CustomEvent<{ delta?: number }>;
      const delta = Number(customEvent.detail?.delta ?? 0);
      if (!Number.isFinite(delta) || delta === 0) return;
      if (!hydratedRef.current) {
        pendingDeltaRef.current += delta;
      }
      setDueCount((prev) => Math.max(0, prev + delta));
    };

    window.addEventListener("chunkmaster-due-changed", handleDueChanged);
    return () => {
      window.removeEventListener("chunkmaster-due-changed", handleDueChanged);
    };
  }, []);

  return dueCount;
}
