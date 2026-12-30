"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { Download, Share, X } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { trackEvent } from "@/lib/analytics";
import { Button } from "@/components/ui/button";

export function shouldHidePwaBannerOnPath(
  pathname: string | null | undefined
): boolean {
  if (!pathname) return false;
  return (
    pathname === "/study" ||
    pathname.startsWith("/study/") ||
    pathname === "/tests" ||
    pathname.startsWith("/tests/") ||
    pathname.startsWith("/practice/shadowing/") ||
    pathname.startsWith("/listening/") ||
    pathname.startsWith("/reading/")
  );
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_STORAGE_KEY = "chunkmaster_pwa_dismissed_until";
const SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function isIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isAppleMobile = /iPhone|iPad|iPod/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua);
  return isAppleMobile && isSafari;
}

function isSnoozed(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const until = Number(raw);
    return Number.isFinite(until) && Date.now() < until;
  } catch {
    return false;
  }
}

export function PwaExperience() {
  const { isRTL } = useTranslation();
  const pathname = usePathname();
  const deferredPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  const [installMode, setInstallMode] = useState<"prompt" | "ios" | null>(null);
  const [bannerVisible, setBannerVisible] = useState(false);
  const [showIosSteps, setShowIosSteps] = useState(false);

  // Install prompt & iOS Safari guidance
  useEffect(() => {
    if (isStandaloneMode() || isSnoozed()) {
      return;
    }

    let iosTimer: ReturnType<typeof setTimeout> | null = null;

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredPromptRef.current = event as BeforeInstallPromptEvent;
      if (!isSnoozed()) {
        setInstallMode("prompt");
        setBannerVisible(true);
      }
    };

    const handleAppInstalled = () => {
      deferredPromptRef.current = null;
      setBannerVisible(false);
      setInstallMode(null);
      trackEvent("pwa_installed", { platform: "browser_prompt" });
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    if (isIosSafari()) {
      iosTimer = setTimeout(() => {
        if (!isStandaloneMode() && !isSnoozed()) {
          setInstallMode("ios");
          setBannerVisible(true);
        }
      }, 3500);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
      if (iosTimer) clearTimeout(iosTimer);
    };
  }, []);

  const handleDismiss = () => {
    setBannerVisible(false);
    try {
      window.localStorage.setItem(
        DISMISS_STORAGE_KEY,
        String(Date.now() + SNOOZE_MS)
      );
    } catch {
      // Ignore storage errors
    }
  };

  const handleInstallClick = async () => {
    if (installMode === "ios") {
      setShowIosSteps((prev) => !prev);
      return;
    }

    const promptEvent = deferredPromptRef.current;
    if (!promptEvent) return;

    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome === "accepted") {
        trackEvent("pwa_installed", { platform: choice.platform || "web" });
        setBannerVisible(false);
      } else {
        handleDismiss();
      }
    } catch {
      handleDismiss();
    } finally {
      deferredPromptRef.current = null;
    }
  };

  return (
    <>
      {bannerVisible && installMode && !shouldHidePwaBannerOnPath(pathname) && (
        <div
          role="region"
          aria-label={isRTL ? "تثبيت التطبيق" : "Install app"}
          className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 inset-x-4 sm:inset-x-auto sm:end-5 sm:w-96 z-40 rounded-2xl border border-blue-500/30 bg-card/95 backdrop-blur-md p-3.5 shadow-xl font-outfit"
        >
          <div className="flex items-start gap-3">
            <Image
              src="/pwa/icon-192.png?v=7"
              alt="ChunkMaster"
              width={44}
              height={44}
              unoptimized
              className="rounded-xl shrink-0 border border-border/50 shadow-sm"
            />

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-xs sm:text-sm font-extrabold text-foreground leading-snug">
                  {isRTL ? "ثبّت تطبيق ChunkMaster" : "Install ChunkMaster App"}
                </h3>
                <button
                  type="button"
                  onClick={handleDismiss}
                  aria-label={isRTL ? "إغلاق" : "Dismiss"}
                  className="text-muted-foreground hover:text-foreground p-0.5 rounded-md transition-colors cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <p className="text-[11px] text-muted-foreground leading-relaxed">
                {isRTL
                  ? "وصول سريع لمراجعتك اليومية والنطق بدون إنترنت من شاشة موبايلك."
                  : "Quick access to daily FSRS reviews & cached pronunciation right from your Home Screen."}
              </p>

              {showIosSteps && installMode === "ios" ? (
                <div className="mt-2 rounded-xl bg-muted/70 border border-border/60 px-2.5 py-2 text-[11px] font-semibold text-foreground flex items-center gap-1.5">
                  <Share className="size-3.5 text-blue-500 shrink-0" />
                  <span>
                    {isRTL
                      ? "اضغط زر المشاركة ثم اختر «إضافة إلى الشاشة الرئيسية»."
                      : "Tap Share, then select 'Add to Home Screen'."}
                  </span>
                </div>
              ) : (
                <div className="pt-1.5">
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleInstallClick}
                    className="h-8 rounded-xl px-3 text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white gap-1.5"
                  >
                    <Download className="size-3.5" />
                    <span>
                      {installMode === "ios"
                        ? isRTL
                          ? "طريقة التثبيت على iOS"
                          : "How to Install"
                        : isRTL
                        ? "تثبيت التطبيق"
                        : "Install App"}
                    </span>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
