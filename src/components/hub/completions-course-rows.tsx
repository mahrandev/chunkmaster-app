"use client";

import React, { useId, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  getLevelCourseTotals,
  LEVEL_TO_ESSENTIAL_BOOKS,
  parseVocabUnitId,
  type CompletableContentType,
  type CompletedItemRecord,
  type CourseKey,
  type CurriculumLevel,
  type EssentialBookNumber,
} from "@/data/curriculum-levels";
import { useTranslation } from "@/hooks/use-translation";
import { CourseArtIcon } from "@/components/shared/course-art-icon";
import { resolveCompletedItemDisplay } from "@/lib/completions-display";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export interface CompletionsCourseRowsProps {
  level: CurriculumLevel;
  completions: readonly CompletedItemRecord[];
  courseTotals?: Record<CourseKey, number>;
  isRTL: boolean;
}

interface CourseRowMeta {
  titleKey: string;
  contentType: CompletableContentType;
  buildHref: (level: CurriculumLevel) => string;
}

interface ParsedVocabEntry {
  bookNum: EssentialBookNumber;
  unitNum: number;
  item: CompletedItemRecord;
}

const COURSE_ORDER: readonly CourseKey[] = [
  "vocab",
  "shadowing",
  "reading",
  "listening",
];

const COURSE_ROW_META: Record<CourseKey, CourseRowMeta> = {
  vocab: {
    titleKey: "hub.vocabCourse",
    contentType: "VOCAB_UNIT",
    buildHref: (level) => `/vocabulary?level=${level}`,
  },
  shadowing: {
    titleKey: "hub.shadowingCourse",
    contentType: "SHADOWING",
    buildHref: (level) => `/practice/shadowing?level=${level}`,
  },
  reading: {
    titleKey: "hub.readingCourse",
    contentType: "READING",
    buildHref: (level) => `/reading?level=${level}`,
  },
  listening: {
    titleKey: "hub.listeningCourse",
    contentType: "LISTENING",
    buildHref: (level) => `/listening?level=${level}`,
  },
};

const CONTENT_TYPE_TO_COURSE: Partial<Record<CompletableContentType, CourseKey>> = {
  VOCAB_UNIT: "vocab",
  SHADOWING: "shadowing",
  READING: "reading",
  LISTENING: "listening",
};

const UNITS_PER_BOOK = 30;
const INITIAL_VISIBLE_ITEMS = 6;

function mergeScore(
  a: number | null | undefined,
  b: number | null | undefined
): number | null {
  if (typeof a === "number" && typeof b === "number") {
    return Math.max(a, b);
  }
  if (typeof a === "number") return a;
  if (typeof b === "number") return b;
  return null;
}

export function CompletionsCourseRows({
  level,
  completions,
  courseTotals,
  isRTL,
}: CompletionsCourseRowsProps) {
  const { t } = useTranslation();
  const baseId = useId();

  const [prevLevel, setPrevLevel] = useState<CurriculumLevel>(level);
  const [expandedCourses, setExpandedCourses] = useState<
    Partial<Record<CourseKey, boolean>>
  >({});
  const [showAllCourses, setShowAllCourses] = useState<
    Partial<Record<CourseKey, boolean>>
  >({});

  if (level !== prevLevel) {
    setPrevLevel(level);
    setExpandedCourses({});
    setShowAllCourses({});
  }

  const totals = useMemo(
    () => courseTotals ?? getLevelCourseTotals(level),
    [courseTotals, level]
  );

  const groupedByCourse = useMemo(() => {
    const deduped = new Map<string, CompletedItemRecord>();

    for (const item of completions) {
      if (item.level !== level) continue;
      const key = `${item.contentType}:${item.contentId}`;
      const existing = deduped.get(key);
      if (!existing) {
        deduped.set(key, item);
        continue;
      }
      deduped.set(key, {
        ...existing,
        score: mergeScore(existing.score, item.score),
        completedAt:
          item.completedAt > existing.completedAt
            ? item.completedAt
            : existing.completedAt,
      });
    }

    const buckets: Record<CourseKey, CompletedItemRecord[]> = {
      vocab: [],
      shadowing: [],
      reading: [],
      listening: [],
    };

    for (const item of deduped.values()) {
      const course = CONTENT_TYPE_TO_COURSE[item.contentType];
      if (course) {
        buckets[course].push(item);
      }
    }

    const parsedVocab: ParsedVocabEntry[] = [];
    const fallbackVocab: CompletedItemRecord[] = [];
    for (const item of buckets.vocab) {
      const parsed = parseVocabUnitId(item.contentId);
      if (parsed) {
        parsedVocab.push({
          bookNum: parsed.bookNum,
          unitNum: parsed.unitNum,
          item,
        });
      } else {
        fallbackVocab.push(item);
      }
    }

    // Strict numeric sort by bookNum then unitNum so U2 always precedes U10.
    parsedVocab.sort(
      (a, b) => a.bookNum - b.bookNum || a.unitNum - b.unitNum
    );

    const vocabBookMap = new Map<EssentialBookNumber, ParsedVocabEntry[]>();
    for (const entry of parsedVocab) {
      const list = vocabBookMap.get(entry.bookNum);
      if (list) {
        list.push(entry);
      } else {
        vocabBookMap.set(entry.bookNum, [entry]);
      }
    }

    const vocabBookGroups = Array.from(vocabBookMap.entries())
      .sort(([bookA], [bookB]) => bookA - bookB)
      .map(([bookNum, entries]) => ({ bookNum, entries }));

    fallbackVocab.sort((a, b) => b.completedAt.localeCompare(a.completedAt));

    for (const courseKey of ["shadowing", "reading", "listening"] as const) {
      buckets[courseKey].sort((a, b) =>
        b.completedAt.localeCompare(a.completedAt)
      );
    }

    return {
      buckets,
      vocabBookGroups,
      fallbackVocab,
    };
  }, [completions, level]);

  const toggleCourse = (courseKey: CourseKey) => {
    setExpandedCourses((prev) => ({
      ...prev,
      [courseKey]: !prev[courseKey],
    }));
  };

  const toggleShowAll = (courseKey: CourseKey) => {
    setShowAllCourses((prev) => ({
      ...prev,
      [courseKey]: !prev[courseKey],
    }));
  };

  const StartArrowIcon = isRTL ? ArrowLeft : ArrowRight;
  const ItemChevronIcon = isRTL ? ChevronLeft : ChevronRight;
  const isMultiBookLevel = LEVEL_TO_ESSENTIAL_BOOKS[level].length > 1;

  return (
    <Card className="border border-border/60 bg-card rounded-2xl overflow-hidden">
      <CardContent className="p-0 divide-y divide-border/50">
        {COURSE_ORDER.map((courseKey) => {
          const meta = COURSE_ROW_META[courseKey];
          const courseTitle = t(meta.titleKey);
          const courseItems = groupedByCourse.buckets[courseKey];
          const totalCount = totals[courseKey] ?? 0;
          const isComingSoon = totalCount === 0;
          const completedCount = isComingSoon
            ? 0
            : Math.min(courseItems.length, totalCount);
          const percent = isComingSoon
            ? 0
            : Math.round((completedCount / totalCount) * 100);
          const isComplete = !isComingSoon && completedCount >= totalCount;
          const isExpanded = Boolean(expandedCourses[courseKey]);

          const triggerId = `${baseId}-${courseKey}-trigger`;
          const panelId = `${baseId}-${courseKey}-panel`;

          const rowVisualContent = (
            <>
              <CourseArtIcon
                course={courseKey}
                className="size-9 rounded-xl shrink-0"
              />

              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs sm:text-sm font-bold text-foreground truncate">
                    {courseTitle}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isComingSoon ? (
                      <Badge
                        variant="secondary"
                        className="text-[10px] font-semibold"
                      >
                        {t("hub.comingSoon")}
                      </Badge>
                    ) : (
                      <>
                        <span
                          dir="ltr"
                          className="text-[11px] sm:text-xs font-bold text-muted-foreground tabular-nums"
                        >
                          {completedCount} / {totalCount}
                        </span>
                        {isComplete && (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-bold px-1.5 py-0.5">
                            <span dir="ltr">100% ✓</span>
                          </Badge>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {!isComingSoon && (
                  <Progress
                    value={percent}
                    className={cn(
                      "h-1.5 bg-muted",
                      isComplete &&
                        "[&_[data-slot=progress-indicator]]:bg-emerald-500"
                    )}
                  />
                )}
              </div>
            </>
          );

          if (isComingSoon) {
            return (
              <div
                key={courseKey}
                className="flex items-center gap-2.5 sm:gap-3 p-3.5 sm:p-4 opacity-75"
              >
                {rowVisualContent}
              </div>
            );
          }

          if (completedCount === 0) {
            return (
              <div
                key={courseKey}
                className="flex items-center gap-2.5 sm:gap-3 p-3.5 sm:p-4"
              >
                {rowVisualContent}
                <Link
                  prefetch={false}
                  href={meta.buildHref(level)}
                  aria-label={`${t("hub.completionsStartCourse")} ${courseTitle}`}
                  className="inline-flex items-center gap-1 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-xs font-bold text-blue-700 dark:text-blue-300 hover:bg-blue-500/20 transition-colors shrink-0"
                >
                  <span>{t("hub.completionsStartCourse")}</span>
                  <StartArrowIcon className="size-3.5 shrink-0" />
                </Link>
              </div>
            );
          }

          const isShowingAll = Boolean(showAllCourses[courseKey]);
          const visibleItems = isShowingAll
            ? courseItems
            : courseItems.slice(0, INITIAL_VISIBLE_ITEMS);
          const hasMore = courseItems.length > INITIAL_VISIBLE_ITEMS;

          return (
            <div key={courseKey}>
              <button
                type="button"
                id={triggerId}
                aria-expanded={isExpanded}
                aria-controls={panelId}
                onClick={() => toggleCourse(courseKey)}
                className="w-full flex items-center gap-2.5 sm:gap-3 p-3.5 sm:p-4 text-start transition-colors hover:bg-muted/40 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                {rowVisualContent}
                <ChevronDown
                  className={cn(
                    "size-4 text-muted-foreground shrink-0 transition-transform duration-200",
                    isExpanded && "rotate-180"
                  )}
                />
              </button>

              {isExpanded && (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={triggerId}
                  className="border-t border-border/50 bg-muted/15 px-3.5 py-3 sm:px-4 space-y-2.5"
                >
                  {courseKey === "vocab" ? (
                    <>
                      {groupedByCourse.vocabBookGroups.map(
                        ({ bookNum, entries }) => {
                          const isBookComplete =
                            entries.length >= UNITS_PER_BOOK;
                          return (
                            <div key={bookNum} className="space-y-2">
                              {isBookComplete ? (
                                <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                                  <CheckCircle2 className="size-3.5 shrink-0" />
                                  <span>
                                    {t("hub.completionsBookComplete", {
                                      book: bookNum,
                                      completed: entries.length,
                                      total: UNITS_PER_BOOK,
                                    })}
                                  </span>
                                </div>
                              ) : (
                                isMultiBookLevel && (
                                  <div className="text-[11px] font-semibold text-muted-foreground">
                                    {t("hub.completionsBookProgress", {
                                      book: bookNum,
                                      completed: entries.length,
                                      total: UNITS_PER_BOOK,
                                    })}
                                  </div>
                                )
                              )}

                              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                                {entries.map((entry) => {
                                  const display = resolveCompletedItemDisplay(
                                    entry.item,
                                    isRTL
                                  );
                                  return (
                                    <Link
                                      key={entry.item.contentId}
                                      prefetch={false}
                                      href={`/vocabulary/${entry.bookNum}/${entry.unitNum}`}
                                      title={display.title}
                                      aria-label={display.title}
                                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-2 py-1.5 text-xs font-bold text-foreground hover:border-emerald-500/50 hover:bg-emerald-500/10 transition-colors tabular-nums"
                                    >
                                      <span
                                        dir="ltr"
                                        className="inline-flex items-center gap-1"
                                      >
                                        <span>U{entry.unitNum}</span>
                                        <span
                                          className="text-emerald-600 dark:text-emerald-400"
                                          aria-hidden="true"
                                        >
                                          ✓
                                        </span>
                                      </span>
                                    </Link>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        }
                      )}

                      {groupedByCourse.fallbackVocab.length > 0 && (
                        <div className="space-y-1.5">
                          {groupedByCourse.fallbackVocab.map((item) => {
                            const display = resolveCompletedItemDisplay(
                              item,
                              isRTL
                            );
                            return (
                              <Link
                                key={`${item.contentType}:${item.contentId}`}
                                prefetch={false}
                                href={display.href}
                                className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-card px-3 py-2 text-xs hover:border-emerald-500/40 transition-colors"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                                  <span className="font-semibold text-foreground truncate">
                                    {display.title}
                                  </span>
                                </div>
                                <ItemChevronIcon className="size-3.5 text-muted-foreground shrink-0" />
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <div className="space-y-1.5">
                        {visibleItems.map((item) => {
                          const display = resolveCompletedItemDisplay(
                            item,
                            isRTL
                          );
                          return (
                            <Link
                              key={`${item.contentType}:${item.contentId}`}
                              prefetch={false}
                              href={display.href}
                              className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-card px-3 py-2 text-xs hover:border-emerald-500/40 transition-colors"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <CheckCircle2 className="size-3.5 text-emerald-500 shrink-0" />
                                <span className="font-semibold text-foreground truncate">
                                  {display.title}
                                </span>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {typeof item.score === "number" && (
                                  <span
                                    dir="ltr"
                                    className="rounded-full bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums"
                                  >
                                    {item.score}%
                                  </span>
                                )}
                                <ItemChevronIcon className="size-3.5 text-muted-foreground shrink-0" />
                              </div>
                            </Link>
                          );
                        })}
                      </div>

                      {hasMore && (
                        <button
                          type="button"
                          onClick={() => toggleShowAll(courseKey)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-background px-3 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-muted/60 transition-colors cursor-pointer"
                        >
                          {isShowingAll
                            ? t("hub.completionsShowLess")
                            : t("hub.completionsShowAll", {
                                count: courseItems.length,
                              })}
                        </button>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
