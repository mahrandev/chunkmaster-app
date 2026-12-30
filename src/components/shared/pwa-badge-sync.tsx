"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useLiveDueCount } from "@/hooks/use-live-due-count";
import { registerPushServiceWorker, syncAppBadge } from "@/lib/push-client";

interface PwaBadgeSyncProps {
  isGuest: boolean;
  initialDueCount: number;
}

/**
 * Registers the PWA Service Worker once and keeps the external app icon
 * badge (`setAppBadge` / Android notification tag) synced with live due cards.
 */
export function PwaBadgeSync({ isGuest, initialDueCount }: PwaBadgeSyncProps) {
  const pathname = usePathname();
  const dueCount = useLiveDueCount({
    isGuest,
    initialDueCount,
    pathname,
  });

  useEffect(() => {
    void registerPushServiceWorker();
  }, []);

  useEffect(() => {
    void syncAppBadge(dueCount);
  }, [dueCount]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void syncAppBadge(dueCount);
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [dueCount]);

  return null;
}
