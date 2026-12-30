"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import NextTopLoader from "nextjs-toploader";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { DesktopHeader } from "@/components/layout/desktop-header";
import { MobileHeader } from "@/components/layout/mobile-header";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { AuthSync } from "@/components/shared/auth-sync";
import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { FeedbackModalProvider } from "@/components/shared/feedback-modal-context";
import { FeedbackModal } from "@/components/shared/feedback-modal";
import { PwaExperience } from "@/components/shared/pwa-experience";
import { PwaBadgeSync } from "@/components/shared/pwa-badge-sync";

export interface LayoutShellUser {
  name?: string | null;
  email?: string | null;
  image?: string | null;
}

interface LayoutShellPayload {
  user: LayoutShellUser | null;
  initialDueCount: number;
  hasWeeklyExamReady: boolean;
}

const SHELL_CACHE_TTL_MS = 60 * 1000;
const shellMemoryCache = new Map<
  string,
  { data: LayoutShellPayload; expiresAt: number }
>();
let shellInflight: {
  userId: string;
  promise: Promise<LayoutShellPayload | null>;
} | null = null;

function readShellSessionCache(userId: string): LayoutShellPayload | null {
  const mem = shellMemoryCache.get(userId);
  if (mem && Date.now() < mem.expiresAt) {
    return mem.data;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(`cm_layout_shell:${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      data?: LayoutShellPayload;
      expiresAt?: number;
    } | null;
    if (!parsed?.data || typeof parsed.expiresAt !== "number" || Date.now() >= parsed.expiresAt) {
      window.sessionStorage.removeItem(`cm_layout_shell:${userId}`);
      return null;
    }
    shellMemoryCache.set(userId, { data: parsed.data, expiresAt: parsed.expiresAt });
    return parsed.data;
  } catch {
    return null;
  }
}

function writeShellSessionCache(userId: string, data: LayoutShellPayload): void {
  const entry = { data, expiresAt: Date.now() + SHELL_CACHE_TTL_MS };
  shellMemoryCache.set(userId, entry);
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`cm_layout_shell:${userId}`, JSON.stringify(entry));
  } catch {
    // Ignore storage errors
  }
}

export function clearLayoutShellCache(userId?: string): void {
  if (userId) {
    shellMemoryCache.delete(userId);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(`cm_layout_shell:${userId}`);
      } catch {
        // Ignore storage errors
      }
    }
    return;
  }
  shellMemoryCache.clear();
}

async function fetchLayoutShell(
  userId: string,
  forceRefresh = false
): Promise<LayoutShellPayload | null> {
  if (!forceRefresh) {
    const cached = readShellSessionCache(userId);
    if (cached) return cached;
    if (shellInflight?.userId === userId) {
      return shellInflight.promise;
    }
  }

  const promise = fetch("/api/layout-shell")
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json()) as LayoutShellPayload;
      if (!json || typeof json !== "object") return null;
      writeShellSessionCache(userId, json);
      return json;
    })
    .catch(() => null)
    .finally(() => {
      if (shellInflight?.userId === userId && shellInflight.promise === promise) {
        shellInflight = null;
      }
    });

  shellInflight = { userId, promise };
  return promise;
}

/**
 * Client-side application shell allowing `src/app/(app)/layout.tsx` to remain
 * 100% static so guest visits and static routes (`/whats-new`, `/podcasts*`)
 * incur zero server CPU or database queries.
 */
export function AppShellClient({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const userId =
    status === "authenticated" && session?.user?.id ? session.user.id : null;
  const isGuest = !userId;

  const [shellState, setShellState] = useState<{
    userId: string | null;
    payload: LayoutShellPayload | null;
  }>({ userId: null, payload: null });

  const loadShell = useCallback((uid: string, forceRefresh = false) => {
    let cancelled = false;
    void fetchLayoutShell(uid, forceRefresh).then((payload) => {
      if (cancelled || !payload) return;
      setShellState({ userId: uid, payload });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!userId) return;
    return loadShell(userId, false);
  }, [userId, loadShell]);

  useEffect(() => {
    if (!userId) return;
    const handleRefresh = () => {
      clearLayoutShellCache(userId);
      void fetchLayoutShell(userId, true).then((payload) => {
        if (payload) {
          setShellState({ userId, payload });
        }
      });
    };
    window.addEventListener("chunkmaster-layout-refresh", handleRefresh);
    window.addEventListener("chunkmaster-profile-updated", handleRefresh);
    return () => {
      window.removeEventListener("chunkmaster-layout-refresh", handleRefresh);
      window.removeEventListener("chunkmaster-profile-updated", handleRefresh);
    };
  }, [userId]);

  const activePayload = userId && shellState.userId === userId ? shellState.payload : null;

  const shellUser: LayoutShellUser | null = userId
    ? (activePayload?.user ?? {
        name: session?.user?.name ?? null,
        email: session?.user?.email ?? "",
        image: session?.user?.image ?? null,
      })
    : null;

  const initialDueCount = userId ? (activePayload?.initialDueCount ?? 0) : 0;
  const hasWeeklyExamReady = userId ? (activePayload?.hasWeeklyExamReady ?? false) : false;

  return (
    <SidebarProvider defaultOpen={true}>
      <FeedbackModalProvider>
        <NextTopLoader
          color="#2563eb"
          height={2}
          showSpinner={false}
          easing="ease"
          speed={200}
          shadow="0 0 10px #2563eb,0 0 5px #2563eb"
        />
        <AuthSync session={null} />

        {/* Sidebar — fixed left on desktop, sheet/drawer on mobile */}
        <AppSidebar user={shellUser} initialDueCount={initialDueCount} />

        {/* Main content area */}
        <SidebarInset className="flex flex-col min-h-svh min-w-0 w-full max-w-full overflow-x-clip">
          {/* Desktop-only utility bar with quick search, theme & language switchers */}
          <DesktopHeader isGuest={isGuest} />

          {/* Mobile-only header with hamburger */}
          <MobileHeader isGuest={isGuest} />

          {/* Page content */}
          <main className="flex-1 min-w-0 w-full max-w-full px-4 py-6 pb-24 md:px-6 md:pb-6 lg:px-8">
            {children}
          </main>

          <MobileBottomNav
            isGuest={isGuest}
            initialDueCount={initialDueCount}
            hasWeeklyExamReady={hasWeeklyExamReady}
          />
        </SidebarInset>

        <FeedbackModal userEmail={shellUser?.email ?? ""} />
        <PwaExperience />
        <PwaBadgeSync isGuest={isGuest} initialDueCount={initialDueCount} />
      </FeedbackModalProvider>
    </SidebarProvider>
  );
}
