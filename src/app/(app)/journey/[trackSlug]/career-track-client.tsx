"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Layers,
} from "lucide-react";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import type {
  CareerTrackSummary,
  CareerUnitSummary,
} from "@/lib/career-units";
import { CareerTrackIcon, getCareerTrackAccent } from "@/components/career/career-icon";
import { useTranslation } from "@/hooks/use-translation";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface CareerTrackClientProps {
  track: CareerTrackSummary;
  units: CareerUnitSummary[];
}

export function CareerTrackClient({ track, units }: CareerTrackClientProps) {
  const { t, isRTL } = useTranslation();
  const { status: sessionStatus } = useSession();
  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const accent = getCareerTrackAccent(track.topicSlug);

  const [completedUnitIds, setCompletedUnitIds] = useState<string[]>([]);
  const [totalSaved, setTotalSaved] = useState<number>(0);
  const [savedCountByUnit, setSavedCountByUnit] = useState<Record<number, number>>({});

  useEffect(() => {
    if (sessionStatus === "loading") return;
    let active = true;

    if (sessionStatus === "unauthenticated") {
      import("@/lib/db/guest-db")
        .then(async ({ getGuestDb }) => {
          const db = getGuestDb();
          const [lessonRows, cardRows] = await Promise.all([
            typeof db.guestLessonCompletions?.where === "function"
              ? db.guestLessonCompletions
                  .where("contentType")
                  .equals("CAREER_UNIT")
                  .toArray()
              : Promise.resolve([]),
            typeof db.guestCards?.toArray === "function"
              ? db.guestCards.toArray()
              : Promise.resolve([]),
          ]);
          if (!active) return;

          const prefix = `career:${track.topicSlug}:`;
          setCompletedUnitIds(
            lessonRows
              .map((row) => row.contentId)
              .filter((id) => id.startsWith(prefix))
          );
          const matchingCards = cardRows.filter(
            (card) => card.category === track.categoryName
          );
          const savedKeys = new Set(
            matchingCards.map((c) => normalizeChunkKey(c.chunk)).filter(Boolean)
          );
          setTotalSaved(savedKeys.size);
          setSavedCountByUnit({});
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }

    const controller = new AbortController();
    fetch(
      `/api/career/progress?trackSlug=${encodeURIComponent(track.topicSlug)}`,
      { signal: controller.signal }
    )
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{
              completedUnitIds?: string[];
              savedCountByUnit?: Record<number, number>;
              totalSaved?: number;
            }>)
          : null
      )
      .then((json) => {
        if (!active || !json) return;
        setCompletedUnitIds(json.completedUnitIds ?? []);
        setTotalSaved(json.totalSaved ?? 0);
        setSavedCountByUnit(json.savedCountByUnit ?? {});
      })
      .catch(() => {});

    return () => {
      active = false;
      controller.abort();
    };
  }, [sessionStatus, track.topicSlug, track.categoryName]);

  const completedSet = useMemo(
    () => new Set(completedUnitIds),
    [completedUnitIds]
  );
  const completedCount = units.filter((u) => completedSet.has(u.unitId)).length;
  const pct =
    units.length > 0 ? Math.round((completedCount / units.length) * 100) : 0;
  const clampedSaved = Math.min(totalSaved, track.totalWords);

  const title = isRTL ? track.titleAr : track.title;
  const description = isRTL ? track.descriptionAr : track.description;

  return (
    <div className="space-y-7 max-w-6xl mx-auto pb-12 font-outfit">
      {/* Top Back Link */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground text-xs font-semibold gap-1.5 px-0"
        >
          <Link prefetch={false} href="/journey">
            <BackIcon className="size-4" />
            <span>{t("career.backToTracks")}</span>
          </Link>
        </Button>
      </div>

      {/* Track Hero Card */}
      <section className="overflow-hidden rounded-3xl border border-border/80 bg-card shadow-sm">
        <div
          aria-hidden="true"
          className={cn("h-1.5 w-full bg-gradient-to-r", accent.barGradient)}
        />
        <div className="p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-start gap-4 min-w-0">
              <CareerTrackIcon
                iconName={track.iconName}
                trackSlug={track.topicSlug}
                className="size-14 rounded-2xl shadow-md"
              />
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                    {title}
                  </h1>
                  <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/25 text-[11px] font-bold">
                    {t("career.trackMetaBadge", {
                      units: units.length,
                      words: track.totalWords,
                    })}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
                  {description}
                </p>
              </div>
            </div>

            <Button
              asChild
              className="h-11 px-5 rounded-xl bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs gap-2 shrink-0"
            >
              <Link
                prefetch={false}
                href={`/tests?track=${encodeURIComponent(track.levelCode)}`}
              >
                <Award className="size-4" />
                <span>{t("career.fullTrackExam")}</span>
              </Link>
            </Button>
          </div>

          {/* Progress Strip */}
          <div className="rounded-2xl border border-border/60 bg-muted/30 p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-foreground tabular-nums">
                <Layers className="size-3.5 text-blue-500" />
                {t("career.unitsCompletedLabel", {
                  done: completedCount,
                  total: units.length,
                })}
              </span>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground tabular-nums">
                <BookOpen className="size-3.5 text-emerald-500" />
                {t("career.savedWordsLabel", {
                  saved: clampedSaved,
                  total: track.totalWords,
                })}
              </span>
            </div>
            <Progress
              value={pct}
              className="h-2 bg-muted"
              indicatorClassName={accent.progressIndicator}
            />
          </div>
        </div>
      </section>

      {/* 8 Thematic Unit Cards */}
      <section className="space-y-4">
        <div className="space-y-0.5">
          <h2 className="text-lg font-extrabold tracking-tight text-foreground">
            {t("career.unitsHeading")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("career.unitsSubtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {units.map((unit) => {
            const isCompleted = completedSet.has(unit.unitId);
            const topicTitle = isRTL ? unit.topicAr : unit.topicEn;

            return (
              <Link
                key={unit.unitId}
                prefetch={false}
                href={`/journey/${track.topicSlug}/${unit.unitNum}`}
                data-testid={`career-unit-card-${unit.unitNum}`}
                className={cn(
                  "group rounded-2xl border bg-card p-4 flex flex-col justify-between gap-3 transition-all duration-200 hover:shadow-sm",
                  isCompleted
                    ? "border-emerald-500/35 bg-emerald-500/5 hover:border-emerald-500/55"
                    : cn("border-border/70", accent.hoverBorder)
                )}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      {t("vocabulary.unitLabel", { unit: unit.unitNum })}
                    </span>

                    {isCompleted ? (
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-bold gap-0.5 shrink-0">
                        <CheckCircle2 className="size-3" />
                        <span>100%</span>
                      </Badge>
                    ) : (
                      <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                        {t("vocabulary.wordsBadge", { count: unit.wordCount })}
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm font-extrabold text-foreground group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors leading-snug">
                    {topicTitle}
                  </h3>
                </div>

                <div className="space-y-2 pt-2 border-t border-border/40">
                  {(savedCountByUnit[unit.unitNum] ?? 0) > 0 && (
                    <span className="inline-flex items-center rounded-md bg-blue-500/10 text-blue-700 dark:text-sky-300 border border-blue-500/20 px-2 py-0.5 text-[10px] font-bold tabular-nums">
                      <bdi dir="ltr">{savedCountByUnit[unit.unitNum]} / {unit.wordCount} FSRS</bdi>
                    </span>
                  )}
                  <p
                    dir="ltr"
                    className="text-[11px] text-muted-foreground truncate text-start"
                  >
                    {unit.previewWords.join(" · ")}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
