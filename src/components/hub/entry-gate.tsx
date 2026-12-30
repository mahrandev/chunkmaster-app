"use client";

import React, { useState } from "react";
import Link from "next/link";
import { PlanInvite } from "@/components/study-plan/plan-invite";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookA,
  BookOpen,
  Clapperboard,
  Compass,
  Headphones,
  Loader2,
  Rocket,
  Sparkles,
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import {
  getUnlockedLevelClient,
  setActiveLevelClient,
  setUnlockedLevelClient,
} from "@/lib/active-level";
import { trackEvent } from "@/lib/analytics";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface EntryGateProps {
  isGuest?: boolean;
}

export function EntryGate({ isGuest = true }: EntryGateProps) {
  const { t, isRTL } = useTranslation();
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  const handleStartA1 = async () => {
    if (submitting) return;
    setSubmitting(true);
    setActiveLevelClient("A1");
    if (!getUnlockedLevelClient()) {
      setUnlockedLevelClient("A1");
    }
    trackEvent("entry_gate_selected", { choice: "start_a1" });

    try {
      if (!isGuest) {
        await fetch("/api/user/level", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ level: "A1" }),
        });
      }
    } catch {
      // Cookie and localStorage are already set for immediate entry
    } finally {
      setSubmitting(false);
      router.refresh();
    }
  };

  const coursePreviews = [
    { icon: Clapperboard, label: t("hub.shadowingCourse") },
    { icon: BookOpen, label: t("hub.readingCourse") },
    { icon: Headphones, label: t("hub.listeningCourse") },
    { icon: BookA, label: t("hub.vocabCourse") },
  ];

  return (
    <div className="max-w-4xl mx-auto py-4 sm:py-8 space-y-6 font-outfit">
      <Card className="border border-border/60 bg-card shadow-sm rounded-2xl overflow-hidden">
        <CardContent className="p-6 sm:p-8 space-y-7">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-300 px-3 py-1 text-xs font-bold">
              <Sparkles className="size-3.5" />
              <span>{t("hub.entryBadge")}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground leading-tight">
              {t("hub.entryTitle")}
            </h1>

            <p className="text-sm text-muted-foreground leading-relaxed">
              {t("hub.entrySubtitle")}
            </p>
          </div>

          {/* Two Equal-Clarity Entry Paths */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Option 1: Take Placement Test */}
            <div className="rounded-2xl border border-border/60 bg-muted/20 p-5 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <div className="size-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 flex items-center justify-center">
                  <Award className="size-5" />
                </div>
                <h2 className="text-base font-bold text-foreground">
                  {t("hub.entryPlacementTitle")}
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t("hub.entryPlacementDesc")}
                </p>
              </div>

              <Button
                asChild
                className="w-full h-11 rounded-xl bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs gap-2 shadow-sm"
              >
                <Link
                  prefetch={false}
                  href="/tests?tab=placement"
                  onClick={() =>
                    trackEvent("entry_gate_selected", { choice: "placement" })
                  }
                >
                  <span>{t("hub.placementCta")}</span>
                  <ArrowIcon className="size-4" />
                </Link>
              </Button>
            </div>

            {/* Option 2: Start at A1 */}
            <div className="rounded-2xl border border-border/60 bg-muted/20 p-5 flex flex-col justify-between gap-5">
              <div className="space-y-2.5">
                <div className="size-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center">
                  <Rocket className="size-5" />
                </div>
                <h2 className="text-base font-bold text-foreground">
                  {t("hub.entryStartA1Title")}
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t("hub.entryStartA1Desc")}
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                disabled={submitting}
                onClick={handleStartA1}
                className="w-full h-11 rounded-xl border-blue-500/30 hover:bg-blue-500/10 text-foreground font-bold text-xs gap-2 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Compass className="size-4 text-blue-600 dark:text-blue-400" />
                )}
                <span>{t("hub.startA1Cta")}</span>
              </Button>
            </div>
          </div>

          <PlanInvite guest={isGuest} />
          {/* 4-Course Preview Bar */}
          <div className="pt-4 border-t border-border/50 space-y-2.5">
            <p className="text-xs font-semibold text-muted-foreground">
              {t("hub.fourCoursesPreviewLabel")}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {coursePreviews.map((course) => {
                const Icon = course.icon;
                return (
                  <div
                    key={course.label}
                    className="flex items-center gap-2 rounded-xl border border-border/50 bg-background/70 px-3 py-2 text-xs font-medium text-foreground/90"
                  >
                    <Icon className="size-4 text-blue-500 shrink-0" />
                    <span className="truncate">{course.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
