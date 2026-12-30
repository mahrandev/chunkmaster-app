"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Captions, CheckCircle2, Clock, Sparkles } from "lucide-react";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import { SHADOWING_CLIPS, type ShadowingClip } from "@/data/shadowing-clips";
import { isLevelUnlocked } from "@/lib/active-level";
import { useTranslation } from "@/hooks/use-translation";
import { trackEvent } from "@/lib/analytics";
import {
  CourseLevelHeader,
  type CourseStatusFilter,
} from "@/components/courses/course-level-header";
import { ShareButton } from "@/components/shared/share-button";
import { CourseArtIcon } from "@/components/shared/course-art-icon";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PaginationBar } from "@/components/shared/pagination-bar";
import { paginateItems } from "@/lib/pagination";

const PAGE_SIZE = 9;
const EMPTY_COMPLETED_IDS: string[] = [];

const CEFR_BADGE_CLASSES: Record<ShadowingClip["difficulty"], string> = {
  A1: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25",
  A2: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/25",
  B1: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
  B2: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/25",
};

interface ShadowingGalleryClientProps {
  initialLevel?: CurriculumLevel;
  hubLevel?: CurriculumLevel | null;
  maxUnlockedLevel?: CurriculumLevel;
  initialCompletedIds?: string[];
  isGuest?: boolean;
}

export function ShadowingGalleryClient({
  initialLevel = "A1",
  hubLevel = null,
  maxUnlockedLevel = "B2",
  initialCompletedIds = EMPTY_COMPLETED_IDS,
  isGuest = true,
}: ShadowingGalleryClientProps = {}) {
  const { t, isRTL } = useTranslation();
  const [selectedLevel, setSelectedLevel] =
    useState<CurriculumLevel>(initialLevel);
  const [prevInitialLevel, setPrevInitialLevel] =
    useState<CurriculumLevel>(initialLevel);
  const [statusFilter, setStatusFilter] = useState<CourseStatusFilter>("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  if (initialLevel !== prevInitialLevel) {
    setPrevInitialLevel(initialLevel);
    setSelectedLevel(initialLevel);
    setCurrentPage(1);
  }
  const [completedIds, setCompletedIds] = useState<string[]>(initialCompletedIds);
  const [prevCompletedProp, setPrevCompletedProp] = useState<string[]>(initialCompletedIds);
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
        const maybeTable = db.guestLessonCompletions;
        if (!maybeTable || typeof maybeTable.where !== "function") return;
        const rows = await maybeTable.where("contentType").equals("SHADOWING").toArray();
        if (active) {
          setCompletedIds(rows.map((r) => r.contentId));
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isGuest]);

  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);

  const unlockedClips = useMemo(
    () =>
      SHADOWING_CLIPS.filter((c) =>
        isLevelUnlocked(c.difficulty, maxUnlockedLevel)
      ),
    [maxUnlockedLevel]
  );

  const levelCounts = useMemo(
    () => ({
      A1: SHADOWING_CLIPS.filter((c) => c.difficulty === "A1").length,
      A2: SHADOWING_CLIPS.filter((c) => c.difficulty === "A2").length,
      B1: SHADOWING_CLIPS.filter((c) => c.difficulty === "B1").length,
      B2: SHADOWING_CLIPS.filter((c) => c.difficulty === "B2").length,
    }),
    []
  );

  const effectiveSelectedLevel = !isLevelUnlocked(
    selectedLevel,
    maxUnlockedLevel
  )
    ? maxUnlockedLevel
    : selectedLevel;

  const filteredClips = useMemo(() => {
    return unlockedClips.filter((clip) => {
      if (clip.difficulty !== effectiveSelectedLevel) {
        return false;
      }
      const done = completedSet.has(clip.id);
      if (statusFilter === "COMPLETED") return done;
      if (statusFilter === "IN_PROGRESS") return !done;
      return true;
    });
  }, [completedSet, effectiveSelectedLevel, statusFilter, unlockedClips]);

  const {
    items: paginatedClips,
    safePage,
    totalPages,
    totalItems,
    startItem,
    endItem,
  } = paginateItems(filteredClips, currentPage, PAGE_SIZE);

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12 font-outfit">
      {/* Back to Home (when not coming from a specific hub level) */}
      {!hubLevel && (
        <div>
          <Button
            asChild
            variant="ghost"
            className="text-muted-foreground hover:text-foreground text-xs font-semibold gap-1.5 px-0"
          >
            <Link prefetch={false} href="/">
              {isRTL ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
              {t("nav.backToLearn")}
            </Link>
          </Button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 rounded-full bg-rose-500/10 text-rose-700 dark:text-rose-300 px-3 py-1 text-xs font-bold border border-rose-500/20">
            <CourseArtIcon course="shadowing" className="size-5 -my-0.5" />
            <span>{t("practice.shadowing.badge")}</span>
          </div>
          <h1 className="text-3xl font-extrabold text-foreground tracking-tight sm:text-4xl">
            {t("practice.shadowing.galleryTitle")}
          </h1>
          <p className="text-muted-foreground text-sm max-w-2xl leading-relaxed">
            {t("practice.shadowing.gallerySubtitle")}
          </p>
        </div>

        <ShareButton
          path="/practice/shadowing?utm_source=shadowing_share&utm_medium=referral"
          label={isRTL ? "شارك التدريب" : "Share Shadowing"}
          title="ChunkMaster Animation Shadowing"
          text={
            isRTL
              ? "جرّب تدريب النطق (Shadowing) بالأنيميشن لمدة 30 ثانية مع ترجمة إنجليزي وعربي وحفظ الكلمات مجاناً على ChunkMaster:"
              : "Practice English pronunciation in 30 seconds with Animation Shadowing & dual EN/AR captions free on ChunkMaster:"
          }
          eventContext="shadowing_gallery"
          className="rounded-xl text-xs font-bold gap-1.5 shrink-0 self-start"
        />
      </div>

      {/* CEFR Level Filter Bar */}
      <div className="space-y-3 border-b border-border/40 pb-4">
        <CourseLevelHeader
          activeLevel={effectiveSelectedLevel}
          onLevelChange={(level) => {
            setSelectedLevel(level);
            setCurrentPage(1);
          }}
          hubLevel={hubLevel}
          maxUnlockedLevel={maxUnlockedLevel}
          counts={levelCounts}
          statusFilter={statusFilter}
          onStatusFilterChange={(status) => {
            setStatusFilter(status);
            setCurrentPage(1);
          }}
          showStatusFilter={true}
          statusNotCompletedLabel={t("courses.statusNotCompleted")}
          resultsCount={filteredClips.length}
        />
        <span className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-blue-500" />
          {t("practice.shadowing.starterNote")}
        </span>
      </div>

      {/* Clips Grid */}
      {filteredClips.length === 0 ? (
        <Card className="border-dashed border-border/70 bg-card/40 py-14 text-center rounded-2xl">
          <CardContent className="space-y-2">
            <p className="font-semibold text-foreground text-sm">
              {t("practice.shadowing.emptyFilterTitle")}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("practice.shadowing.emptyFilterDesc")}
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {paginatedClips.map((clip) => (
            <Card
              key={clip.id}
              className="border-border/60 bg-card hover:border-blue-500/35 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between overflow-hidden rounded-2xl group"
            >
              <CardContent className="p-4 sm:p-5 flex flex-col justify-between h-full space-y-5">
                {/* Thumbnail Preview */}
                <div className="relative aspect-video rounded-xl overflow-hidden bg-zinc-950">
                  <Image
                    src={clip.thumbnailUrl}
                    alt={isRTL ? clip.titleAr : clip.titleEn}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    unoptimized
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15" />

                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <Badge className="bg-black/60 backdrop-blur-sm text-white border-none text-[10px] font-bold gap-1">
                      <Clock className="size-3" />
                      {clip.durationSeconds}s
                    </Badge>
                    <div className="flex items-center gap-1.5">
                      {completedSet.has(clip.id) && (
                        <Badge className="bg-emerald-600/90 text-white border-none text-[10px] font-bold gap-1">
                          <CheckCircle2 className="size-3" />
                          <span>100%</span>
                        </Badge>
                      )}
                      <Badge
                        className={cn(
                          "border text-[10px] font-extrabold uppercase",
                          CEFR_BADGE_CLASSES[clip.difficulty]
                        )}
                      >
                        {clip.difficulty}
                      </Badge>
                    </div>
                  </div>

                  <div className="absolute bottom-2.5 left-3 right-3">
                    <p className="text-[10px] text-white/75 font-semibold uppercase tracking-wider truncate">
                      {clip.showTitle}
                    </p>
                  </div>
                </div>

                {/* Metadata */}
                <div className="space-y-2.5 flex-1">
                  <h2 className="font-bold text-base text-foreground leading-snug">
                    {isRTL ? clip.titleAr : clip.titleEn}
                  </h2>
                  <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                    {isRTL ? clip.descriptionAr : clip.descriptionEn}
                  </p>
                </div>

                {/* Footer Info & Launch Button */}
                <div className="space-y-3 pt-2 border-t border-border/40">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <Captions className="size-3.5 text-blue-500" />
                      {t("practice.shadowing.subtitleModesTag")}
                    </span>
                    <span className="font-semibold text-foreground">
                      {clip.cues.length} {t("practice.shadowing.linesCount")}
                    </span>
                  </div>
                  <Button
                    asChild
                    className="w-full font-bold text-xs rounded-xl py-5 bg-blue-600 text-white hover:bg-blue-500 shadow-md shadow-blue-600/10"
                  >
                    <Link
                      prefetch={false}
                      href={`/practice/shadowing/${encodeURIComponent(clip.id)}`}
                      onClick={() =>
                        trackEvent("shadowing_played", {
                          clipId: clip.id,
                          difficulty: clip.difficulty,
                        })
                      }
                    >
                      {t("practice.shadowing.startClip")}
                    </Link>
                  </Button>
                </div>
                </CardContent>
              </Card>
            ))}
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
