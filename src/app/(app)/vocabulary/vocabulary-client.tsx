"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  Search,
  Volume2,
  X,
} from "lucide-react";
import {
  getBookCefrLevel,
  type CurriculumLevel,
  type EssentialBookNumber,
} from "@/data/curriculum-levels";
import { isLevelUnlocked } from "@/lib/active-level";
import {
  countEssentialBookCardsFromCategories,
  mergeUserCompletions,
} from "@/lib/completions-merge";
import type {
  BookUnitSummary,
  VocabularySearchResult,
} from "@/types/vocabulary";
import { useDebounce } from "@/hooks/use-debounce";
import { useTranslation } from "@/hooks/use-translation";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { cn } from "@/lib/utils";
import {
  formatNextReviewLabel,
  useSavedChunksLookup,
} from "@/hooks/use-saved-chunks-lookup";
import { ArabicHint } from "@/components/shared/arabic-hint";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { CourseArtIcon } from "@/components/shared/course-art-icon";
import { CourseLevelHeader } from "@/components/courses/course-level-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface EssentialBookSummaryMeta {
  num: EssentialBookNumber;
  levelCode: string;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  totalWords: number;
}

interface VocabularyClientProps {
  booksMeta: EssentialBookSummaryMeta[];
  unitsByBook: Record<number, BookUnitSummary[]>;
  initialLevel?: CurriculumLevel;
  hubLevel: CurriculumLevel | null;
  maxUnlockedLevel?: CurriculumLevel;
  initialCompletedUnitIds?: string[];
  isGuest?: boolean;
}

const EMPTY_COMPLETED_UNIT_IDS: string[] = [];

export function VocabularyClient({
  booksMeta,
  unitsByBook,
  initialLevel = "A1",
  hubLevel,
  maxUnlockedLevel = "B2",
  initialCompletedUnitIds = EMPTY_COMPLETED_UNIT_IDS,
  isGuest = true,
}: VocabularyClientProps) {
  const { locale, t, isRTL } = useTranslation();
  const [selectedLevel, setSelectedLevel] =
    useState<CurriculumLevel>(initialLevel);
  const [prevInitialLevel, setPrevInitialLevel] =
    useState<CurriculumLevel>(initialLevel);
  if (initialLevel !== prevInitialLevel) {
    setPrevInitialLevel(initialLevel);
    setSelectedLevel(initialLevel);
  }
  const [completedUnitIds, setCompletedUnitIds] = useState<string[]>(
    initialCompletedUnitIds
  );
  const [prevCompletedProp, setPrevCompletedProp] = useState<string[]>(
    initialCompletedUnitIds
  );
  if (!isGuest && initialCompletedUnitIds !== prevCompletedProp) {
    setPrevCompletedProp(initialCompletedUnitIds);
    setCompletedUnitIds(initialCompletedUnitIds);
  }

  useEffect(() => {
    if (!isGuest) return;
    let active = true;
    import("@/lib/db/guest-db")
      .then(async ({ getGuestDb }) => {
        const db = getGuestDb();
        const maybeTable = db.guestLessonCompletions;
        const maybeJourneyTable = (
          db as unknown as {
            guestJourneyProgress?: {
              toArray: () => Promise<
                Array<{ level: string; progress: number }>
              >;
            };
          }
        ).guestJourneyProgress;
        const maybeCardsTable = (
          db as unknown as {
            guestCards?: {
              toArray: () => Promise<Array<{ category?: string | null }>>;
            };
          }
        ).guestCards;

        const [lessonRows, journeyRows, guestCards] = await Promise.all([
          maybeTable && typeof maybeTable.where === "function"
            ? maybeTable.where("contentType").equals("VOCAB_UNIT").toArray()
            : Promise.resolve([]),
          maybeJourneyTable && typeof maybeJourneyTable.toArray === "function"
            ? maybeJourneyTable.toArray()
            : Promise.resolve([]),
          maybeCardsTable && typeof maybeCardsTable.toArray === "function"
            ? maybeCardsTable.toArray()
            : Promise.resolve([]),
        ]);

        const { bookCardCounts, cefrCardCounts } =
          countEssentialBookCardsFromCategories(
            guestCards.map((c) => ({ category: c.category }))
          );

        const { completions } = mergeUserCompletions(lessonRows, [], {
          journeyProgress: journeyRows,
          bookCardCounts,
          cefrCardCounts,
        });

        if (active) {
          setCompletedUnitIds(
            completions
              .filter((c) => c.contentType === "VOCAB_UNIT")
              .map((c) => c.contentId)
          );
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isGuest]);

  const completedUnitSet = useMemo(
    () => new Set(completedUnitIds),
    [completedUnitIds]
  );
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebounce(searchQuery, 250);
  const trimmedQuery = debouncedQuery.trim();
  const [searchState, setSearchState] = useState<{
    query: string;
    results: VocabularySearchResult[];
  }>({ query: "", results: [] });

  useEffect(() => {
    if (trimmedQuery.length < 2) {
      return;
    }

    let active = true;
    const controller = new AbortController();

    fetch(`/api/vocabulary/search?q=${encodeURIComponent(trimmedQuery)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : { results: [] }))
      .then((json: { results?: VocabularySearchResult[] }) => {
        if (!active) return;
        setSearchState({
          query: trimmedQuery,
          results: Array.isArray(json.results) ? json.results : [],
        });
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError" && active) {
          setSearchState({ query: trimmedQuery, results: [] });
        }
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [trimmedQuery]);

  const searching =
    trimmedQuery.length >= 2 && searchState.query !== trimmedQuery;
  const searchResults = useMemo(
    () =>
      trimmedQuery.length >= 2 && searchState.query === trimmedQuery
        ? searchState.results
        : [],
    [trimmedQuery, searchState]
  );
  const searchWords = useMemo(
    () => searchResults.map((item) => item.word),
    [searchResults]
  );
  const { getSavedInfo } = useSavedChunksLookup(searchWords, isGuest);

  const unlockedBooks = useMemo(
    () =>
      booksMeta.filter((book) =>
        isLevelUnlocked(getBookCefrLevel(book.num), maxUnlockedLevel)
      ),
    [booksMeta, maxUnlockedLevel]
  );

  const levelCounts = useMemo(() => {
    const counts: Record<CurriculumLevel, number> = {
      A1: 0,
      A2: 0,
      B1: 0,
      B2: 0,
    };
    for (const book of booksMeta) {
      const unitCount = unitsByBook[book.num]?.length ?? 30;
      const lvl = getBookCefrLevel(book.num);
      counts[lvl] = (counts[lvl] ?? 0) + unitCount;
    }
    return counts;
  }, [booksMeta, unitsByBook]);

  const effectiveSelectedLevel = !isLevelUnlocked(
    selectedLevel,
    maxUnlockedLevel
  )
    ? maxUnlockedLevel
    : selectedLevel;

  const filteredBooks = useMemo(
    () =>
      unlockedBooks.filter(
        (book) => getBookCefrLevel(book.num) === effectiveSelectedLevel
      ),
    [unlockedBooks, effectiveSelectedLevel]
  );

  const visibleUnitsCount = useMemo(
    () =>
      filteredBooks.reduce(
        (sum, book) => sum + (unitsByBook[book.num]?.length ?? 30),
        0
      ),
    [filteredBooks, unitsByBook]
  );

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  return (
    <div className="space-y-7 max-w-6xl mx-auto pb-12 font-outfit">
      {/* Header */}
      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-300 px-3 py-1 text-xs font-bold border border-blue-500/20">
          <CourseArtIcon course="vocab" className="size-5 -my-0.5" />
          <span>{t("vocabulary.badge")}</span>
        </div>
        <h1 className="text-3xl font-extrabold text-foreground tracking-tight sm:text-4xl">
          {t("vocabulary.title")}
        </h1>
        <p className="text-muted-foreground text-sm max-w-2xl leading-relaxed">
          {t("vocabulary.subtitle")}
        </p>
      </div>

      {/* Unified Filter Bar & Server-Side Search */}
      <Card className="border border-border/60 bg-card rounded-2xl shadow-sm">
        <CardContent className="p-4 sm:p-5 space-y-4">
          <CourseLevelHeader
            activeLevel={effectiveSelectedLevel}
            onLevelChange={setSelectedLevel}
            hubLevel={hubLevel}
            maxUnlockedLevel={maxUnlockedLevel}
            counts={levelCounts}
            resultsCount={visibleUnitsCount}
            trailing={
              <div className="relative w-full sm:w-72 md:w-80">
                <Search
                  className={cn(
                    "absolute top-1/2 -translate-y-1/2 size-4 text-muted-foreground",
                    isRTL ? "right-3.5" : "left-3.5"
                  )}
                />
                <Input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("vocabulary.searchPlaceholder")}
                  aria-label={t("vocabulary.searchPlaceholder")}
                  className={cn(
                    "h-10 rounded-xl bg-muted/40 border-border/60",
                    isRTL ? "pr-10 pl-10" : "pl-10 pr-10"
                  )}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label={t("common.cancel")}
                    className={cn(
                      "absolute top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground cursor-pointer",
                      isRTL ? "left-3" : "right-3"
                    )}
                  >
                    <X className="size-4" />
                  </button>
                )}
              </div>
            }
          />

          {trimmedQuery.length >= 2 && (
            <div className="space-y-2.5">
              {searching ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground py-2">
                  <Loader2 className="size-4 animate-spin text-blue-500" />
                  <span>{t("common.loading")}</span>
                </div>
              ) : searchResults.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 p-4 text-xs text-muted-foreground flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span>
                    {t("vocabulary.searchEmpty", { query: trimmedQuery })}
                  </span>
                  <Link
                    prefetch={false}
                    href={`/dictionary/${encodeURIComponent(
                      trimmedQuery.replace(/[\u2018\u2019]/g, "'").toLowerCase()
                    )}`}
                    className="font-bold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                  >
                    {t("vocabulary.searchDictionaryLink")}
                  </Link>
                </div>
              ) : (
                <div className="divide-y divide-border/50 rounded-xl border border-border/60 bg-background/60 overflow-hidden">
                  {searchResults.map((item) => {
                    const savedInfo = getSavedInfo(item.word);
                    const nextReview = savedInfo
                      ? formatNextReviewLabel(savedInfo.due, locale)
                      : "";
                    return (
                    <div
                      key={item.id}
                      className="p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-muted/30 transition-colors"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-foreground">
                            {item.word}
                          </span>
                          <WordTypeBadge
                            wordType={item.wordType}
                            size="xs"
                            locale={isRTL ? "ar" : "en"}
                          />
                          {item.ipa && (
                            <span
                              dir="ltr"
                              className="font-mono text-[11px] text-muted-foreground"
                            >
                              /{item.ipa}/
                            </span>
                          )}
                          <Badge variant="secondary" className="text-[10px] font-bold">
                            {item.level} · {t("vocabulary.bookUnitShort", { book: item.book, unit: item.unit })}
                          </Badge>
                          {savedInfo && (
                            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-[10px] font-bold gap-1">
                              <CheckCircle2 className="size-3" />
                              <span>{t("vocabulary.savedToFsrs")}</span>
                              {nextReview ? ` · ${nextReview}` : ""}
                            </Badge>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p dir="ltr" className="text-xs text-muted-foreground line-clamp-1 text-start">
                            {item.meaningEn}
                          </p>
                          <ArabicHint meaningAr={item.meaningAr} size="sm" />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <ListenAccentButton
                          text={item.word}
                          variant="ghost"
                          size="icon"
                          ariaLabel={t("study.listen")}
                          className="size-8 rounded-lg cursor-pointer"
                        >
                          <Volume2 className="size-4" />
                        </ListenAccentButton>
                        {isLevelUnlocked(item.level, maxUnlockedLevel) ? (
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-lg text-xs font-bold gap-1"
                          >
                            <Link prefetch={false} href={`/vocabulary/${item.book}/${item.unit}`}>
                              <span>{t("vocabulary.openUnit")}</span>
                              <ArrowIcon className="size-3.5" />
                            </Link>
                          </Button>
                        ) : (
                          <Badge
                            variant="outline"
                            className="h-8 px-2.5 rounded-lg text-xs font-semibold text-muted-foreground gap-1 border-amber-500/30 bg-amber-500/5"
                          >
                            <Lock className="size-3 text-amber-500" />
                            <span>{t("courses.lockedBadge")}</span>
                          </Badge>
                        )}
                      </div>
                    </div>
                  );
                  })}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Books & 30-Unit Grids */}
      <div className="space-y-8">
        {filteredBooks.map((book) => {
          const bookLevel = getBookCefrLevel(book.num);
          const units = unitsByBook[book.num] ?? [];

          return (
            <section key={book.num} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/25 text-xs font-bold">
                      {bookLevel}
                    </Badge>
                    <h2 className="text-xl font-extrabold text-foreground">
                      {isRTL ? book.titleAr : book.titleEn}
                    </h2>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {isRTL ? book.subtitleAr : book.subtitleEn} ·{" "}
                    {t("vocabulary.bookMetaSummary", {
                      units: units.length,
                      words: book.totalWords,
                    })}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                {units.map((unit) => {
                  const isUnitCompleted = completedUnitSet.has(unit.unitId);
                  return (
                    <Link
                      key={unit.unitId}
                      prefetch={false}
                      href={`/vocabulary/${unit.bookNum}/${unit.unitNum}`}
                      className={cn(
                        "group rounded-xl border bg-card p-3.5 flex flex-col justify-between gap-2.5 transition-all hover:border-blue-500/40 hover:shadow-sm",
                        isUnitCompleted
                          ? "border-emerald-500/35 bg-emerald-500/5"
                          : "border-border/60"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {t("vocabulary.unitLabel", { unit: unit.unitNum })}
                        </span>
                        {isUnitCompleted ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px] font-bold gap-0.5 shrink-0">
                            <CheckCircle2 className="size-3" />
                            <span>100%</span>
                          </Badge>
                        ) : (
                          <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                            {t("vocabulary.wordsBadge", { count: unit.wordCount })}
                          </span>
                        )}
                      </div>

                      <p
                        dir="ltr"
                        className="text-[11px] text-muted-foreground truncate text-start"
                      >
                        {unit.previewWords.join(" · ")}
                      </p>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
