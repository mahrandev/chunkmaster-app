"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { SessionContext, SessionProvider, useSession } from "next-auth/react";
import {
  clearSessionHintCookie,
  isCampaignGuestEntry,
  setSessionHintCookie,
} from "@/lib/session-hint";

const KNOWN_GUEST_KEY = "cm_known_guest_ts";
const KNOWN_GUEST_TTL_MS = 6 * 60 * 60 * 1000;

export function clearKnownGuestFlag(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(KNOWN_GUEST_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function isKnownGuest(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const pathname = window.location.pathname;
    if (pathname === "/login") return false;

    const search = window.location.search;
    if (
      search.includes("code=") ||
      search.includes("state=") ||
      search.includes("auth=")
    ) {
      return false;
    }

    const rawTs = window.localStorage.getItem(KNOWN_GUEST_KEY);
    if (!rawTs) return false;
    const ts = Number(rawTs);
    if (!Number.isFinite(ts) || Date.now() - ts >= KNOWN_GUEST_TTL_MS) {
      window.localStorage.removeItem(KNOWN_GUEST_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function GuestSessionMarker() {
  const { status } = useSession();

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      if (status === "unauthenticated") {
        window.localStorage.setItem(KNOWN_GUEST_KEY, String(Date.now()));
        clearSessionHintCookie();
      } else if (status === "authenticated") {
        window.localStorage.removeItem(KNOWN_GUEST_KEY);
        setSessionHintCookie();
      }
    } catch {
      // Ignore storage errors
    }
  }, [status]);

  return null;
}

/**
 * Wraps NextAuth's `<SessionProvider>` to skip redundant `/api/auth/session`
 * calls for repeat guest page loads (6-hour TTL) AND first-visit campaign guests
 * (`utm_source=` / `ref=campaign` without `cm_has_session=1`) while keeping
 * existing authenticated sessions and Google OAuth sign-in fully intact.
 */
export function SmartSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  // The landing page has no account controls. Even a session broadcast from
  // another tab should not trigger a session or settings fetch here.
  if (usePathname() === "/start") {
    return (
      <SessionContext.Provider
        value={{ data: null, status: "unauthenticated", update: async () => null }}
      >
        {children}
      </SessionContext.Provider>
    );
  }
  return <AppSession>{children}</AppSession>;
}

const subscribe = () => () => {};

// A cached guest skips the network, but the server rendered loading controls.
// Keep that snapshot through hydration so React updates disabled buttons too.
function SessionSnapshot({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const hydrated = useSyncExternalStore(subscribe, () => true, () => false);
  return (
    <SessionContext.Provider
      value={hydrated ? session : { data: null, status: "loading", update: session.update }}
    >
      {children}
    </SessionContext.Provider>
  );
}

function AppSession({ children }: { children: React.ReactNode }) {
  const [skipSessionFetch] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? isKnownGuest() || isCampaignGuestEntry()
      : false
  );

  return (
    <SessionProvider
      refetchOnWindowFocus={false}
      refetchWhenOffline={false}
      session={skipSessionFetch ? null : undefined}
    >
      <GuestSessionMarker />
      <SessionSnapshot>{children}</SessionSnapshot>
    </SessionProvider>
  );
}
