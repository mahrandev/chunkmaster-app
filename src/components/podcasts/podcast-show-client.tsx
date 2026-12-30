"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  Headphones,
  Mic,
  Search,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import type { PodcastEpisodeMeta, PodcastShowMeta } from "@/data/podcasts";
import { PodcastAccentBadge } from "@/components/podcasts/podcast-accent-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/hooks/use-translation";
import {
  formatFileSizeMb,
  formatPodcastClock,
  getPodcastAccentMeta,
} from "@/lib/podcast-loader";
import { resolveStaticMediaUrl } from "@/lib/media-cdn";
import {
  isPodcastCachedOffline,
  triggerPodcastFileDownload,
} from "@/lib/podcast-offline";
import {
  getAllPodcastProgress,
  type PodcastProgressMap,
} from "@/lib/podcast-progress";
import { cn } from "@/lib/utils";

export interface PodcastShowClientProps {
  show: PodcastShowMeta;
  episodes: readonly PodcastEpisodeMeta[];
}

export function PodcastShowClient({ show, episodes }: PodcastShowClientProps) {
  const { locale, t, isRTL } = useTranslation();
  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const [searchQuery, setSearchQuery] = useState("");
  const [progressMap, setProgressMap] = useState<PodcastProgressMap>({});
  const [offlineMap, setOfflineMap] = useState<Record<string, boolean>>({});
  const [failedCovers, setFailedCovers] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    Promise.all(
      episodes.map(
        async (ep) =>
          [ep.slug, await isPodcastCachedOffline(resolveStaticMediaUrl(ep.audioUrl))] as const
      )
    )
      .then((entries) => {
        if (!active) return;
        setProgressMap(getAllPodcastProgress());
        setOfflineMap(Object.fromEntries(entries));
      })
      .catch(() => {
        if (active) setProgressMap(getAllPodcastProgress());
      });
    return () => {
      active = false;
    };
  }, [episodes]);

  const filteredEpisodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return episodes;
    return episodes.filter(
      (ep) =>
        ep.titleEn.toLowerCase().includes(q) ||
        ep.titleAr.toLowerCase().includes(q) ||
        ep.descriptionEn.toLowerCase().includes(q) ||
        ep.descriptionAr.toLowerCase().includes(q) ||
        ep.topicEn.toLowerCase().includes(q) ||
        ep.topicAr.toLowerCase().includes(q)
    );
  }, [episodes, searchQuery]);

  const handleCoverError = (key: string) => {
    setFailedCovers((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const handleQuickDownload = (
    e: React.MouseEvent,
    episode: PodcastEpisodeMeta
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const size = formatFileSizeMb(episode.fileSizeBytes);
    toast.info(t("podcasts.downloadStartedToast", { size }));
    void triggerPodcastFileDownload(resolveStaticMediaUrl(episode.audioUrl), episode.downloadFilename);
  };

  const showTitle = isRTL ? show.titleAr : show.titleEn;
  const showDesc = isRTL ? show.descriptionAr : show.descriptionEn;
  const showCategory = isRTL ? show.categoryAr : show.categoryEn;
  const showFormat = isRTL ? show.formatStyleAr : show.formatStyleEn;
  const showCoverFailed = Boolean(failedCovers[`show:${show.id}`]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Back to All Shows */}
      <div>
        <Link
          prefetch={false}
          href="/podcasts"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground hover:text-foreground transition-colors"
        >
          <BackIcon className="size-3.5" />
          <span>{t("podcasts.backToShows")}</span>
        </Link>
      </div>

      {/* Compact Show Header */}
      <section className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 rounded-3xl border border-border/80 bg-card p-5 sm:p-6 shadow-sm dark:border-border/60">
        <div
          className={cn(
            "relative size-20 sm:size-24 rounded-2xl overflow-hidden shrink-0 border border-border/50 bg-gradient-to-br",
            show.accentGradient
          )}
        >
          {!showCoverFailed && (
            <img
              src={resolveStaticMediaUrl(show.coverImage)}
              alt={showTitle}
              loading="lazy"
              onError={() => handleCoverError(`show:${show.id}`)}
              className="size-full object-cover"
            />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground">
              {showTitle}
            </h1>
            <PodcastAccentBadge accent={show.accent} locale={locale} />
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-bold text-blue-700 dark:text-sky-300">
              <Mic className="size-3 shrink-0" />
              {t("podcasts.hostedBy", { name: show.narratorName })}
            </span>
          </div>

          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-2xl">
            {showDesc}
          </p>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-muted-foreground">
            <span>{showCategory}</span>
            <span aria-hidden="true">·</span>
            <span>{showFormat}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <Headphones className="size-3 text-sky-500" />
              {t("podcasts.episodeCount", { count: episodes.length })}
            </span>
          </div>
        </div>
      </section>

      {/* Episodes Area */}
      {episodes.length === 0 ? (
        <div
          data-testid="podcast-coming-soon"
          className={cn(
            "relative overflow-hidden rounded-3xl border border-border/60 p-8 sm:p-10 text-center text-white shadow-lg bg-gradient-to-br",
            show.accentGradient
          )}
        >
          <div className="relative z-10 max-w-lg mx-auto space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/40 px-3 py-1 text-xs font-bold text-amber-200">
                <Sparkles className="size-3.5" />
                {t("podcasts.comingSoon")}
              </span>
              <PodcastAccentBadge
                accent={show.accent}
                locale={locale}
                variant="dark"
              />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-3 py-1 text-xs font-bold text-white">
                <Mic className="size-3 text-rose-300" />
                {show.narratorName}
              </span>
            </div>

            <div className="space-y-1.5">
              {(show.upcomingTitleEn || show.upcomingTitleAr) && (
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                  {t("podcasts.comingSoonEpisode", {
                    title: isRTL
                      ? show.upcomingTitleAr ?? show.upcomingTitleEn ?? ""
                      : show.upcomingTitleEn ?? "",
                  })}
                </h2>
              )}
              <p className="text-xs sm:text-sm text-zinc-200/90 leading-relaxed">
                {t("podcasts.comingSoonEmpty")}
              </p>
            </div>

            <div className="pt-1">
              <Button asChild variant="secondary" className="rounded-full font-bold">
                <Link prefetch={false} href="/podcasts">
                  {t("podcasts.backToShows")}
                </Link>
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <section className="space-y-5">
          {episodes.length > 1 && (
            <div className="relative w-full sm:w-72">
              <Search className="size-3.5 text-muted-foreground absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("podcasts.searchPlaceholder")}
                className="h-9 ps-8 rounded-full text-xs"
              />
            </div>
          )}

          {filteredEpisodes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border/70 bg-muted/20 p-8 text-center text-sm text-muted-foreground">
              {t("podcasts.noMatches")}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-7">
              {filteredEpisodes.map((episode) => {
                const progress = progressMap[episode.slug];
                const isOffline = Boolean(offlineMap[episode.slug]);
                const isCompleted = Boolean(progress?.completedAt);
                const hasResume = Boolean(
                  progress && progress.currentTimeSec > 5 && !isCompleted
                );
                const maxPercent = progress?.maxPercent ?? 0;
                const sizeLabel = formatFileSizeMb(episode.fileSizeBytes);
                const clockLabel = formatPodcastClock(episode.durationSec);
                const accentMeta = getPodcastAccentMeta(episode.accent);
                const accentShort = isRTL
                  ? accentMeta.shortAr
                  : accentMeta.shortEn;
                const rawCover = episode.coverImage ?? show.coverImage;
                const coverSrc = rawCover ? resolveStaticMediaUrl(rawCover) : undefined;
                const coverFailed =
                  !coverSrc || Boolean(failedCovers[`ep:${episode.slug}`]);
                const episodeTitle = isRTL ? episode.titleAr : episode.titleEn;

                return (
                  <Link
                    key={episode.slug}
                    prefetch={false}
                    href={`/podcasts/${episode.slug}`}
                    data-testid={`podcast-episode-row-${episode.slug}`}
                    className="group flex flex-col min-w-0"
                  >
                    {/* YouTube-style 16:9 Rounded Thumbnail */}
                    <div
                      className={cn(
                        "relative aspect-video w-full rounded-xl overflow-hidden bg-gradient-to-br border border-border/40",
                        show.accentGradient
                      )}
                    >
                      {!coverFailed && coverSrc && (
                        <img
                          src={coverSrc}
                          alt={episodeTitle}
                          loading="lazy"
                          onError={() => handleCoverError(`ep:${episode.slug}`)}
                          className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      )}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-black/0 group-hover:bg-black/15 transition-colors"
                      />

                      {isOffline && (
                        <span className="absolute top-2 start-2 z-10 inline-flex items-center gap-1 rounded-md bg-emerald-600/90 backdrop-blur-sm px-1.5 py-0.5 text-[10px] font-bold text-white">
                          <WifiOff className="size-2.5" />
                          {t("podcasts.offlineReady")}
                        </span>
                      )}

                      <span
                        dir="ltr"
                        className="absolute bottom-2 end-2 z-10 rounded-md bg-black/80 px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums leading-none"
                      >
                        {clockLabel}
                      </span>

                      {maxPercent > 0 && (
                        <div className="absolute inset-x-0 bottom-0 z-10 h-[3px] bg-white/25">
                          <div
                            className={cn(
                              "h-full transition-[width] duration-200",
                              isCompleted ? "bg-emerald-500" : "bg-blue-500"
                            )}
                            style={{ width: `${Math.min(100, maxPercent)}%` }}
                          />
                        </div>
                      )}
                    </div>

                    {/* YouTube-style Below-Thumbnail Metadata Row */}
                    <div className="flex items-start gap-3 pt-3 min-w-0">
                      <div
                        className={cn(
                          "size-9 rounded-full overflow-hidden shrink-0 border border-border/60 bg-gradient-to-br flex items-center justify-center text-xs font-extrabold text-white",
                          show.accentGradient
                        )}
                      >
                        {!showCoverFailed ? (
                          <img
                            src={resolveStaticMediaUrl(show.coverImage)}
                            alt={showTitle}
                            loading="lazy"
                            onError={() => handleCoverError(`show:${show.id}`)}
                            className="size-full object-cover"
                          />
                        ) : (
                          <span>{show.narratorName.charAt(0)}</span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <h2 className="text-sm sm:text-[15px] font-bold leading-snug text-foreground line-clamp-2 group-hover:text-blue-600 dark:group-hover:text-sky-400 transition-colors">
                          {episodeTitle}
                        </h2>

                        <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                          <Mic className="size-3 shrink-0 opacity-75" />
                          <span className="truncate">
                            {episode.narratorName} · {showTitle}
                          </span>
                        </p>

                        <p className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span>
                            {t("podcasts.episodeBadge", {
                              num: episode.episodeNumber,
                            })}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span dir="ltr" className="tabular-nums">
                            {sizeLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          {isCompleted ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                              <CheckCircle2 className="size-3" />
                              {t("podcasts.completed")}
                            </span>
                          ) : hasResume ? (
                            <span className="font-semibold text-blue-600 dark:text-sky-400">
                              {t("podcasts.resumeFrom", {
                                time: formatPodcastClock(
                                  progress.currentTimeSec
                                ),
                              })}
                            </span>
                          ) : (
                            <span>{accentShort}</span>
                          )}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => handleQuickDownload(e, episode)}
                        aria-label={t("podcasts.downloadToDevice")}
                        title={`${t("podcasts.downloadToDevice")} (${sizeLabel})`}
                        className="size-8 -me-1 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer shrink-0"
                      >
                        <Download className="size-4" />
                      </button>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
