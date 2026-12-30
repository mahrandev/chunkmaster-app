"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { BookOpen, Inbox } from "lucide-react";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import { isLevelUnlocked } from "@/lib/active-level";
import {
  CourseLevelHeader,
  type CourseStatusFilter,
} from "@/components/courses/course-level-header";
import type { FilterGroup } from "@/components/shared/filter-bar";
import { getReadingIcon } from "@/components/reading/reading-icons";
import { CourseArtIcon } from "@/components/shared/course-art-icon";
import { AccentBadge } from "@/components/shared/accent-badge";
import { resolveStaticMediaUrl } from "@/lib/media-cdn";
import type { ReadingItemMetadata } from "@/types";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { paginateItems } from "@/lib/pagination";

const PAGE_SIZE = 9;

interface ProgressItem {
  itemId: string;
  itemType: "BOOK" | "STORY" | "ARTICLE";
  chapterIndex: number;
  paragraphIndex: number;
  progressPercentage: number;
  maxProgressPercentage?: number;
  updatedAt: string;
}

interface ReadingClientProps {
  books: ReadingItemMetadata[];
  initialProgress: ProgressItem[];
  isGuest: boolean;
  initialLevel?: CurriculumLevel;
  hubLevel?: CurriculumLevel | null;
  maxUnlockedLevel?: CurriculumLevel;
}

type LibraryTab = "ALL" | "STORY" | "BOOK" | "ARTICLE";

const CEFR_BADGE_CLASSES: Record<ReadingItemMetadata["difficulty"], string> = {
  A1: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25",
  A2: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  B1: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
  B2: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
};

const GENRE_KEY_MAP: Record<string, string> = {
  "Short Stories": "genreStories",
  "Legal": "genreLegal",
  "Novels": "genreNovels",
  "Self-Development": "genreSelfDev",
  "Science": "genreScience",
};

export function ReadingClient({
  books,
  initialProgress,
  isGuest,
  initialLevel = "A1",
  hubLevel = null,
  maxUnlockedLevel = "B2",
}: ReadingClientProps) {
  const { t, isRTL } = useTranslation();
  const [activeTab, setActiveTab] = useState<LibraryTab>("ALL");
  const [selectedGenre, setSelectedGenre] = useState<string>("ALL");
  const [selectedDifficulty, setSelectedDifficulty] =
    useState<CurriculumLevel>(initialLevel);
  const [prevInitialLevel, setPrevInitialLevel] =
    useState<CurriculumLevel>(initialLevel);
  const [statusFilter, setStatusFilter] = useState<CourseStatusFilter>("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  if (initialLevel !== prevInitialLevel) {
    setPrevInitialLevel(initialLevel);
    setSelectedDifficulty(initialLevel);
    setCurrentPage(1);
  }
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});
  const [progressMap, setProgressMap] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    if (initialProgress) {
      initialProgress.forEach((p) => {
        map[p.itemId] = Math.max(
          p.progressPercentage,
          p.maxProgressPercentage ?? 0
        );
      });
    }
    return map;
  });

  // Populate progress map (itemId -> progressPercentage)
  useEffect(() => {
    if (isGuest) {
      const map: Record<string, number> = {};
      // Load progress from IndexedDB for guests
      import("@/lib/db/guest-db")
        .then(({ getGuestDb }) => getGuestDb().guestReadingProgress.toArray())
        .then((items) => {
          items.forEach((p) => {
            map[p.itemId] = Math.max(
              p.progressPercentage,
              (p as { maxProgressPercentage?: number }).maxProgressPercentage ?? 0
            );
          });
          setProgressMap({ ...map });
        })
        .catch((err) => {
          console.error("Failed to load guest reading progress:", err);
        });
    } else {
      const map: Record<string, number> = {};
      // Use database progress passed from Server Component
      initialProgress.forEach((p) => {
        map[p.itemId] = Math.max(
          p.progressPercentage,
          p.maxProgressPercentage ?? 0
        );
      });
      const timer = setTimeout(() => {
        setProgressMap({ ...map });
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [initialProgress, isGuest]);

  const unlockedBooks = useMemo(
    () =>
      books.filter((item) => isLevelUnlocked(item.difficulty, maxUnlockedLevel)),
    [books, maxUnlockedLevel]
  );

  const tabCounts = useMemo(
    () => ({
      ALL: unlockedBooks.length,
      STORY: unlockedBooks.filter((b) => b.type === "STORY").length,
      BOOK: unlockedBooks.filter((b) => b.type === "BOOK").length,
      ARTICLE: unlockedBooks.filter((b) => b.type === "ARTICLE").length,
    }),
    [unlockedBooks]
  );

  const difficultyCounts = useMemo(() => {
    const allTabItems =
      activeTab === "ALL" ? books : books.filter((item) => item.type === activeTab);
    return {
      A1: allTabItems.filter((item) => item.difficulty === "A1").length,
      A2: allTabItems.filter((item) => item.difficulty === "A2").length,
      B1: allTabItems.filter((item) => item.difficulty === "B1").length,
      B2: allTabItems.filter((item) => item.difficulty === "B2").length,
    };
  }, [books, activeTab]);

  const effectiveSelectedDifficulty = !isLevelUnlocked(
    selectedDifficulty,
    maxUnlockedLevel
  )
    ? maxUnlockedLevel
    : selectedDifficulty;

  // Derive available genres dynamically from items matching activeTab and level
  const availableGenres = useMemo(() => {
    const tabItems = unlockedBooks.filter(
      (item) =>
        (activeTab === "ALL" || item.type === activeTab) &&
        item.difficulty === effectiveSelectedDifficulty
    );
    const ordered: string[] = [];
    const preferredOrder = [
      "Short Stories",
      "Legal",
      "Novels",
      "Self-Development",
      "Science",
    ];
    for (const g of preferredOrder) {
      if (tabItems.some((item) => item.genre === g)) {
        ordered.push(g);
      }
    }
    for (const item of tabItems) {
      if (!ordered.includes(item.genre)) {
        ordered.push(item.genre);
      }
    }
    return ["ALL", ...ordered];
  }, [unlockedBooks, activeTab, effectiveSelectedDifficulty]);

  const effectiveGenre = availableGenres.includes(selectedGenre) ? selectedGenre : "ALL";

  // Filter reading list
  const filteredLibrary = unlockedBooks.filter((item) => {
    const matchesTab = activeTab === "ALL" || item.type === activeTab;
    const matchesGenre = effectiveGenre === "ALL" || item.genre === effectiveGenre;
    const matchesDifficulty = item.difficulty === effectiveSelectedDifficulty;
    const progress = progressMap[item.id] || 0;
    const matchesStatus =
      statusFilter === "ALL" ||
      (statusFilter === "COMPLETED"
        ? progress >= 100
        : progress > 0 && progress < 100);
    return matchesTab && matchesGenre && matchesDifficulty && matchesStatus;
  });

  const {
    items: paginatedLibrary,
    safePage,
    totalPages,
    totalItems,
    startItem,
    endItem,
  } = paginateItems(filteredLibrary, currentPage, PAGE_SIZE);

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const getTabLabel = (tab: LibraryTab) => {
    switch (tab) {
      case "ALL":
        return t("reading.all");
      case "STORY":
        return t("reading.stories");
      case "BOOK":
        return t("reading.books");
      case "ARTICLE":
        return t("reading.articles");
    }
  };

  const getSingularTypeLabel = (type: ReadingItemMetadata["type"]) => {
    switch (type) {
      case "STORY":
        return t("reading.storySingular");
      case "ARTICLE":
        return t("reading.articleSingular");
      default:
        return t("reading.bookSingular");
    }
  };

  const extraGroups: FilterGroup[] = [
    {
      id: "type",
      label: t("filters.contentType"),
      options: (["ALL", "STORY", "BOOK", "ARTICLE"] as const).map((tab) => ({
        value: tab,
        label: getTabLabel(tab),
        count: tabCounts[tab],
      })),
      value: activeTab,
      defaultValue: "ALL",
      onChange: (value) => {
        const nextTab = value as LibraryTab;
        setActiveTab(nextTab);
        setSelectedGenre((prevGenre) => {
          if (prevGenre === "ALL") return "ALL";
          const nextItems =
            nextTab === "ALL"
              ? unlockedBooks
              : unlockedBooks.filter((item) => item.type === nextTab);
          return nextItems.some((item) => item.genre === prevGenre)
            ? prevGenre
            : "ALL";
        });
        setCurrentPage(1);
      },
    },
    ...(availableGenres.length > 2
      ? [
          {
            id: "genre",
            label: t("filters.genre"),
            options: availableGenres.map((genre) => ({
              value: genre,
              label: t(
                genre === "ALL"
                  ? "reading.all"
                  : `reading.${GENRE_KEY_MAP[genre] || genre}`
              ),
            })),
            value: effectiveGenre,
            defaultValue: "ALL",
            onChange: (value: string) => {
              setSelectedGenre(value);
              setCurrentPage(1);
            },
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* ─── Header: Library Info ─── */}
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-3 py-1 text-xs font-bold border border-emerald-500/20">
          <CourseArtIcon course="reading" className="size-5 -my-0.5" />
          <span>{t("reading.badge")}</span>
        </div>
        <h1 className="text-3xl font-extrabold text-foreground tracking-tight sm:text-4xl">
          {t("reading.title")}
        </h1>
        <p className="text-muted-foreground text-sm max-w-xl leading-relaxed">
          {t("reading.subtitle")}
        </p>
      </div>

      {/* ─── Unified Filter Bar ─── */}
      <div className="border-b border-border/40 pb-4">
        <CourseLevelHeader
          activeLevel={effectiveSelectedDifficulty}
          onLevelChange={(level) => {
            setSelectedDifficulty(level);
            setCurrentPage(1);
          }}
          hubLevel={hubLevel}
          maxUnlockedLevel={maxUnlockedLevel}
          counts={difficultyCounts}
          statusFilter={statusFilter}
          onStatusFilterChange={(status) => {
            setStatusFilter(status);
            setCurrentPage(1);
          }}
          showStatusFilter={true}
          extraGroups={extraGroups}
          resultsCount={filteredLibrary.length}
        />
      </div>

      {/* ─── Reading Library Grid ─── */}
      {filteredLibrary.length === 0 ? (
        <div className="text-center py-20 bg-card/20 border border-dashed border-border/60 rounded-2xl">
          <Inbox className="size-10 text-muted-foreground/60 mx-auto mb-3" />
          <h3 className="font-semibold text-lg text-foreground mb-1">
            {isRTL ? "لم يتم العثور على عناصر" : "No items found"}
          </h3>
          <p className="text-muted-foreground text-sm">
            {isRTL
              ? "جرّب تغيير تبويب النوع أو مستوى CEFR."
              : "Try adjusting your category, genre, or CEFR level filters."}
          </p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedLibrary.map((item, index) => {
            const progress = progressMap[item.id] || 0;
            const isCompleted = progress >= 100;
            const isStarted = progress > 0;
            const hasCoverImage = Boolean(item.coverImage) && !failedCovers[item.id];

            const IconComponent = getReadingIcon(item.iconName) || BookOpen;
            const cefrColors =
              CEFR_BADGE_CLASSES[item.difficulty] || "bg-muted text-muted-foreground";

            const pageLabel = item.pagesCount
              ? item.pagesCount === 1
                ? isRTL
                  ? "صفحة واحدة"
                  : `1 ${t("reading.pageSingular")}`
                : `${item.pagesCount} ${isRTL ? "صفحة" : "pages"}`
              : null;

            return (
              <Card
                key={item.id}
                className="border-border/60 bg-card hover:border-blue-500/20 dark:hover:border-blue-500/40 hover:shadow-[0_8px_30px_rgba(37,99,235,0.06)] hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden group"
              >
                <CardContent className="p-4 sm:p-6 flex flex-col justify-between h-full space-y-6">
                  {/* Item Cover Representation */}
                  <div
                    className="h-44 rounded-xl flex flex-col justify-between p-3 sm:p-4 text-white shadow-inner relative overflow-hidden"
                    style={{
                      background: `linear-gradient(135deg, ${item.coverGradient.from}, ${item.coverGradient.to})`,
                    }}
                  >
                    {/* Cover image background if available */}
                    {hasCoverImage && item.coverImage && (
                      <>
                        <Image
                          src={resolveStaticMediaUrl(item.coverImage)}
                          alt={item.title}
                          fill
                          unoptimized
                          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          loading={index < 2 ? "eager" : "lazy"}
                          onError={() =>
                            setFailedCovers((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/35 to-black/20 z-0" />
                      </>
                    )}

                    {/* Glassmorphic overlay for grid design */}
                    <div className="absolute inset-0 bg-black/10 mix-blend-overlay z-0" />

                    <div className="flex justify-between items-start z-10 gap-2">
                      <Badge className="border-none hover:bg-black/35 bg-black/30 backdrop-blur-sm text-[9px] sm:text-[10px] tracking-wider font-extrabold uppercase py-1 px-2.5 text-white">
                        {isRTL ? item.genreAr : item.genre}
                      </Badge>
                      <Badge className="border-none hover:bg-white/25 bg-white/20 backdrop-blur-sm text-[9px] sm:text-[10px] font-bold text-white py-1 px-2">
                        {getSingularTypeLabel(item.type)}
                      </Badge>
                    </div>

                    <div className="flex items-center gap-2.5 sm:gap-3 z-10">
                      <div className="size-9 sm:size-10 rounded-lg bg-white/15 flex items-center justify-center backdrop-blur-md border border-white/25 shrink-0">
                        <IconComponent className="size-4.5 sm:size-5 text-white" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[9px] sm:text-[10px] text-white/75 font-semibold tracking-wider uppercase truncate">
                          {item.author}
                        </p>
                        <h3 className="font-bold text-sm sm:text-base text-white truncate leading-tight drop-shadow-sm">
                          {isRTL ? item.titleAr : item.title}
                        </h3>
                      </div>
                    </div>
                  </div>

                  {/* Details & Info */}
                  <div className="space-y-4 flex-1">
                    {/* CEFR Level row */}
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground font-medium">
                        {isRTL ? "مستوى CEFR" : "CEFR Level"}
                      </span>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded border font-bold text-xs uppercase",
                          cefrColors
                        )}
                      >
                        {item.difficulty}
                      </span>
                    </div>

                    {/* Narrator Accent row (shown only when studio audio exists) */}
                    {item.hasAudio && (
                      <div className="flex items-center justify-between text-xs border-t border-border/40 pt-3">
                        <span className="text-muted-foreground font-medium">
                          {t("reading.narrator")}
                        </span>
                        <AccentBadge
                          accent={item.narratorAccent ?? "US"}
                          locale={isRTL ? "ar" : "en"}
                          dataTestId="reading-accent-badge"
                        />
                      </div>
                    )}

                    {pageLabel && (
                      <div className="flex items-center justify-between text-xs border-t border-border/40 pt-3">
                        <span className="text-muted-foreground font-medium">
                          {isRTL ? "عدد الصفحات" : "Page Count"}
                        </span>
                        <span className="font-bold text-foreground">{pageLabel}</span>
                      </div>
                    )}

                    {/* Progress Bar */}
                    <div className="space-y-2 pt-2">
                      <div className="flex justify-between items-center text-xs font-semibold">
                        <span className={cn("text-muted-foreground", isRTL && "order-last")}>
                          {isCompleted
                            ? t("reading.completed")
                            : isStarted
                            ? `${Math.round(progress)}%`
                            : t("reading.noProgress")}
                        </span>
                        {isStarted && (
                          <span
                            className={cn(
                              "text-blue-500 dark:text-blue-400 font-bold",
                              isRTL && "order-first"
                            )}
                          >
                            {isCompleted ? "🎉" : ""}
                          </span>
                        )}
                      </div>
                      <Progress value={progress} className="h-1.5 bg-muted/60" />
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-2 z-10">
                    <Button
                      asChild
                      className={cn(
                        "w-full font-bold transition-all text-xs tracking-wide rounded-xl py-5",
                        isStarted
                          ? "bg-muted border border-border text-foreground hover:bg-blue-600 hover:text-white hover:border-transparent"
                          : "bg-blue-600 text-white hover:bg-blue-500 shadow-md shadow-blue-600/10"
                      )}
                    >
                      <Link prefetch={false} href={`/reading/${item.id}`}>
                        {isStarted ? t("reading.continueReading") : t("reading.startReading")}
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          </div>
          <PaginationBar
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={totalItems}
            startItem={startItem}
            endItem={endItem}
            onPageChange={handlePageChange}
          />
        </>
      )}
    </div>
  );
}
