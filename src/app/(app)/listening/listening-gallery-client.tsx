"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Headphones,
  Sparkles,
} from "lucide-react";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import { LISTENING_TRACKS } from "@/data/listening-tracks";
import { isLevelUnlocked } from "@/lib/active-level";
import { useTranslation } from "@/hooks/use-translation";
import { CourseArtIcon } from "@/components/shared/course-art-icon";
import { formatListeningTime } from "@/lib/listening-progress";
import { cn } from "@/lib/utils";
import {
  CourseLevelHeader,
  type CourseStatusFilter,
} from "@/components/courses/course-level-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

const EMPTY_COMPLETED_IDS: string[] = [];

const CEFR_BADGE_CLASSES: Record<CurriculumLevel, string> = {
  A1: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25",
  A2: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  B1: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
  B2: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
};

interface ListeningGalleryClientProps {
  initialLevel?: CurriculumLevel;
  hubLevel?: CurriculumLevel | null;
  maxUnlockedLevel?: CurriculumLevel;
  initialCompletedIds?: string[];
  isGuest?: boolean;
}

export function ListeningGalleryClient({
  initialLevel = "A1",
  hubLevel = null,
  maxUnlockedLevel = "B2",
  initialCompletedIds = EMPTY_COMPLETED_IDS,
  isGuest = true,
}: ListeningGalleryClientProps) {
  const { t, isRTL } = useTranslation();
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const [selectedLevel, setSelectedLevel] =
    useState<CurriculumLevel>(initialLevel);
  const [prevInitialLevel, setPrevInitialLevel] =
    useState<CurriculumLevel>(initialLevel);
  if (initialLevel !== prevInitialLevel) {
    setPrevInitialLevel(initialLevel);
    setSelectedLevel(initialLevel);
  }

  const [statusFilter, setStatusFilter] = useState<CourseStatusFilter>("ALL");
  const [completedIds, setCompletedIds] =
    useState<string[]>(initialCompletedIds);
  const [prevCompletedProp, setPrevCompletedProp] =
    useState<string[]>(initialCompletedIds);
  if (!isGuest && initialCompletedIds !== prevCompletedProp) {
    setPrevCompletedProp(initialCompletedIds);
    setCompletedIds(initialCompletedIds);
  }

  useEffect(() => {
    if (!isGuest) return;
    let active = true;

    import("@/lib/db/guest-db")
      .then(async ({ getGuestDb }) => {
        const db = getGuestDb();
        const table = db.guestLessonCompletions;
        if (!table || typeof table.where !== "function") return;
        const rows = await table.where("contentType").equals("LISTENING").toArray();
        if (active) {
          setCompletedIds(
            rows
              .filter((r) => typeof r.score === "number" && r.score >= 80)
              .map((r) => r.contentId)
          );
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isGuest]);

  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);

  const unlockedTracks = useMemo(
    () =>
      LISTENING_TRACKS.filter((tr) =>
        isLevelUnlocked(tr.level, maxUnlockedLevel)
      ),
    [maxUnlockedLevel]
  );

  const levelCounts = useMemo(
    () => ({
      A1: LISTENING_TRACKS.filter((tr) => tr.level === "A1").length,
      A2: LISTENING_TRACKS.filter((tr) => tr.level === "A2").length,
      B1: LISTENING_TRACKS.filter((tr) => tr.level === "B1").length,
      B2: LISTENING_TRACKS.filter((tr) => tr.level === "B2").length,
    }),
    []
  );

  const effectiveSelectedLevel = !isLevelUnlocked(
    selectedLevel,
    maxUnlockedLevel
  )
    ? maxUnlockedLevel
    : selectedLevel;

  const filteredTracks = useMemo(() => {
    return unlockedTracks.filter((track) => {
      if (track.level !== effectiveSelectedLevel) {
        return false;
      }
      const done = completedSet.has(track.id);
      if (statusFilter === "COMPLETED") return done;
      if (statusFilter === "IN_PROGRESS") return !done;
      return true;
    });
  }, [completedSet, effectiveSelectedLevel, statusFilter, unlockedTracks]);

  return (
    <div
      dir={isRTL ? "rtl" : "ltr"}
      className="space-y-8 max-w-6xl mx-auto pb-12 font-outfit"
    >
      {!hubLevel && (
        <div>
          <Button
            asChild
            variant="ghost"
            className="text-muted-foreground hover:text-foreground text-xs font-semibold gap-1.5 px-0"
          >
            <Link prefetch={false} href="/">
              <BackArrow className="size-4" />
              <span>{t("nav.backToLearn")}</span>
            </Link>
          </Button>
        </div>
      )}

      {/* Gallery Header */}
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 px-3 py-1 text-xs font-bold border border-cyan-500/20">
          <CourseArtIcon course="listening" className="size-5 -my-0.5" />
          <span>{t("listening.galleryBadge")}</span>
        </div>
        <h1 className="text-3xl font-extrabold text-foreground tracking-tight sm:text-4xl">
          {t("listening.galleryTitle")}
        </h1>
        <p className="text-muted-foreground text-sm max-w-2xl leading-relaxed">
          {t("listening.gallerySubtitle")}
        </p>
      </div>

      {/* Level & Status Filter Header */}
      <div className="space-y-3 border-b border-border/40 pb-4">
        <CourseLevelHeader
          activeLevel={effectiveSelectedLevel}
          onLevelChange={setSelectedLevel}
          hubLevel={hubLevel}
          maxUnlockedLevel={maxUnlockedLevel}
          counts={levelCounts}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          showStatusFilter
          resultsCount={filteredTracks.length}
        />
        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-blue-500" />
          {t("listening.galleryNote")}
        </span>
      </div>

      {/* Track List or Calm Coming Soon */}
      {filteredTracks.length === 0 ? (
        <Card className="border-dashed border-border/70 bg-card/40 py-14 text-center rounded-2xl">
          <CardContent className="space-y-2">
            <div className="size-11 rounded-xl bg-muted mx-auto flex items-center justify-center text-muted-foreground">
              <Headphones className="size-5" />
            </div>
            <p className="font-bold text-foreground text-sm">
              {levelCounts[effectiveSelectedLevel] === 0
                ? t("listening.levelComingSoonTitle", {
                    level: effectiveSelectedLevel,
                  })
                : t("listening.emptyFilterTitle")}
            </p>
            <p className="text-xs text-muted-foreground max-w-md mx-auto leading-relaxed">
              {levelCounts[effectiveSelectedLevel] === 0
                ? t("listening.levelComingSoonDesc", {
                    level: effectiveSelectedLevel,
                  })
                : t("listening.emptyFilterDesc")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTracks.map((track) => {
            const isDone = completedSet.has(track.id);
            return (
              <Card
                key={track.id}
                className="border-border/60 bg-card hover:border-blue-500/35 hover:shadow-md transition-all duration-200 rounded-2xl flex flex-col justify-between"
              >
                <CardContent className="p-5 flex flex-col justify-between h-full space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          className={cn(
                            "border text-[10px] font-extrabold uppercase",
                            CEFR_BADGE_CLASSES[track.level]
                          )}
                        >
                          {track.level}
                        </Badge>
                        <span className="text-xs font-bold text-muted-foreground tabular-nums">
                          #{track.orderInLevel}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant="secondary"
                          className="text-[10px] font-semibold gap-1 tabular-nums"
                        >
                          <Clock className="size-3" />
                          {formatListeningTime(track.durationSec)}
                        </Badge>
                        {isDone && (
                          <Badge className="bg-emerald-600/90 text-white border-none text-[10px] font-bold gap-1">
                            <CheckCircle2 className="size-3" />
                            <span>100%</span>
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h2 className="font-bold text-sm text-foreground leading-snug line-clamp-2">
                        {isRTL ? track.shortTopicAr : track.shortTopicEn}
                      </h2>
                      <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 min-h-10">
                        {isRTL
                          ? track.shortScenarioAr
                          : track.shortScenarioEn}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-border/40">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                      <span>{track.speakers.map((s) => s.name).join(" & ")}</span>
                      <span className="inline-flex items-center gap-1">
                        {track.comprehensionQuestions.length}{" "}
                        {t("listening.questionsLabel")}
                      </span>
                    </div>

                    <Button
                      asChild
                      className="w-full h-10 rounded-xl bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs"
                    >
                      <Link prefetch={false} href={`/listening/${encodeURIComponent(track.id)}`}>
                        {isDone
                          ? t("listening.reviewLesson")
                          : t("listening.startLesson")}
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
