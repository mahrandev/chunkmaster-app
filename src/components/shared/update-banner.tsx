"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useTranslation } from "@/hooks/use-translation";
import { siteUpdates } from "@/data/updates";
import { getLatestDisplayVersion } from "@/lib/whats-new-utils";
import { getCachedPreferences, markUpdateAsSeen } from "@/components/shared/help-preferences";

export function UpdateBanner() {
  const { t, isRTL } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [mounted, setMounted] = useState(false);
  const latestVersion = getLatestDisplayVersion(siteUpdates);

  useEffect(() => {
    const mountTimer = setTimeout(() => setMounted(true), 0);
    if (!latestVersion) {
      return () => clearTimeout(mountTimer);
    }

    let cancelled = false;

    getCachedPreferences().then((prefs) => {
      if (cancelled) return;

      let hasSeen = false;
      if (prefs.isGuest) {
        hasSeen = localStorage.getItem("chunkmaster_last_seen_update") === latestVersion;
      } else {
        hasSeen = prefs.seenHelpKeys.includes(`whats_new_v${latestVersion}`);
      }

      if (!hasSeen) {
        setVisible(true);
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(mountTimer);
    };
  }, [latestVersion]);

  const handleDismiss = async () => {
    setVisible(false);
    if (latestVersion) {
      await markUpdateAsSeen(latestVersion);
    }
  };

  if (!mounted || !visible || !latestVersion) return null;

  return (
    <div
      className="fixed bottom-20 left-4 right-4 md:left-auto md:right-6 md:bottom-6 z-50 max-w-sm md:max-w-md animate-in fade-in slide-in-from-bottom-5 duration-300"
      dir={isRTL ? "rtl" : "ltr"}
    >
      <Card className="relative overflow-hidden border border-blue-500/20 bg-card/95 dark:bg-zinc-950/95 backdrop-blur-md shadow-2xl transition-all duration-300 hover:border-blue-500/30">
        {/* Glow background accent */}
        <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-blue-500/10 blur-2xl pointer-events-none" />
        <div className="absolute -left-10 -bottom-10 h-32 w-32 rounded-full bg-cyan-500/10 blur-2xl pointer-events-none" />

        <CardContent className="p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex items-start gap-3 text-start">
            <div className="flex aspect-square size-10 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500 shrink-0 border border-blue-500/20">
              <Sparkles className="size-5 animate-pulse text-blue-400" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-foreground">
                {t("whatsNew.welcomeTitle")}
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {t("whatsNew.welcomeDesc", { version: latestVersion })}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full shrink-0 justify-end">
            <Button
              asChild
              size="sm"
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs h-8 px-4"
            >
              <Link href="/whats-new" onClick={handleDismiss}>
                {t("whatsNew.welcomeAction")}
              </Link>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDismiss}
              className="text-muted-foreground hover:text-foreground hover:bg-muted text-xs h-8 px-3"
            >
              {t("whatsNew.welcomeDismiss")}
            </Button>
          </div>

          <button
            onClick={handleDismiss}
            className="absolute top-2 right-2 text-muted-foreground/60 hover:text-foreground transition-colors p-1"
            aria-label="Dismiss banner"
          >
            <X className="size-4" />
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
