"use client";

import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Calendar } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

interface ActivityHeatmapProps {
  data: { date: string; cardsStudied: number }[];
}

/**
 * Computes non-overlapping month labels for the 53-week heatmap grid.
 * Drops narrow leading partial months (e.g. Nov 30 before Dec 7), enforces
 * `minColumnGap` between adjacent labels, and drops trailing labels that clip
 * past the far edge of the grid.
 */
export function computeHeatmapMonthLabels(
  weeks: readonly Date[][],
  monthNames: readonly string[],
  minColumnGap = 3
): Array<{ index: number; label: string }> {
  const raw: Array<{ index: number; label: string }> = [];
  let lastMonth = -1;

  weeks.forEach((week, index) => {
    const firstDay = week[0];
    if (!firstDay) return;
    const currentMonth = firstDay.getMonth();
    if (currentMonth !== lastMonth) {
      raw.push({
        index,
        label: monthNames[currentMonth] ?? "",
      });
      lastMonth = currentMonth;
    }
  });

  if (raw.length === 0) return [];

  const startIdx =
    raw.length > 1 && raw[1].index - raw[0].index < minColumnGap ? 1 : 0;

  const kept: Array<{ index: number; label: string }> = [];
  for (let i = startIdx; i < raw.length; i += 1) {
    const item = raw[i];
    const prev = kept[kept.length - 1];
    if (prev && item.index - prev.index < minColumnGap) {
      continue;
    }
    if (weeks.length - item.index < minColumnGap) {
      continue;
    }
    kept.push(item);
  }

  return kept;
}

export function ActivityHeatmap({ data }: ActivityHeatmapProps) {
  const [mounted, setMounted] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { t, locale, isRTL } = useTranslation();

  useEffect(() => {
    const timer = setTimeout(() => setMounted(true), 0);
    return () => clearTimeout(timer);
  }, []);

  // Auto scroll to the latest activity once mounted (RTL scrolls left to negative max)
  useEffect(() => {
    const el = scrollRef.current;
    if (!mounted || !el) return;
    if (isRTL) {
      el.scrollLeft = -el.scrollWidth;
    } else {
      el.scrollLeft = el.scrollWidth;
    }
  }, [mounted, isRTL]);

  if (!mounted) {
    // Skeleton placeholder to prevent layout shifts during hydration
    return (
      <Card className="border border-border bg-card/60 backdrop-blur-md shadow-md animate-pulse">
        <CardContent className="p-5">
          <div className="h-4 bg-muted rounded w-40 mb-6" />
          <div className="h-28 bg-muted rounded w-full" />
        </CardContent>
      </Card>
    );
  }

  // Create stats map for fast lookups
  const statsMap = new Map<string, number>();
  let totalYearStudies = 0;
  let activeDaysCount = 0;

  data.forEach((item) => {
    const studied = item.cardsStudied || 0;
    statsMap.set(item.date, studied);
    if (studied > 0) {
      totalYearStudies += studied;
      activeDaysCount += 1;
    }
  });

  // Calculate dates for the 53-week grid (371 days)
  const today = new Date();
  const dates: Date[] = [];
  
  // Set start to 364 days ago
  const startDate = new Date(today);
  startDate.setDate(today.getDate() - 364);
  
  // Align start date to the nearest preceding Sunday
  const dayOfWeek = startDate.getDay(); // 0 is Sunday
  startDate.setDate(startDate.getDate() - dayOfWeek);
  
  // Generate days to fill exactly 53 weeks (53 * 7 = 371 days)
  const totalDays = 53 * 7;
  const currentDate = new Date(startDate);
  for (let i = 0; i < totalDays; i++) {
    dates.push(new Date(currentDate));
    currentDate.setDate(currentDate.getDate() + 1);
  }

  // Group into weeks
  const weeks: Date[][] = [];
  for (let i = 0; i < 53; i++) {
    weeks.push(dates.slice(i * 7, (i + 1) * 7));
  }

  // Generate non-overlapping month labels
  const monthNames = [
    t("dates.jan"),
    t("dates.feb"),
    t("dates.mar"),
    t("dates.apr"),
    t("dates.may"),
    t("dates.jun"),
    t("dates.jul"),
    t("dates.aug"),
    t("dates.sep"),
    t("dates.oct"),
    t("dates.nov"),
    t("dates.dec"),
  ];
  const monthLabels = computeHeatmapMonthLabels(weeks, monthNames);

  // Function to determine level of activity (0 to 4)
  const getActivityLevel = (count: number): 0 | 1 | 2 | 3 | 4 => {
    if (!count || count <= 0) return 0;
    if (count <= 2) return 1;
    if (count <= 5) return 2;
    if (count <= 9) return 3;
    return 4;
  };

  // Color classes for levels
  const levelColors = {
    0: "bg-zinc-100 dark:bg-zinc-800/40 border border-zinc-200/20 dark:border-zinc-800/30",
    1: "bg-emerald-100 dark:bg-emerald-950 border border-emerald-200/20 dark:border-emerald-900/30",
    2: "bg-emerald-300 dark:bg-emerald-800 border border-emerald-300/20 dark:border-emerald-800/30",
    3: "bg-emerald-500 dark:bg-emerald-600 border border-emerald-400/20 dark:border-emerald-700/30",
    4: "bg-emerald-700 dark:bg-emerald-400 border border-emerald-600/20 dark:border-emerald-400/30",
  };

  // Formatting date for tooltip
  const formatDate = (date: Date) => {
    return date.toLocaleDateString(locale === "ar" ? "ar-EG" : "en-US", {
      weekday: "long",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  // Format date key (YYYY-MM-DD)
  const getDateKey = (date: Date) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  return (
    <Card className="border border-border bg-card/60 backdrop-blur-md shadow-md overflow-hidden transition-all duration-300">
      <CardContent className="p-5 font-outfit">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 pb-4 border-b border-border/60">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500 dark:text-emerald-400">
              <Calendar className="size-5" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-foreground">{t("dashboard.annualActivity")}</h2>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {activeDaysCount} {t("dashboard.activeDays")} • {totalYearStudies} {t("dashboard.totalReviews")}
              </p>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground self-end sm:self-center">
            <span>{t("dates.less")}</span>
            <div className="flex gap-[3px]">
              {[0, 1, 2, 3, 4].map((level) => (
                <div
                  key={level}
                  className={`size-[10px] rounded-[1.5px] ${levelColors[level as keyof typeof levelColors]}`}
                />
              ))}
            </div>
            <span>{t("dates.more")}</span>
          </div>
        </div>

        {/* Heatmap Grid Wrapper */}
        <div className="relative">
          {/* Scrollable grid container */}
          <div
            ref={scrollRef}
            data-testid="heatmap-scroll-container"
            className="overflow-x-auto pb-2 select-none cursor-grab active:cursor-grabbing"
            style={{ WebkitOverflowScrolling: "touch" }}
          >
            {/* Inner layout for grid + days labels */}
            <div className="flex gap-2 min-w-max pt-6">
              {/* Y-axis Day Labels */}
              <div className={`grid grid-rows-7 gap-[3px] text-[9px] text-muted-foreground h-[95px] select-none justify-end ${isRTL ? "pl-2" : "pr-1"}`}>
                <span className="leading-[10px] h-[10px] flex items-center"></span>
                <span className="leading-[10px] h-[10px] flex items-center">{t("dates.mon")}</span>
                <span className="leading-[10px] h-[10px] flex items-center"></span>
                <span className="leading-[10px] h-[10px] flex items-center">{t("dates.wed")}</span>
                <span className="leading-[10px] h-[10px] flex items-center"></span>
                <span className="leading-[10px] h-[10px] flex items-center">{t("dates.fri")}</span>
                <span className="leading-[10px] h-[10px] flex items-center"></span>
              </div>

              {/* Grid with columns */}
              <div className="relative flex flex-col">
                {/* Months labels layer */}
                <div className="absolute -top-5 left-0 right-0 h-4">
                  {monthLabels.map(({ index, label }) => (
                    <span
                      key={index}
                      data-testid="heatmap-month-label"
                      className="absolute text-[9px] text-muted-foreground font-medium whitespace-nowrap"
                      style={{
                        left: isRTL ? "auto" : `${index * 13}px`,
                        right: isRTL ? `${index * 13}px` : "auto",
                      }} // Match grid spacing: cell size (10px) + gap (3px) = 13px
                    >
                      {label}
                    </span>
                  ))}
                </div>

                {/* Main contribution grid */}
                <div className="flex gap-[3px]">
                  {weeks.map((week, weekIdx) => (
                    <div key={weekIdx} className="grid grid-rows-7 gap-[3px]">
                      {week.map((date) => {
                        const dateKey = getDateKey(date);
                        const count = statsMap.get(dateKey) ?? 0;
                        const level = getActivityLevel(count);
                        const isFuture = date > today;

                        return (
                          <Tooltip key={dateKey} delayDuration={50}>
                            <TooltipTrigger asChild>
                              <div
                                className={`size-[10px] rounded-[1.5px] transition-colors duration-200 cursor-pointer ${
                                  isFuture
                                    ? "bg-zinc-50 dark:bg-zinc-900/10 border border-dashed border-zinc-200/10 dark:border-zinc-800/10 pointer-events-none opacity-20"
                                    : levelColors[level]
                                }`}
                              />
                            </TooltipTrigger>
                            {!isFuture && (
                              <TooltipContent
                                side="top"
                                className="bg-zinc-900 text-zinc-100 border border-zinc-800 text-[10px] px-2.5 py-1.5 rounded shadow-lg font-outfit pointer-events-none"
                              >
                                {t("dashboard.cardsReviewed", { count, date: formatDate(date) })}
                              </TooltipContent>
                            )}
                          </Tooltip>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
