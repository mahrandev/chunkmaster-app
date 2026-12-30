"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PlanInvite } from "@/components/study-plan/plan-invite";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Flame,
  GraduationCap,
  Lock,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
} from "lucide-react";
import {
  CEFR_ORDER,
  computeLevelCompletion,
  type CompletedItemRecord,
  type CourseKey,
  type CurriculumLevel,
} from "@/data/curriculum-levels";
import { useTranslation } from "@/hooks/use-translation";
import { useLiveDueCount } from "@/hooks/use-live-due-count";
import {
  clampToUnlockedLevel,
  computeEffectiveMaxUnlockedLevel,
  isLevelUnlocked,
  resolveActiveCurriculumLevel,
  setActiveLevelClient,
} from "@/lib/active-level";
import { CompletionsCourseRows } from "@/components/hub/completions-course-rows";
import { CareerArtIcon, CourseArtIcon, PodcastArtIcon } from "@/components/shared/course-art-icon";
import { trackEvent } from "@/lib/analytics";
import { getGreeting } from "@/lib/date-utils";
import { formatCooldownParts } from "@/lib/weekly-exam-types";
import { cn } from "@/lib/utils";
import { ActivityHeatmap } from "@/components/shared/activity-heatmap";
import { AchievementModal, type Achievement } from "@/components/shared/achievement-modal";
import { AchievementsPanel } from "@/components/hub/achievements-panel";
import type { WeeklyChallengesSnapshot } from "@/lib/weekly-challenges";
import { CefrBadge, getLevelStageLabel } from "@/components/shared/cefr-badge";
import { LeaderboardCard, type LeaderboardData } from "@/components/shared/leaderboard-card";
import { UpdateBanner } from "@/components/shared/update-banner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export interface LevelHubAchievement {
  id: string;
  key: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  icon: string;
  type: string;
  targetValue: number;
  currentValue?: number;
  isUnlocked: boolean;
  unlockedAt: Date | string | null;
}

export interface LevelHubWeeklyExamSummary {
  eligible: boolean;
  completedCount: number;
  cooldown: {
    canTakeTest: boolean;
    lastAttemptAt: string | null;
    nextAvailableAt: string | null;
    daysRemaining: number;
    hoursRemaining: number;
  } | null;
  lastAttemptId?: string | null;
  activeSessionId?: string | null;
}

export interface LevelHubData {
  totalCards: number;
  dueCards: number;
  streak: number;
  successRate: number;
  stats: { date: string; cardsStudied: number; correctCount: number }[];
  completions: CompletedItemRecord[];
  achievements: LevelHubAchievement[];
  weeklyChallenges?: WeeklyChallengesSnapshot;
  currentUser: {
    id: string;
    name: string | null;
    image: string | null;
    cefrLevel?: string | null;
    xp?: number;
  };
  weeklyExam: LevelHubWeeklyExamSummary;
}

export interface LevelHubClientProps {
  initialLevel: CurriculumLevel;
  maxUnlockedLevel?: CurriculumLevel;
  data: LevelHubData;
  isGuest?: boolean;
  serverNowIso?: string;
}

type SecondaryTab = "completions" | "activity" | "leaderboard" | "achievements";

const COURSE_META: Record<
  CourseKey,
  {
    titleKey: string;
    descKey: string;
    buildHref: (level: CurriculumLevel) => string;
    hoverBorder: string;
    titleHover: string;
    iconGlow: string;
    progressIndicator: string;
    hoverGlow: string;
  }
> = {
  vocab: {
    titleKey: "hub.vocabCourse",
    descKey: "hub.vocabCourseDesc",
    buildHref: (level) => `/vocabulary?level=${level}`,
    hoverBorder: "hover:border-blue-500/50",
    titleHover: "group-hover:text-blue-600 dark:group-hover:text-blue-400",
    iconGlow: "shadow-blue-500/30",
    progressIndicator: "bg-blue-500",
    hoverGlow: "bg-blue-500/15",
  },
  shadowing: {
    titleKey: "hub.shadowingCourse",
    descKey: "hub.shadowingCourseDesc",
    buildHref: (level) => `/practice/shadowing?level=${level}`,
    hoverBorder: "hover:border-rose-500/50",
    titleHover: "group-hover:text-rose-600 dark:group-hover:text-rose-400",
    iconGlow: "shadow-rose-500/30",
    progressIndicator: "bg-rose-500",
    hoverGlow: "bg-rose-500/15",
  },
  reading: {
    titleKey: "hub.readingCourse",
    descKey: "hub.readingCourseDesc",
    buildHref: (level) => `/reading?level=${level}`,
    hoverBorder: "hover:border-emerald-500/50",
    titleHover: "group-hover:text-emerald-600 dark:group-hover:text-emerald-400",
    iconGlow: "shadow-emerald-500/30",
    progressIndicator: "bg-emerald-500",
    hoverGlow: "bg-emerald-500/15",
  },
  listening: {
    titleKey: "hub.listeningCourse",
    descKey: "hub.listeningCourseDesc",
    buildHref: (level) => `/listening?level=${level}`,
    hoverBorder: "hover:border-cyan-500/50",
    titleHover: "group-hover:text-cyan-600 dark:group-hover:text-cyan-400",
    iconGlow: "shadow-cyan-500/30",
    progressIndicator: "bg-cyan-500",
    hoverGlow: "bg-cyan-500/15",
  },
};

const COURSE_ORDER: readonly CourseKey[] = [
  "vocab",
  "shadowing",
  "reading",
  "listening",
];

function resolveHubMaxUnlockedLevel(
  explicitMax: CurriculumLevel | undefined,
  cefrLevel: string | null | undefined,
  initialLevel: CurriculumLevel,
  completions: readonly CompletedItemRecord[]
): CurriculumLevel {
  if (explicitMax) return explicitMax;
  const base = resolveActiveCurriculumLevel(cefrLevel) ?? initialLevel;
  const byLevel = Object.fromEntries(
    CEFR_ORDER.map((lvl) => [lvl, computeLevelCompletion(lvl, completions)])
  ) as Record<CurriculumLevel, ReturnType<typeof computeLevelCompletion>>;
  return computeEffectiveMaxUnlockedLevel(base, byLevel);
}

export function LevelHubClient({
  initialLevel,
  maxUnlockedLevel,
  data,
  isGuest = false,
  serverNowIso,
}: LevelHubClientProps) {
  const { t, isRTL } = useTranslation();

  const effectiveMaxUnlocked = resolveHubMaxUnlockedLevel(
    maxUnlockedLevel,
    data.currentUser.cefrLevel,
    initialLevel,
    data.completions
  );

  const [activeLevel, setActiveLevel] = useState<CurriculumLevel>(() =>
    clampToUnlockedLevel(initialLevel, effectiveMaxUnlocked)
  );
  const [prevInitialLevel, setPrevInitialLevel] = useState<CurriculumLevel>(initialLevel);
  if (initialLevel !== prevInitialLevel) {
    setPrevInitialLevel(initialLevel);
    setActiveLevel(initialLevel);
  }
  const effectiveActiveLevel = clampToUnlockedLevel(
    activeLevel,
    effectiveMaxUnlocked
  );
  const [activeTab, setActiveTab] = useState<SecondaryTab>("completions");
  const [newlyUnlocked, setNewlyUnlocked] = useState<Achievement[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardData | null>(null);
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);

  const liveDueCards = useLiveDueCount({
    isGuest,
    initialDueCount: data.dueCards,
    pathname: "/",
  });

  // Lazy-load leaderboard only when the learner opens the Leaderboard tab.
  // Achievements are checked after study/lesson/exam completions instead of on every home load.
  useEffect(() => {
    if (isGuest || activeTab !== "leaderboard" || leaderboard !== null) return;
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoadingLeaderboard(true);

    fetch("/api/leaderboard")
      .then((res) => (res.ok ? res.json() : null))
      .then((lbData: LeaderboardData | null) => {
        if (!active) return;
        if (lbData && lbData.currentStreak && lbData.bestStreak) {
          setLeaderboard(lbData);
        }
        setLoadingLeaderboard(false);
      })
      .catch(() => {
        if (active) setLoadingLeaderboard(false);
      });

    return () => {
      active = false;
    };
  }, [isGuest, activeTab, leaderboard]);

  const handleSwitchLevel = (nextLevel: CurriculumLevel) => {
    if (
      nextLevel === effectiveActiveLevel ||
      !isLevelUnlocked(nextLevel, effectiveMaxUnlocked)
    ) {
      return;
    }
    const fromLevel = effectiveActiveLevel;
    setActiveLevel(nextLevel);
    setActiveLevelClient(nextLevel);
    trackEvent("level_switched", { fromLevel, toLevel: nextLevel });

    if (!isGuest) {
      void fetch("/api/user/level", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level: nextLevel }),
      }).catch(() => {});
    }
  };

  const summary = computeLevelCompletion(
    effectiveActiveLevel,
    data.completions
  );

  const levelCompletions = data.completions.filter(
    (item) => item.level === effectiveActiveLevel
  );

  const greeting = getGreeting(t);
  const displayName =
    data.currentUser.name?.split(" ")[0] ||
    (isRTL ? "مُتعلمنا" : "Learner");
  const levelStage = getLevelStageLabel(effectiveActiveLevel, isRTL);
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  const cooldownParts =
    data.weeklyExam.cooldown && !data.weeklyExam.cooldown.canTakeTest
      ? formatCooldownParts(
          data.weeklyExam.cooldown.nextAvailableAt,
          serverNowIso ? new Date(serverNowIso) : undefined
        )
      : null;

  return (
    <>
      <div className="space-y-6 max-w-6xl mx-auto pb-6 font-outfit">
        <UpdateBanner />

        {/* Greeting & Profile Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-foreground tracking-tight flex flex-wrap items-center gap-2">
              <span>
                {greeting}
                {isRTL ? "، " : ", "}
                <bdi>{displayName}</bdi>!
              </span>
              <CefrBadge
                level={data.currentUser?.cefrLevel}
                href="/tests"
                showPlaceholderIfEmpty={true}
              />
            </h1>
            <p className="text-muted-foreground text-sm">
              {liveDueCards > 0
                ? t("hub.dueSummary", { count: liveDueCards })
                : t("dashboard.allCaughtUp")}
            </p>
          </div>
        </div>

        {/* Active Level Selector & Overall Level Completion */}
        <Card className="border border-border/60 bg-card shadow-sm rounded-2xl">
          <CardContent className="p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-muted-foreground">
                  {t("hub.activeLevelLabel")}
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-lg font-extrabold text-foreground">
                    {effectiveActiveLevel}
                  </span>
                  {levelStage && (
                    <span className="text-xs font-semibold text-muted-foreground">
                      · {levelStage}
                    </span>
                  )}
                </div>
              </div>

              {/* Strictly A1..B2 pills with higher levels locked */}
              <div
                className="flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label={t("hub.activeLevelLabel")}
              >
                {CEFR_ORDER.map((lvl) => {
                  const isActive = effectiveActiveLevel === lvl;
                  const unlocked = isLevelUnlocked(lvl, effectiveMaxUnlocked);
                  if (!unlocked) {
                    return (
                      <button
                        key={lvl}
                        type="button"
                        disabled
                        aria-disabled="true"
                        title={t("hub.levelLockedTooltip", { level: lvl })}
                        className="px-3.5 py-1.5 rounded-full text-xs font-bold border border-border/50 bg-muted/40 text-muted-foreground/60 cursor-not-allowed inline-flex items-center gap-1"
                      >
                        <Lock className="size-3 shrink-0" />
                        <span>{lvl}</span>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => handleSwitchLevel(lvl)}
                      className={cn(
                        "px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer",
                        isActive
                          ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                          : "bg-background text-muted-foreground border-border/60 hover:text-foreground hover:bg-muted/60"
                      )}
                    >
                      {lvl}
                    </button>
                  );
                })}
              </div>
            </div>

            {effectiveMaxUnlocked !== "B2" && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground bg-muted/30 border border-border/50 rounded-xl px-3 py-2">
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="size-3 text-amber-500 shrink-0" />
                  <span>
                    {t("hub.unlockedRangeHint", { level: effectiveMaxUnlocked })}
                  </span>
                </span>
                <Link
                  prefetch={false}
                  href="/tests?tab=placement"
                  className="font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                >
                  {t("hub.unlockHigherCta")}
                </Link>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-muted-foreground">
                  {t("hub.overallCompletion")} ({summary.availableCompletedCount} /{" "}
                  {summary.availableTotalCount})
                </span>
                <span className="font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {summary.overallPercent}%
                </span>
              </div>
              <Progress value={summary.overallPercent} className="h-2 bg-muted" />
            </div>

            {/* Compact KPI Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2 border-t border-border/40">
              <div className="rounded-xl border border-border/70 bg-muted/45 dark:border-border/50 dark:bg-muted/20 px-3 py-2 flex items-center gap-2">
                <Target className="size-4 text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-muted-foreground truncate">
                    {t("dashboard.dueReview")}
                  </div>
                  <div className="text-sm font-bold text-foreground tabular-nums">
                    {liveDueCards}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/45 dark:border-border/50 dark:bg-muted/20 px-3 py-2 flex items-center gap-2">
                <Flame className="size-4 text-amber-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-muted-foreground truncate">
                    {t("dashboard.dayStreak")}
                  </div>
                  <div className="text-sm font-bold text-foreground tabular-nums">
                    {data.streak}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/45 dark:border-border/50 dark:bg-muted/20 px-3 py-2 flex items-center gap-2">
                <BookOpen className="size-4 text-blue-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-muted-foreground truncate">
                    {t("dashboard.totalCards")}
                  </div>
                  <div className="text-sm font-bold text-foreground tabular-nums">
                    {data.totalCards}
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-border/70 bg-muted/45 dark:border-border/50 dark:bg-muted/20 px-3 py-2 flex items-center gap-2">
                <TrendingUp className="size-4 text-emerald-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] text-muted-foreground truncate">
                    {t("dashboard.successRate")}
                  </div>
                  <div className="text-sm font-bold text-foreground tabular-nums">
                    {data.successRate}%
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <PlanInvite guest={isGuest} />
        {/* 4 Independent Courses Grid (2x2 on desktop) */}
        <section aria-label={t("hub.fourCoursesTitle")} className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-foreground">
              {t("hub.fourCoursesTitle")} · {effectiveActiveLevel}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {COURSE_ORDER.map((courseKey) => {
              const meta = COURSE_META[courseKey];
              const courseSummary = summary.courses[courseKey];
              const href = meta.buildHref(effectiveActiveLevel);
              const isComingSoon = courseSummary.status === "COMING_SOON";
              const isCompleted =
                !isComingSoon &&
                courseSummary.completedCount >= courseSummary.totalCount;

              const cardBody = (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <CourseArtIcon
                        course={courseKey}
                        className={cn(
                          "size-14 rounded-2xl shadow-md transition-transform duration-200 group-hover:scale-105",
                          meta.iconGlow
                        )}
                      />
                      <div className="min-w-0 space-y-1">
                        <h3
                          className={cn(
                            "text-base font-bold text-foreground transition-colors truncate",
                            meta.titleHover
                          )}
                        >
                          {t(meta.titleKey)}
                        </h3>
                        <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                          {t(meta.descKey)}
                        </p>
                      </div>
                    </div>

                    {isComingSoon ? (
                      <Badge
                        variant="secondary"
                        className="text-[11px] font-semibold shrink-0"
                      >
                        {t("hub.comingSoon")}
                      </Badge>
                    ) : isCompleted ? (
                      <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-bold gap-1 shrink-0">
                        <CheckCircle2 className="size-3" />
                        <span>100%</span>
                      </Badge>
                    ) : (
                      <span className="text-xs font-bold text-muted-foreground tabular-nums shrink-0">
                        {courseSummary.completedCount} / {courseSummary.totalCount}
                      </span>
                    )}
                  </div>

                  {!isComingSoon && (
                    <div className="mt-4 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-muted-foreground">
                          {t("hub.completedItemsLabel")}
                        </span>
                        <span className="font-bold text-foreground tabular-nums">
                          {courseSummary.percent ?? 0}%
                        </span>
                      </div>
                      <Progress
                        value={courseSummary.percent ?? 0}
                        className="h-1.5 bg-muted"
                        indicatorClassName={meta.progressIndicator}
                      />
                    </div>
                  )}
                </>
              );

              if (isComingSoon) {
                return (
                  <div
                    key={courseKey}
                    aria-disabled="true"
                    className="block rounded-2xl border border-border/60 bg-muted/20 p-5 opacity-75 cursor-not-allowed select-none"
                  >
                    {cardBody}
                  </div>
                );
              }

              return (
                <Link
                  key={courseKey}
                  prefetch={false}
                  href={href}
                  className={cn(
                    "group relative block overflow-hidden rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-border/60 dark:shadow-none transition-all duration-200 hover:shadow-md",
                    meta.hoverBorder
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "pointer-events-none absolute -end-10 -top-10 size-28 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100",
                      meta.hoverGlow
                    )}
                  />
                  <div className="relative">{cardBody}</div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Daily FSRS Review + Weekly AI Exam Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Daily FSRS Review Card */}
          <Card className="border border-border/60 bg-card rounded-2xl shadow-sm">
            <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="size-4 text-amber-500" />
                    <h2 className="text-base font-bold text-foreground">
                      {t("hub.dailyReview")}
                    </h2>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {liveDueCards > 0
                      ? t("hub.dailyReviewReady", { count: liveDueCards })
                      : t("hub.dailyReviewClear")}
                  </p>
                </div>

                {liveDueCards > 0 && (
                  <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 font-bold text-xs tabular-nums shrink-0">
                    {liveDueCards}
                  </Badge>
                )}
              </div>

              <Button
                asChild
                className="w-full h-10 rounded-xl bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs gap-2"
              >
                <Link prefetch={false} href="/study">
                  <span>{t("hub.dailyReview")}</span>
                  <ArrowIcon className="size-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>

          {/* Weekly AI Exam Card */}
          <Card className="border border-sky-500/25 bg-card bg-gradient-to-br from-sky-500/[0.07] via-card to-card dark:from-transparent dark:bg-sky-500/5 rounded-2xl shadow-sm">
            <CardContent className="p-5 flex flex-col justify-between h-full gap-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="size-4 text-sky-500" />
                    <h2 className="text-base font-bold text-foreground">
                      {t("hub.weeklyAiExam")}
                    </h2>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {cooldownParts
                      ? t("hub.weeklyAiCooldown", {
                          days: cooldownParts.days,
                          hours: cooldownParts.hours,
                        })
                      : data.weeklyExam.eligible
                        ? t("hub.weeklyAiReady", {
                            count: data.weeklyExam.completedCount,
                          })
                        : t("hub.weeklyAiUnlockHint")}
                  </p>
                </div>

                <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30 text-[10px] font-bold shrink-0">
                  AI
                </Badge>
              </div>

              <Button
                asChild
                variant="outline"
                className="w-full h-10 rounded-xl border-sky-500/30 hover:bg-sky-500/10 font-bold text-xs gap-2 text-foreground"
              >
                <Link prefetch={false} href="/tests?tab=weekly-ai">
                  <span>{t("hub.weeklyAiExam")}</span>
                  <ArrowIcon className="size-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Standalone Tracks & Podcasts Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Link
            prefetch={false}
            href="/journey"
            className="flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-border/60 dark:shadow-none transition-colors hover:border-amber-500/45 hover:shadow-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              <CareerArtIcon className="size-9 rounded-xl shadow-sm shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-foreground truncate">
                  {t("hub.careerTracks")}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {t("hub.careerTracksDesc")}
                </div>
              </div>
            </div>
            <ArrowIcon className="size-4 text-muted-foreground shrink-0" />
          </Link>

          <Link
            prefetch={false}
            href="/podcasts"
            className="flex items-center justify-between gap-4 rounded-2xl border border-border/80 bg-card px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-border/60 dark:shadow-none transition-colors hover:border-zinc-500/45 dark:hover:border-zinc-400/40 hover:shadow-sm"
          >
            <div className="flex items-center gap-3 min-w-0">
              <PodcastArtIcon className="size-9 rounded-xl shadow-sm shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-bold text-foreground truncate">
                  {t("hub.podcasts")}
                </div>
                <div className="text-xs text-muted-foreground truncate">
                  {t("hub.podcastsDesc")}
                </div>
              </div>
            </div>
            <ArrowIcon className="size-4 text-muted-foreground shrink-0" />
          </Link>
        </div>

        {/* Compact Secondary Tabs */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-border/50 pb-2.5">
            {(
              [
                { id: "completions", label: t("hub.tabCompletions"), icon: CheckCircle2 },
                { id: "activity", label: t("hub.tabActivity"), icon: Flame },
                { id: "leaderboard", label: t("hub.tabLeaderboard"), icon: Trophy },
                { id: "achievements", label: t("hub.tabAchievements"), icon: Award },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                    isSelected
                      ? "bg-blue-600 text-white"
                      : "bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  <Icon className="size-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {activeTab === "completions" && (
            <CompletionsCourseRows
              key={effectiveActiveLevel}
              level={effectiveActiveLevel}
              completions={levelCompletions}
              courseTotals={{
                vocab: summary.courses.vocab.totalCount,
                shadowing: summary.courses.shadowing.totalCount,
                reading: summary.courses.reading.totalCount,
                listening: summary.courses.listening.totalCount,
              }}
              isRTL={isRTL}
            />
          )}

          {activeTab === "activity" && <ActivityHeatmap data={data.stats} />}

          {activeTab === "leaderboard" && (
            isGuest ? (
              <Card className="border border-border/60 bg-card rounded-2xl">
                <CardContent className="p-6 text-center space-y-1.5">
                  <Trophy className="size-7 text-amber-500 mx-auto" />
                  <p className="text-sm font-semibold text-foreground">
                    {t("leaderboard.title")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("hub.leaderboardGuestNote")}
                  </p>
                </CardContent>
              </Card>
            ) : loadingLeaderboard ? (
              <Card className="border border-border/60 bg-card rounded-2xl animate-pulse">
                <CardContent className="p-6 space-y-3">
                  <div className="h-5 w-40 bg-muted rounded" />
                  <div className="h-12 bg-muted rounded-xl" />
                  <div className="h-12 bg-muted rounded-xl" />
                </CardContent>
              </Card>
            ) : leaderboard ? (
              <LeaderboardCard
                data={leaderboard}
                currentUserId={data.currentUser.id}
                currentUserName={data.currentUser.name}
                currentUserImage={data.currentUser.image}
              />
            ) : (
              <Card className="border border-border/60 bg-card rounded-2xl">
                <CardContent className="p-6 text-center text-xs text-muted-foreground">
                  {t("leaderboard.noData")}
                </CardContent>
              </Card>
            )
          )}

          {activeTab === "achievements" && (
            <AchievementsPanel
              achievements={data.achievements}
              weeklyChallenges={data.weeklyChallenges}
              isRTL={isRTL}
              emptyLabel={t("dashboard.noAchievements")}
            />
          )}
        </div>
      </div>

      <AchievementModal
        achievement={newlyUnlocked[0] || null}
        isOpen={newlyUnlocked.length > 0}
        onClose={() => setNewlyUnlocked((prev) => prev.slice(1))}
      />
    </>
  );
}
