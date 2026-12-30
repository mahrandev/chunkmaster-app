"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Award, Lock } from "lucide-react";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import { getUnlockedLevels } from "@/lib/active-level";
import { useTranslation } from "@/hooks/use-translation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface LevelLockedGateProps {
  requiredLevel: CurriculumLevel;
  maxUnlockedLevel: CurriculumLevel;
  backHref: string;
}

export function LevelLockedGate({
  requiredLevel,
  maxUnlockedLevel,
  backHref,
}: LevelLockedGateProps) {
  const { t, isRTL } = useTranslation();
  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const unlockedList = getUnlockedLevels(maxUnlockedLevel).join(" · ");

  return (
    <div
      dir={isRTL ? "rtl" : "ltr"}
      className="max-w-2xl mx-auto py-8 sm:py-14 px-4 font-outfit"
    >
      <Card className="border border-amber-500/30 bg-card rounded-2xl shadow-sm overflow-hidden">
        <CardContent className="p-6 sm:p-8 space-y-6 text-center">
          <div className="size-14 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/25 flex items-center justify-center mx-auto">
            <Lock className="size-7" />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-center gap-2 flex-wrap">
              <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-xs font-bold gap-1">
                <Lock className="size-3" />
                <span>{requiredLevel}</span>
              </Badge>
              <Badge variant="outline" className="text-xs font-semibold">
                {t("courses.unlockedLevelsLabel", { levels: unlockedList })}
              </Badge>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-foreground">
              {t("courses.levelLockedTitle", { level: requiredLevel })}
            </h1>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-lg mx-auto">
              {t("courses.levelLockedDesc", {
                requiredLevel,
                maxUnlockedLevel,
              })}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              asChild
              className="w-full sm:w-auto h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-2"
            >
              <Link prefetch={false} href="/tests?tab=placement">
                <Award className="size-4" />
                <span>{t("courses.takePlacementCta")}</span>
              </Link>
            </Button>

            <Button
              asChild
              variant="outline"
              className="w-full sm:w-auto h-11 px-5 rounded-xl font-bold text-xs gap-2"
            >
              <Link prefetch={false} href={backHref}>
                <BackIcon className="size-4" />
                <span>
                  {t("courses.backToUnlockedCta", { level: maxUnlockedLevel })}
                </span>
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
