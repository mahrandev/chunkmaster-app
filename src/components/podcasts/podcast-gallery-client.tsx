"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Headphones, Layers, Mic, Sparkles } from "lucide-react";
import {
  PODCAST_SHOWS,
  type PodcastEpisodeMeta,
  type PodcastShowMeta,
} from "@/data/podcasts";
import { PodcastAccentBadge } from "@/components/podcasts/podcast-accent-badge";
import { PodcastArtIcon } from "@/components/shared/course-art-icon";
import { Badge } from "@/components/ui/badge";
import { useTranslation } from "@/hooks/use-translation";
import { resolveStaticMediaUrl } from "@/lib/media-cdn";
import { cn } from "@/lib/utils";

export interface PodcastGalleryClientProps {
  shows?: readonly PodcastShowMeta[];
  episodes: readonly PodcastEpisodeMeta[];
}

export function PodcastGalleryClient({
  shows = PODCAST_SHOWS,
  episodes,
}: PodcastGalleryClientProps) {
  const { locale, t, isRTL } = useTranslation();
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});

  const showEpisodeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ep of episodes) {
      counts[ep.showId] = (counts[ep.showId] ?? 0) + 1;
    }
    return counts;
  }, [episodes]);

  const handleCoverError = (coverKey: string) => {
    setFailedCovers((prev) =>
      prev[coverKey] ? prev : { ...prev, [coverKey]: true }
    );
  };

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Hero Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-border/80 bg-card p-6 shadow-sm">
        <div className="flex items-start gap-4 min-w-0">
          <PodcastArtIcon className="size-13 rounded-2xl shadow-md shrink-0" />
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
                {t("podcasts.title")}
              </h1>
              <Badge className="bg-zinc-900/10 text-zinc-800 dark:bg-zinc-100/10 dark:text-zinc-200 border border-zinc-500/25 text-[11px] font-bold">
                {t("podcasts.badge")}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed max-w-2xl">
              {t("podcasts.subtitle")}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-muted-foreground shrink-0">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-3 py-1">
            <Layers className="size-3.5 text-rose-500" />
            {t("podcasts.showCount", { count: shows.length })}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/40 px-3 py-1">
            <Headphones className="size-3.5 text-amber-500" />
            {t("podcasts.episodeCount", { count: episodes.length })}
          </span>
        </div>
      </section>

      {/* Shows Directory — Two Clean Topic Cover Boxes */}
      <section className="space-y-4">
        <div className="space-y-0.5 min-w-0">
          <h2 className="text-lg font-extrabold tracking-tight text-foreground">
            {t("podcasts.showsHeading")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("podcasts.showsSubtitle")}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {shows.map((show) => {
            const epCount = showEpisodeCounts[show.id] ?? 0;
            const coverFailed = Boolean(failedCovers[`show:${show.id}`]);
            const showTitle = isRTL ? show.titleAr : show.titleEn;
            const showTagline = isRTL ? show.taglineAr : show.taglineEn;
            const showCategory = isRTL ? show.categoryAr : show.categoryEn;
            const showFormat = isRTL ? show.formatStyleAr : show.formatStyleEn;

            return (
              <Link
                key={show.id}
                prefetch={false}
                href={`/podcasts/shows/${show.id}`}
                data-testid={`podcast-show-card-${show.id}`}
                className="group relative flex flex-col overflow-hidden rounded-3xl border border-border/80 bg-card shadow-[0_1px_3px_rgba(15,23,42,0.06)] dark:border-border/60 dark:shadow-none text-start transition-all duration-200 hover:border-blue-500/45 hover:shadow-xl w-full min-w-0"
              >
                {/* Big Atmospheric Cover Artwork */}
                <div
                  className={cn(
                    "relative h-56 sm:h-64 w-full overflow-hidden bg-gradient-to-br",
                    show.accentGradient
                  )}
                >
                  {!coverFailed && (
                    <img
                      src={resolveStaticMediaUrl(show.coverImage)}
                      alt={showTitle}
                      loading="lazy"
                      onError={() => handleCoverError(`show:${show.id}`)}
                      className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/20"
                  />

                  {/* Top Badges */}
                  <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 p-4">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="rounded-full bg-black/50 backdrop-blur-sm border border-white/15 px-2.5 py-1 text-[10px] font-bold text-zinc-100 truncate">
                        {showCategory}
                      </span>
                      <PodcastAccentBadge
                        accent={show.accent}
                        locale={locale}
                        variant="dark"
                        className="text-[10px] px-2 py-0.5"
                      />
                    </div>

                    {epCount > 0 ? (
                      <span className="rounded-full bg-white/15 backdrop-blur-sm border border-white/20 px-2.5 py-1 text-[10px] font-bold text-white shrink-0">
                        {t("podcasts.episodeCount", { count: epCount })}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 backdrop-blur-sm border border-amber-400/40 px-2.5 py-1 text-[10px] font-bold text-amber-200 shrink-0">
                        <Sparkles className="size-2.5" />
                        {t("podcasts.comingSoon")}
                      </span>
                    )}
                  </div>

                  {/* Bottom Title & Narrator Overlay */}
                  <div className="absolute inset-x-0 bottom-0 z-10 p-5 space-y-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 backdrop-blur-sm border border-white/20 px-2.5 py-0.5 text-[11px] font-bold text-white">
                      <Mic className="size-3 text-sky-300 shrink-0" />
                      <span>
                        {t("podcasts.hostedBy", { name: show.narratorName })}
                      </span>
                    </span>

                    <div className="space-y-0.5">
                      <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                        {showTitle}
                      </h3>
                      <p className="text-xs sm:text-sm text-zinc-200/95 leading-snug line-clamp-2">
                        {showTagline}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Compact Footer Strip */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 bg-card border-t border-border/50 text-xs">
                  <span className="font-semibold text-muted-foreground truncate">
                    {showFormat}
                  </span>
                  <span className="inline-flex items-center gap-1 font-bold text-blue-600 dark:text-sky-400 shrink-0">
                    <span className="truncate max-w-[12rem]">
                      {show.upcomingTitleEn && epCount === 0
                        ? isRTL
                          ? show.upcomingTitleAr
                          : show.upcomingTitleEn
                        : t("podcasts.browseEpisodes")}
                    </span>
                    <ArrowIcon className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
