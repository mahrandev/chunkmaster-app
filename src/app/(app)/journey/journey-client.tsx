"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Briefcase,
  CheckCircle2,
  Layers,
  Loader2,
  Search,
  Volume2,
  X,
} from "lucide-react";
import type {
  CareerSearchResult,
  CareerTrackSummary,
} from "@/lib/career-units";
import { parseCareerUnitId } from "@/lib/career-units";
import { useDebounce } from "@/hooks/use-debounce";
import { useTranslation } from "@/hooks/use-translation";
import {
  formatNextReviewLabel,
  useSavedChunksLookup,
} from "@/hooks/use-saved-chunks-lookup";
import { CareerArtIcon } from "@/components/shared/course-art-icon";
import { CareerTrackIcon, getCareerTrackAccent } from "@/components/career/career-icon";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { ArabicHint } from "@/components/shared/arabic-hint";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

interface CareerGalleryClientProps {
  tracks: CareerTrackSummary[];
}

interface ProgressState {
  completedUnitsByTrack: Record<string, number>;
  savedCountsByTrack: Record<string, number>;
}

const EMPTY_PROGRESS: ProgressState = {
  completedUnitsByTrack: {},
  savedCountsByTrack: {},
};

export function CareerGalleryClient({ tracks }: CareerGalleryClientProps) {
  const { locale, t, isRTL } = useTranslation();
  const { status: sessionStatus } = useSession();
  const isGuest = sessionStatus !== "authenticated";
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  const [progress, setProgress] = useState<ProgressState>(EMPTY_PROGRESS);
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedQuery = useDebounce(searchQuery, 250);
  const trimmedQuery = debouncedQuery.trim();
  const [searchState, setSearchState] = useState<{
    query: string;
    results: CareerSearchResult[];
  }>({ query: "", results: [] });

  const totalUnits = useMemo(
    () => tracks.reduce((sum, track) => sum + track.unitCount, 0),
    [tracks]
  );
  const totalWords = useMemo(
    () => tracks.reduce((sum, track) => sum + track.totalWords, 0),
    [tracks]
  );

  // Load user progress (guest Dexie or authenticated API) once session status resolves
  useEffect(() => {
    if (sessionStatus === "loading") return;
    let active = true;

    const categoryToSlug = new Map<string, string>();
    for (const track of tracks) {
      categoryToSlug.set(track.categoryName, track.topicSlug);
    }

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

          const completedUnitsByTrack: Record<string, number> = {};
          const seenUnitIds = new Set<string>();
          for (const row of lessonRows) {
            if (seenUnitIds.has(row.contentId)) continue;
            seenUnitIds.add(row.contentId);
            const parsed = parseCareerUnitId(row.contentId);
            if (!parsed) continue;
            completedUnitsByTrack[parsed.trackSlug] =
              (completedUnitsByTrack[parsed.trackSlug] ?? 0) + 1;
          }

          const savedCountsByTrack: Record<string, number> = {};
          for (const card of cardRows) {
            if (!card.category) continue;
            const slug = categoryToSlug.get(card.category);
            if (!slug) continue;
            savedCountsByTrack[slug] = (savedCountsByTrack[slug] ?? 0) + 1;
          }

          setProgress({ completedUnitsByTrack, savedCountsByTrack });
        })
        .catch(() => {});

      return () => {
        active = false;
      };
    }

    const controller = new AbortController();
    fetch("/api/career/progress", { signal: controller.signal })
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{
              completedUnitIds?: string[];
              savedCountsByTrack?: Record<string, number>;
            }>)
          : null
      )
      .then((json) => {
        if (!active || !json) return;
        const completedUnitsByTrack: Record<string, number> = {};
        const seenUnitIds = new Set<string>();
        for (const unitId of json.completedUnitIds ?? []) {
          if (seenUnitIds.has(unitId)) continue;
          seenUnitIds.add(unitId);
          const parsed = parseCareerUnitId(unitId);
          if (!parsed) continue;
          completedUnitsByTrack[parsed.trackSlug] =
            (completedUnitsByTrack[parsed.trackSlug] ?? 0) + 1;
        }
        setProgress({
          completedUnitsByTrack,
          savedCountsByTrack: json.savedCountsByTrack ?? {},
        });
      })
      .catch(() => {});

    return () => {
      active = false;
      controller.abort();
    };
  }, [sessionStatus, tracks]);

  // Cross-track live search
  useEffect(() => {
    if (trimmedQuery.length < 2) {
      return;
    }

    let active = true;
    const controller = new AbortController();

    fetch(`/api/career/search?q=${encodeURIComponent(trimmedQuery)}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : { results: [] }))
      .then((json: { results?: CareerSearchResult[] }) => {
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
    () =>
      sessionStatus === "loading"
        ? []
        : searchResults.map((item) => item.word),
    [searchResults, sessionStatus]
  );
  const { getSavedInfo } = useSavedChunksLookup(searchWords, isGuest);

  return (
    <div className="space-y-7 max-w-6xl mx-auto pb-12 font-outfit">
      {/* Hero Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-border/80 bg-card p-6 shadow-sm">
        <div className="flex items-start gap-4 min-w-0">
          <CareerArtIcon className="size-13 rounded-2xl shadow-md shrink-0" />
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                {t("career.title")}
              </h1>
              <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold">
                {t("career.badge")}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
              {t("career.subtitle")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs font-bold text-muted-foreground shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-3 py-1">
            <Briefcase className="size-3.5 text-amber-500" />
            {t("career.tracksCount", { count: tracks.length })}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-3 py-1">
            <Layers className="size-3.5 text-sky-500" />
            {t("career.unitsCount", { count: totalUnits })}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-3 py-1">
            <BookOpen className="size-3.5 text-emerald-500" />
            {t("career.wordsTotal", { count: totalWords })}
          </span>
        </div>
      </section>

      {/* Cross-Track Instant Search */}
      <Card className="border border-border/60 bg-card rounded-2xl shadow-sm">
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-foreground">
                {t("career.searchHeading")}
              </h2>
              <p className="text-xs text-muted-foreground">
                {t("career.searchHint")}
              </p>
            </div>

            <div className="relative w-full sm:w-80 md:w-96 shrink-0">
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
                placeholder={t("career.searchPlaceholder")}
                aria-label={t("career.searchPlaceholder")}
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
          </div>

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
                    {t("career.searchEmpty", { query: trimmedQuery })}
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
                    const trackTitle = isRTL
                      ? item.trackTitleAr
                      : item.trackTitleEn;
                    const topicLabel = isRTL ? item.topicAr : item.topicEn;

                    return (
                      <div
                        key={item.id}
                        className="p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 hover:bg-muted/30 transition-colors"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              dir="ltr"
                              className="font-bold text-sm text-foreground"
                            >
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
                              {trackTitle} · {t("career.unitShort", { unit: item.unitNum })} ({topicLabel})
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
                            <p
                              dir="ltr"
                              className="text-xs text-muted-foreground line-clamp-1 text-start"
                            >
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
                          <Button
                            asChild
                            size="sm"
                            variant="outline"
                            className="h-8 rounded-lg text-xs font-bold gap-1"
                          >
                            <Link
                              prefetch={false}
                              href={`/journey/${item.trackSlug}/${item.unitNum}`}
                            >
                              <span>{t("career.openUnit")}</span>
                              <ArrowIcon className="size-3.5" />
                            </Link>
                          </Button>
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

      {/* 8 Modern Career Track Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {tracks.map((track) => {
          const accent = getCareerTrackAccent(track.topicSlug);
          const title = isRTL ? track.titleAr : track.title;
          const description = isRTL ? track.descriptionAr : track.description;
          const completedUnits = Math.min(
            progress.completedUnitsByTrack[track.topicSlug] ?? 0,
            track.unitCount
          );
          const savedWords = Math.min(
            progress.savedCountsByTrack[track.topicSlug] ?? 0,
            track.totalWords
          );
          const unitPercent =
            track.unitCount > 0
              ? Math.round((completedUnits / track.unitCount) * 100)
              : 0;
          const isCompleted =
            track.unitCount > 0 && completedUnits >= track.unitCount;

          return (
            <div
              key={track.topicSlug}
              data-testid={`career-track-card-${track.topicSlug}`}
              className={cn(
                "group relative flex flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-sm transition-all duration-200 hover:shadow-md",
                accent.hoverBorder
              )}
            >
              {/* Top subtle accent stripe */}
              <div
                aria-hidden="true"
                className={cn(
                  "h-1 w-full bg-gradient-to-r",
                  accent.barGradient
                )}
              />

              {/* Primary clickable area linking to track units */}
              <Link
                prefetch={false}
                href={`/journey/${track.topicSlug}`}
                className="flex-1 p-5 space-y-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-inset"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <CareerTrackIcon
                      iconName={track.iconName}
                      trackSlug={track.topicSlug}
                      className="size-12 rounded-2xl shadow-md transition-transform duration-200 group-hover:scale-105"
                    />
                    <div className="space-y-1 min-w-0">
                      <h2 className="text-lg font-extrabold text-foreground tracking-tight group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors leading-snug">
                        {title}
                      </h2>
                      <p className="text-xs font-semibold text-muted-foreground">
                        {t("career.trackMetaBadge", {
                          units: track.unitCount,
                          words: track.totalWords,
                        })}
                      </p>
                    </div>
                  </div>

                  {isCompleted ? (
                    <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-bold gap-1 shrink-0">
                      <CheckCircle2 className="size-3" />
                      <span>100%</span>
                    </Badge>
                  ) : (
                    <Badge
                      variant="secondary"
                      className="text-[10px] font-bold shrink-0"
                    >
                      {t("career.openBadge")}
                    </Badge>
                  )}
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2">
                  {description}
                </p>

                {/* Sample Unit Topics */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {track.sampleTopics.map((topic) => (
                    <span
                      key={topic.en}
                      className={cn(
                        "inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold",
                        accent.chipBg
                      )}
                    >
                      {isRTL ? topic.ar : topic.en}
                    </span>
                  ))}
                  {track.unitCount > track.sampleTopics.length && (
                    <span className="text-[10px] font-semibold text-muted-foreground px-1">
                      +{track.unitCount - track.sampleTopics.length}
                    </span>
                  )}
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold">
                    <span className="text-foreground tabular-nums">
                      {t("career.unitsCompletedLabel", {
                        done: completedUnits,
                        total: track.unitCount,
                      })}
                    </span>
                    <span className="text-muted-foreground tabular-nums">
                      {t("career.savedWordsLabel", {
                        saved: savedWords,
                        total: track.totalWords,
                      })}
                    </span>
                  </div>
                  <Progress
                    value={unitPercent}
                    className="h-1.5 bg-muted"
                    indicatorClassName={accent.progressIndicator}
                  />
                </div>
              </Link>

              {/* Footer Actions */}
              <div className="flex items-center justify-between gap-2 px-5 py-3 border-t border-border/50 bg-muted/20">
                <Link
                  prefetch={false}
                  href={`/journey/${track.topicSlug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-sky-400 hover:underline"
                >
                  <span>{t("career.browseUnits")}</span>
                  <ArrowIcon className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                </Link>

                <Link
                  prefetch={false}
                  href={`/tests?track=${encodeURIComponent(track.levelCode)}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Award className="size-3.5 text-amber-500" />
                  <span>{t("career.takeTrackExam")}</span>
                </Link>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
