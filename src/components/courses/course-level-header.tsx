"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Layers, Lock } from "lucide-react";
import { CEFR_ORDER, type CurriculumLevel } from "@/data/curriculum-levels";
import { isLevelUnlocked } from "@/lib/active-level";
import { useTranslation } from "@/hooks/use-translation";
import {
  FilterBar,
  type FilterGroup,
} from "@/components/shared/filter-bar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type CourseStatusFilter = "ALL" | "IN_PROGRESS" | "COMPLETED";

export interface CourseLevelHeaderProps {
  activeLevel: CurriculumLevel;
  onLevelChange: (level: CurriculumLevel) => void;
  hubLevel?: CurriculumLevel | null;
  maxUnlockedLevel?: CurriculumLevel;
  counts?: Partial<Record<CurriculumLevel, number>>;
  statusFilter?: CourseStatusFilter;
  onStatusFilterChange?: (status: CourseStatusFilter) => void;
  showStatusFilter?: boolean;
  extraGroups?: FilterGroup[];
  resultsCount?: number;
  trailing?: React.ReactNode;
  statusNotCompletedLabel?: string;
}

const LEVEL_LABEL_KEYS: Record<CurriculumLevel, string> = {
  A1: "courses.levelA1",
  A2: "courses.levelA2",
  B1: "courses.levelB1",
  B2: "courses.levelB2",
};

const LEVEL_THEMES: Record<
  CurriculumLevel,
  { active: string; dot: string; count: string }
> = {
  A1: {
    active:
      "border-teal-500/60 bg-teal-500/10 text-teal-900 dark:text-teal-100 ring-1 ring-teal-500/20 shadow-sm",
    dot: "bg-teal-500",
    count: "bg-teal-500/15 text-teal-800 dark:text-teal-200",
  },
  A2: {
    active:
      "border-emerald-500/60 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-500/20 shadow-sm",
    dot: "bg-emerald-500",
    count: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200",
  },
  B1: {
    active:
      "border-blue-500/60 bg-blue-500/10 text-blue-900 dark:text-blue-100 ring-1 ring-blue-500/20 shadow-sm",
    dot: "bg-blue-500",
    count: "bg-blue-500/15 text-blue-800 dark:text-blue-200",
  },
  B2: {
    active:
      "border-blue-500/60 bg-blue-500/10 text-blue-900 dark:text-blue-100 ring-1 ring-blue-500/20 shadow-sm",
    dot: "bg-blue-500",
    count: "bg-blue-500/15 text-blue-800 dark:text-blue-200",
  },
};

export function CourseLevelHeader({
  activeLevel,
  onLevelChange,
  hubLevel = null,
  maxUnlockedLevel,
  counts,
  statusFilter = "ALL",
  onStatusFilterChange,
  showStatusFilter = false,
  extraGroups,
  resultsCount,
  trailing,
  statusNotCompletedLabel,
}: CourseLevelHeaderProps) {
  const { t, isRTL } = useTranslation();
  const headingId = React.useId();
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  const handleSelectLevel = (level: CurriculumLevel) => {
    if (maxUnlockedLevel && !isLevelUnlocked(level, maxUnlockedLevel)) return;

    onLevelChange(level);

    // Keep the selected level shareable and preserved on refresh.
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("level", level);
        window.history.replaceState(
          null,
          "",
          `${url.pathname}?${url.searchParams.toString()}${url.hash}`
        );
      } catch {
        // Ignore history restrictions in restricted embed/test environments.
      }
    }
  };

  const filterGroups: FilterGroup[] = [];

  if (showStatusFilter && onStatusFilterChange) {
    filterGroups.push({
      id: "status",
      label: t("filters.status"),
      options: [
        { value: "ALL", label: t("courses.statusAll") },
        {
          value: "IN_PROGRESS",
          label: statusNotCompletedLabel ?? t("courses.statusInProgress"),
        },
        { value: "COMPLETED", label: t("courses.statusCompleted") },
      ],
      value: statusFilter,
      defaultValue: "ALL",
      onChange: (value) => onStatusFilterChange(value as CourseStatusFilter),
    });
  }

  if (extraGroups && extraGroups.length > 0) {
    filterGroups.push(...extraGroups);
  }

  return (
    <div className="space-y-4">
      {hubLevel && (
        <div>
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="text-muted-foreground hover:text-foreground text-xs font-semibold gap-1.5 px-0 h-8"
          >
            <Link prefetch={false} href="/">
              <BackArrow className="size-4" />
              <span>{t("courses.backToLevel", { level: hubLevel })}</span>
            </Link>
          </Button>
        </div>
      )}

      <section aria-labelledby={headingId} className="space-y-2.5">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
            <Layers className="size-4" />
          </span>
          <div className="min-w-0">
            <h2
              id={headingId}
              className="text-sm font-extrabold text-foreground leading-tight"
            >
              {t("courses.chooseLevel")}
            </h2>
            <p className="text-[11px] sm:text-xs text-muted-foreground leading-relaxed mt-0.5">
              {t("courses.chooseLevelHint")}
            </p>
          </div>
        </div>

        <div
          role="group"
          aria-label={t("courses.chooseLevel")}
          className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-2.5"
        >
          {CEFR_ORDER.map((level) => {
            const isLocked =
              Boolean(maxUnlockedLevel) &&
              !isLevelUnlocked(level, maxUnlockedLevel!);
            const isSelected = activeLevel === level;
            const count = counts?.[level];
            const theme = LEVEL_THEMES[level];

            return (
              <button
                key={level}
                type="button"
                aria-pressed={isSelected}
                disabled={isLocked}
                title={
                  isLocked
                    ? t("hub.levelLockedTooltip", { level })
                    : undefined
                }
                onClick={() => handleSelectLevel(level)}
                className={cn(
                  "group relative flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 sm:px-4 sm:py-3 text-start transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50",
                  isLocked
                    ? "border-border/60 bg-muted/60 dark:border-border/50 dark:bg-muted/30 text-muted-foreground/60 cursor-not-allowed"
                    : isSelected
                      ? cn(theme.active, "cursor-pointer")
                      : "border-border/80 bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-border/60 dark:bg-card/70 dark:shadow-none text-foreground hover:border-border hover:bg-muted/50 hover:shadow-sm cursor-pointer"
                )}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className={cn(
                      "size-2.5 rounded-full shrink-0 transition-colors",
                      isLocked
                        ? "bg-muted-foreground/25"
                        : isSelected
                          ? theme.dot
                          : "bg-muted-foreground/30 group-hover:bg-muted-foreground/50"
                    )}
                  />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="text-base sm:text-lg font-extrabold leading-none tracking-tight">
                        {level}
                      </span>
                      {isLocked && <Lock className="size-3.5 shrink-0" />}
                    </span>
                    <span
                      className={cn(
                        "block text-[11px] font-semibold leading-tight mt-1 truncate",
                        isSelected
                          ? "opacity-80"
                          : "text-muted-foreground"
                      )}
                    >
                      {t(LEVEL_LABEL_KEYS[level])}
                    </span>
                  </span>
                </span>

                {typeof count === "number" && (
                  <span
                    dir="ltr"
                    className={cn(
                      "shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-extrabold tabular-nums transition-colors",
                      isLocked
                        ? "bg-muted text-muted-foreground/60"
                        : isSelected
                          ? theme.count
                          : "bg-muted text-muted-foreground"
                    )}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {filterGroups.length > 0 ? (
        <FilterBar
          groups={filterGroups}
          resultsCount={resultsCount}
          trailing={trailing}
        />
      ) : trailing ? (
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {trailing}
        </div>
      ) : null}
    </div>
  );
}
