"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ArrowLeft,
  ArrowRight,
  Captions,
  CheckCircle2,
  Download,
  HardDriveDownload,
  Loader2,
  Mic,
  MoreVertical,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Share2,
  Trash2,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { getPodcastShowById, type PodcastEpisodeMeta } from "@/data/podcasts";
import { primeAudioAnalyser } from "@/components/listening/listening-speaker-stage";
import { PodcastAccentBadge } from "@/components/podcasts/podcast-accent-badge";
import { PodcastHorizonWave } from "@/components/podcasts/podcast-horizon-wave";
import { PodcastScriptSheet } from "@/components/podcasts/podcast-script-sheet";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { resolveStaticMediaUrl } from "@/lib/media-cdn";
import { useTranslation } from "@/hooks/use-translation";
import {
  formatFileSizeMb,
  formatPodcastClock,
  getPodcastAccentMeta,
} from "@/lib/podcast-loader";
import {
  cachePodcastOffline,
  getOfflinePodcastBlobUrl,
  isOfflineCacheSupported,
  isPodcastCachedOffline,
  removeOfflinePodcast,
  triggerPodcastFileDownload,
} from "@/lib/podcast-offline";
import {
  getPodcastProgress,
  savePodcastProgress,
} from "@/lib/podcast-progress";
import { cn } from "@/lib/utils";

const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5] as const;

export interface PodcastPlayerClientProps {
  episode: PodcastEpisodeMeta;
  isGuest?: boolean;
}

export function PodcastPlayerClient({
  episode,
  isGuest,
}: PodcastPlayerClientProps) {
  const { status } = useSession();
  const effectiveIsGuest = isGuest ?? status !== "authenticated";
  const { locale, t, isRTL } = useTranslation();
  const BackIcon = isRTL ? ArrowRight : ArrowLeft;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const lastSavedSecRef = useRef(0);
  const hasRestoredCursorRef = useRef(false);

  const resolvedAudioUrl = resolveStaticMediaUrl(episode.audioUrl);
  const [audioSrc, setAudioSrc] = useState<string>(resolvedAudioUrl);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(episode.durationSec);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isScriptOpen, setIsScriptOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isOfflineCached, setIsOfflineCached] = useState(false);
  const [cachingPercent, setCachingPercent] = useState<number | null>(null);
  const [resumedTimeSec, setResumedTimeSec] = useState<number | null>(null);

  const sizeLabel = formatFileSizeMb(episode.fileSizeBytes);
  const displayTitle = isRTL ? episode.titleAr : episode.titleEn;
  const accentMeta = getPodcastAccentMeta(episode.accent);
  const show = getPodcastShowById(episode.showId);
  const showTitle = show ? (isRTL ? show.titleAr : show.titleEn) : undefined;
  const rawCoverSrc = episode.coverImage ?? show?.coverImage;
  const coverSrc = rawCoverSrc ? resolveStaticMediaUrl(rawCoverSrc) : undefined;

  // Check if episode is already saved offline (0 KB playback)
  useEffect(() => {
    let active = true;
    const initOffline = async () => {
      const cached = await isPodcastCachedOffline(resolvedAudioUrl);
      if (!active) return;
      setIsOfflineCached(cached);
      if (cached) {
        const blobUrl = await getOfflinePodcastBlobUrl(resolvedAudioUrl);
        if (!active) {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          return;
        }
        if (blobUrl) {
          blobUrlRef.current = blobUrl;
          setAudioSrc(blobUrl);
        }
      }
    };
    void initOffline();

    return () => {
      active = false;
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, [resolvedAudioUrl]);

  // Restore saved playback position once metadata is ready
  const handleLoadedMetadata = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      setDuration(audio.duration);
    }
    audio.playbackRate = playbackRate;

    if (!hasRestoredCursorRef.current) {
      hasRestoredCursorRef.current = true;
      const saved = getPodcastProgress(episode.slug);
      if (saved && saved.currentTimeSec > 5 && saved.currentTimeSec < (audio.duration || episode.durationSec) - 10) {
        audio.currentTime = saved.currentTimeSec;
        setCurrentTime(saved.currentTimeSec);
        lastSavedSecRef.current = saved.currentTimeSec;
        setResumedTimeSec(saved.currentTimeSec);
      }
    }
  }, [episode.slug, episode.durationSec, playbackRate]);

  // Persist cursor on unmount / tab close
  useEffect(() => {
    const persistNow = () => {
      const audio = audioRef.current;
      if (!audio) return;
      if (audio.currentTime > 1) {
        savePodcastProgress(episode.slug, audio.currentTime, audio.duration || episode.durationSec);
      }
    };
    window.addEventListener("beforeunload", persistNow);
    return () => {
      window.removeEventListener("beforeunload", persistNow);
      persistNow();
    };
  }, [episode.slug, episode.durationSec]);

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      // Prime Web Audio analyser synchronously inside the click gesture (iOS Safari fix)
      primeAudioAnalyser(audio);
      setResumedTimeSec(null);
      void audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, []);

  const handleSeek = useCallback(
    (nextTimeSec: number) => {
      const audio = audioRef.current;
      const maxDur = audio?.duration && Number.isFinite(audio.duration) ? audio.duration : duration;
      const clamped = Math.max(0, Math.min(maxDur, nextTimeSec));
      if (audio) {
        audio.currentTime = clamped;
      }
      setCurrentTime(clamped);
      lastSavedSecRef.current = clamped;
      savePodcastProgress(episode.slug, clamped, maxDur);
    },
    [duration, episode.slug]
  );

  const handleSkip = useCallback(
    (deltaSec: number) => {
      const audio = audioRef.current;
      const base = audio ? audio.currentTime : currentTime;
      handleSeek(base + deltaSec);
    },
    [currentTime, handleSeek]
  );

  const handleCycleSpeed = useCallback(() => {
    const idx = PLAYBACK_RATES.indexOf(playbackRate as (typeof PLAYBACK_RATES)[number]);
    const nextRate = PLAYBACK_RATES[(idx + 1) % PLAYBACK_RATES.length];
    setPlaybackRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  }, [playbackRate]);

  // Register Media Session API for lock-screen / Bluetooth controls
  useEffect(() => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: episode.titleEn,
        artist: `${episode.narratorName} · ${accentMeta.shortEn}`,
        album: show ? `ChunkMaster · ${show.titleEn}` : "ChunkMaster Podcasts",
        artwork: coverSrc ? [{ src: coverSrc }] : undefined,
      });
      navigator.mediaSession.setActionHandler("play", () => {
        const audio = audioRef.current;
        if (audio) void audio.play();
      });
      navigator.mediaSession.setActionHandler("pause", () => {
        audioRef.current?.pause();
      });
      navigator.mediaSession.setActionHandler("seekbackward", (details) => {
        handleSkip(-(details.seekOffset ?? 10));
      });
      navigator.mediaSession.setActionHandler("seekforward", (details) => {
        handleSkip(details.seekOffset ?? 10);
      });
      navigator.mediaSession.setActionHandler("seekto", (details) => {
        if (typeof details.seekTime === "number") {
          handleSeek(details.seekTime);
        }
      });
    } catch {
      // Ignore unsupported MediaSession actions
    }
  }, [episode.titleEn, episode.narratorName, accentMeta.shortEn, show, coverSrc, handleSkip, handleSeek]);

  const handleShare = async () => {
    const url = typeof window !== "undefined" ? window.location.href : `/podcasts/${episode.slug}`;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({
          title: episode.titleEn,
          text: `${episode.titleEn} (${accentMeta.shortEn}) — ChunkMaster Podcasts`,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success(isRTL ? "تم نسخ رابط الحلقة!" : "Episode link copied!");
    } catch {
      // Dismissed share sheet or clipboard denied
    }
  };

  const handleDownloadDevice = async () => {
    toast.info(t("podcasts.downloadStartedToast", { size: sizeLabel }));
    await triggerPodcastFileDownload(resolvedAudioUrl, episode.downloadFilename);
  };

  const handleSaveOffline = async () => {
    if (!isOfflineCacheSupported()) {
      toast.error(t("podcasts.offlineUnsupported"));
      return;
    }
    if (cachingPercent !== null) return;

    setCachingPercent(0);
    const ok = await cachePodcastOffline(resolvedAudioUrl, (pct) => {
      setCachingPercent(pct);
    });
    setCachingPercent(null);

    if (!ok) {
      toast.error(t("podcasts.offlineFailedToast"));
      return;
    }

    setIsOfflineCached(true);
    const blobUrl = await getOfflinePodcastBlobUrl(resolvedAudioUrl);
    if (blobUrl) {
      const audio = audioRef.current;
      const prevTime = audio?.currentTime ?? currentTime;
      const wasPlaying = audio ? !audio.paused : false;
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = blobUrl;
      setAudioSrc(blobUrl);
      // Restore cursor seamlessly once the offline blob URL loads
      window.setTimeout(() => {
        if (!audioRef.current) return;
        audioRef.current.currentTime = prevTime;
        audioRef.current.playbackRate = playbackRate;
        if (wasPlaying) void audioRef.current.play();
      }, 60);
    }
    toast.success(t("podcasts.offlineSavedToast"));
  };

  const handleRemoveOffline = async () => {
    await removeOfflinePodcast(resolvedAudioUrl);
    setIsOfflineCached(false);
    if (blobUrlRef.current) {
      const audio = audioRef.current;
      const prevTime = audio?.currentTime ?? currentTime;
      const wasPlaying = audio ? !audio.paused : false;
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
      setAudioSrc(resolvedAudioUrl);
      window.setTimeout(() => {
        if (!audioRef.current) return;
        audioRef.current.currentTime = prevTime;
        audioRef.current.playbackRate = playbackRate;
        if (wasPlaying) void audioRef.current.play();
      }, 60);
    }
    toast.success(t("podcasts.offlineRemovedToast"));
  };

  const progressRatio = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div
      data-testid="podcast-studio"
      className="relative flex flex-col justify-between w-full max-w-3xl mx-auto min-h-[calc(100svh-10.5rem)] md:min-h-[calc(100svh-8rem)] rounded-2xl md:rounded-3xl border border-slate-200/90 bg-gradient-to-b from-slate-50/70 via-white to-blue-50/35 text-slate-900 shadow-[0_24px_60px_-28px_rgba(37,99,235,0.16),0_4px_16px_-4px_rgba(15,23,42,0.05)] dark:border-white/10 dark:bg-none dark:bg-[#050507] dark:text-white dark:shadow-2xl overflow-hidden"
    >
      {/* Ambient Light Mode aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_45%_at_50%_42%,rgba(37,99,235,0.09)_0%,rgba(14,165,233,0.05)_42%,transparent_75%)] dark:hidden"
      />
      {/* Hidden native audio element with HTTP Range streaming via faststart */}
      <audio
        ref={audioRef}
        src={audioSrc}
        crossOrigin="anonymous"
        preload="metadata"
        onLoadedMetadata={handleLoadedMetadata}
        onPlay={() => setIsPlaying(true)}
        onPause={() => {
          setIsPlaying(false);
          const audio = audioRef.current;
          if (audio) {
            savePodcastProgress(episode.slug, audio.currentTime, audio.duration || episode.durationSec);
          }
        }}
        onWaiting={() => setIsBuffering(true)}
        onPlaying={() => setIsBuffering(false)}
        onCanPlay={() => setIsBuffering(false)}
        onTimeUpdate={(e) => {
          const next = e.currentTarget.currentTime;
          setCurrentTime(next);
          if (Math.abs(next - lastSavedSecRef.current) >= 5) {
            lastSavedSecRef.current = next;
            savePodcastProgress(episode.slug, next, e.currentTarget.duration || episode.durationSec);
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          savePodcastProgress(episode.slug, duration, duration);
        }}
      />

      {/* ── Top Bar ─────────────────────────────────────────────────────── */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-4 sm:px-6 py-4 border-b border-slate-200/70 bg-white/80 backdrop-blur-md dark:border-transparent dark:bg-transparent dark:backdrop-blur-none dark:px-3 dark:sm:px-5 dark:pt-4 dark:pb-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <Link
            prefetch={false}
            href={show ? `/podcasts/shows/${show.id}` : "/podcasts"}
            aria-label={t("podcasts.backToPodcasts")}
            className="size-9.5 sm:size-10 rounded-full flex items-center justify-center border border-slate-200/80 bg-white/90 text-slate-700 shadow-2xs hover:bg-slate-100 hover:text-slate-950 dark:border-transparent dark:bg-transparent dark:shadow-none dark:text-zinc-200 dark:hover:text-white dark:hover:bg-white/10 transition-colors shrink-0"
          >
            <BackIcon className="size-5" />
          </Link>

          <div className="min-w-0 flex-1">
            <h1
              className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:font-semibold dark:text-white truncate"
              title={displayTitle}
            >
              {displayTitle}
            </h1>
            <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
              {showTitle && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-200 bg-blue-50 text-blue-700 dark:border-sky-400/35 dark:bg-sky-500/15 dark:text-sky-200 truncate max-w-[10rem]">
                  {showTitle}
                </span>
              )}
              <span
                data-testid="podcast-narrator-pill"
                className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border border-slate-200/90 bg-slate-100/80 text-slate-700 dark:border-white/15 dark:bg-white/10 dark:text-zinc-100"
              >
                <Mic className="size-2.5 text-blue-600 dark:text-sky-300 shrink-0" />
                {episode.narratorName}
              </span>
              <PodcastAccentBadge
                accent={episode.accent}
                locale={locale}
                className="text-[10px] px-2 py-0.5"
              />
              <span
                dir="ltr"
                className="text-[10px] font-semibold text-slate-500 dark:text-zinc-400 tabular-nums"
              >
                {sizeLabel}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label={t("podcasts.share")}
            title={t("podcasts.share")}
            className="size-9.5 sm:size-10 rounded-full flex items-center justify-center border border-slate-200/80 bg-white/90 text-slate-700 shadow-2xs hover:bg-slate-100 hover:text-slate-950 dark:border-transparent dark:bg-transparent dark:shadow-none dark:text-zinc-200 dark:hover:text-white dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <Share2 className="size-4.5" />
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t("podcasts.moreOptions")}
                className="size-9.5 sm:size-10 rounded-full flex items-center justify-center border border-slate-200/80 bg-white/90 text-slate-700 shadow-2xs hover:bg-slate-100 hover:text-slate-950 dark:border-transparent dark:bg-transparent dark:shadow-none dark:text-zinc-200 dark:hover:text-white dark:hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <MoreVertical className="size-4.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align={isRTL ? "start" : "end"}
              className="w-64 rounded-2xl"
            >
              <DropdownMenuItem
                onClick={() => void handleDownloadDevice()}
                className="gap-2.5 cursor-pointer py-2.5"
              >
                <Download className="size-4 text-sky-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold">
                    {t("podcasts.downloadToDevice")}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {t("podcasts.downloadToDeviceHint", { size: sizeLabel })}
                  </div>
                </div>
              </DropdownMenuItem>

              {isOfflineCached ? (
                <DropdownMenuItem
                  onClick={() => void handleRemoveOffline()}
                  className="gap-2.5 cursor-pointer py-2.5 text-rose-600 dark:text-rose-400"
                >
                  <Trash2 className="size-4 shrink-0" />
                  <span className="text-xs font-semibold">
                    {t("podcasts.removeOffline")}
                  </span>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onClick={() => void handleSaveOffline()}
                  disabled={cachingPercent !== null}
                  className="gap-2.5 cursor-pointer py-2.5"
                >
                  <HardDriveDownload className="size-4 text-emerald-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">
                      {t("podcasts.saveOffline")}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {t("podcasts.saveOfflineHint")}
                    </div>
                  </div>
                </DropdownMenuItem>
              )}

              <DropdownMenuSeparator />

              <DropdownMenuItem
                onClick={() => setIsDetailsOpen(true)}
                className="text-xs font-semibold cursor-pointer py-2"
              >
                {t("podcasts.episodeDetails")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* ── Center Luminous Wave Stage ──────────────────────────────────── */}
      <div className="relative flex-1 flex flex-col items-center justify-center py-1 md:py-6">
        <PodcastHorizonWave
          className="max-md:h-[clamp(3rem,calc(100svh-35rem),14rem)]"
          isPlaying={isPlaying}
          audioRef={audioRef}
        />

        <div className="min-h-7 flex items-center justify-center gap-2 px-4 mt-2">
          {cachingPercent !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-[11px] font-semibold text-sky-700 dark:border-sky-400/30 dark:bg-sky-500/15 dark:text-sky-200 tabular-nums">
              <Loader2 className="size-3 animate-spin" />
              {t("podcasts.cachingOffline", { percent: cachingPercent })}
            </span>
          )}
          {cachingPercent === null && isOfflineCached && (
            <span
              data-testid="podcast-offline-pill"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-200"
            >
              <WifiOff className="size-3" />
              {t("podcasts.offlineReady")}
            </span>
          )}
          {cachingPercent === null && !isOfflineCached && resumedTimeSec !== null && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/75 bg-muted/60 px-3 py-1 text-[11px] font-medium text-muted-foreground dark:border-white/15 dark:bg-white/5 dark:text-zinc-300 tabular-nums">
              {t("podcasts.resumedHint", { time: formatPodcastClock(resumedTimeSec) })}
            </span>
          )}
        </div>
      </div>

      {/* ── Minimalist Bottom Player Controls (NotebookLM style) ────────── */}
      <footer className="relative z-10 px-6 sm:px-10 pt-5 pb-7 space-y-5 border-t border-slate-200/75 bg-white/85 backdrop-blur-md dark:border-transparent dark:bg-transparent dark:backdrop-blur-none dark:pt-2 dark:pb-8 dark:space-y-6">
        {/* 3-Action Row: 1X Speed | Download/Offline | CC Script */}
        <div className="flex items-center justify-around max-w-[15rem] mx-auto rounded-full border border-slate-200/85 bg-slate-100/75 p-1 shadow-2xs dark:max-w-xs dark:rounded-none dark:border-transparent dark:bg-transparent dark:p-0 dark:shadow-none">
          <button
            type="button"
            onClick={handleCycleSpeed}
            aria-label={t("podcasts.speed")}
            data-testid="podcast-speed-btn"
            className="min-w-12 h-10 rounded-full flex items-center justify-center text-xs sm:text-sm font-bold tracking-wide text-slate-700 hover:bg-white hover:text-blue-700 hover:shadow-xs dark:h-11 dark:text-zinc-200 dark:hover:text-white dark:hover:bg-white/10 dark:hover:shadow-none transition-all cursor-pointer tabular-nums"
            dir="ltr"
          >
            {playbackRate}X
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label={t("podcasts.downloadOptions")}
                title={t("podcasts.downloadOptions")}
                data-testid="podcast-download-btn"
                className={cn(
                  "size-10 dark:size-11 rounded-full flex items-center justify-center transition-all cursor-pointer",
                  isOfflineCached
                    ? "text-emerald-600 bg-emerald-500/10 hover:bg-emerald-500/15 dark:text-emerald-400 dark:bg-transparent dark:hover:bg-emerald-500/15"
                    : "text-slate-700 hover:bg-white hover:text-blue-700 hover:shadow-xs dark:text-zinc-200 dark:hover:text-white dark:hover:bg-white/10 dark:hover:shadow-none"
                )}
              >
                {cachingPercent !== null ? (
                  <Loader2 className="size-5 animate-spin text-sky-600 dark:text-sky-400" />
                ) : isOfflineCached ? (
                  <CheckCircle2 className="size-5" />
                ) : (
                  <Download className="size-5" />
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="w-64 rounded-2xl">
              <DropdownMenuItem
                onClick={() => void handleDownloadDevice()}
                className="gap-2.5 cursor-pointer py-2.5"
              >
                <Download className="size-4 text-sky-500 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold">
                    {t("podcasts.downloadToDevice")}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {t("podcasts.downloadToDeviceHint", { size: sizeLabel })}
                  </div>
                </div>
              </DropdownMenuItem>
              {isOfflineCached ? (
                <DropdownMenuItem
                  onClick={() => void handleRemoveOffline()}
                  className="gap-2.5 cursor-pointer py-2.5 text-rose-600 dark:text-rose-400"
                >
                  <Trash2 className="size-4 shrink-0" />
                  <span className="text-xs font-semibold">
                    {t("podcasts.removeOffline")}
                  </span>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem
                  onClick={() => void handleSaveOffline()}
                  disabled={cachingPercent !== null}
                  className="gap-2.5 cursor-pointer py-2.5"
                >
                  <HardDriveDownload className="size-4 text-emerald-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-semibold">
                      {t("podcasts.saveOffline")}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      {t("podcasts.saveOfflineHint")}
                    </div>
                  </div>
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            onClick={() => setIsScriptOpen(true)}
            aria-label={t("podcasts.scriptTitle")}
            title={t("podcasts.scriptTitle")}
            data-testid="podcast-script-btn"
            className={cn(
              "size-10 dark:size-11 rounded-full flex items-center justify-center transition-all cursor-pointer",
              isScriptOpen
                ? "text-blue-700 bg-blue-500/12 ring-1 ring-blue-500/25 dark:text-sky-300 dark:bg-sky-500/15 dark:ring-0"
                : "text-slate-700 hover:bg-white hover:text-blue-700 hover:shadow-xs dark:text-zinc-200 dark:hover:text-white dark:hover:bg-white/10 dark:hover:shadow-none"
            )}
          >
            <Captions className="size-5" />
          </button>
        </div>

        {/* Scrubber Row */}
        <div className="flex items-center gap-3.5" dir="ltr">
          <span
            data-testid="podcast-current-time"
            className="text-xs font-semibold text-slate-500 dark:font-medium dark:text-zinc-300 tabular-nums w-11 text-start"
          >
            {formatPodcastClock(currentTime)}
          </span>

          <div className="relative flex-1 flex items-center h-6">
            <div className="relative w-full h-2 dark:h-1 rounded-full bg-slate-200/90 dark:bg-white/15">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 via-blue-500 to-blue-600 dark:from-sky-400 dark:via-sky-400 dark:to-blue-400 transition-[width] duration-100"
                style={{ width: `${progressRatio}%` }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 size-3.5 rounded-full bg-white border-2 border-blue-600 shadow-sm dark:size-2.5 dark:border-0 dark:bg-sky-300 dark:shadow-[0_0_8px_rgba(56,189,248,0.7)] transition-[left] duration-100"
                style={{ left: `${progressRatio}%` }}
              />
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(1, duration)}
              step={1}
              value={Math.min(currentTime, Math.max(1, duration))}
              onChange={(e) => handleSeek(Number(e.target.value))}
              aria-label={t("podcasts.seekLabel")}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>

          <span className="text-xs font-semibold text-slate-500 dark:font-medium dark:text-zinc-300 tabular-nums w-11 text-end">
            {formatPodcastClock(duration)}
          </span>
        </div>

        {/* Transport Row: -10s | Big Play/Pause | +10s */}
        <div className="flex items-center justify-center gap-10" dir="ltr">
          <button
            type="button"
            onClick={() => handleSkip(-10)}
            aria-label={t("podcasts.back10")}
            data-testid="podcast-back-10"
            className="relative size-12 rounded-full flex items-center justify-center border border-slate-200/85 bg-white text-slate-700 shadow-xs hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-700 dark:border-transparent dark:bg-transparent dark:shadow-none dark:text-zinc-200 dark:hover:text-white dark:hover:bg-white/10 transition-all cursor-pointer"
          >
            <RotateCcw className="size-7 stroke-[1.75]" />
            <span className="absolute text-[9px] font-bold pt-0.5 tabular-nums">
              10
            </span>
          </button>

          <button
            type="button"
            onClick={handleTogglePlay}
            aria-label={isPlaying ? t("podcasts.pause") : t("podcasts.play")}
            data-testid="podcast-play-btn"
            className="size-16 sm:size-18 rounded-full bg-gradient-to-br from-blue-600 via-blue-500 to-sky-500 text-white shadow-[0_12px_28px_-6px_rgba(37,99,235,0.52)] ring-4 ring-blue-500/15 hover:brightness-105 hover:shadow-[0_16px_32px_-6px_rgba(37,99,235,0.62)] active:scale-95 dark:bg-none dark:bg-white/12 dark:hover:bg-white/20 dark:ring-0 dark:shadow-lg flex items-center justify-center transition-all cursor-pointer"
          >
            {isBuffering ? (
              <Loader2 className="size-7 animate-spin" />
            ) : isPlaying ? (
              <Pause className="size-7 fill-current" />
            ) : (
              <Play className="size-7 ms-0.5 fill-current dark:fill-none stroke-[1.8]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => handleSkip(10)}
            aria-label={t("podcasts.forward10")}
            data-testid="podcast-forward-10"
            className="relative size-12 rounded-full flex items-center justify-center border border-slate-200/85 bg-white text-slate-700 shadow-xs hover:border-blue-300 hover:bg-blue-50/70 hover:text-blue-700 dark:border-transparent dark:bg-transparent dark:shadow-none dark:text-zinc-200 dark:hover:text-white dark:hover:bg-white/10 transition-all cursor-pointer"
          >
            <RotateCw className="size-7 stroke-[1.75]" />
            <span className="absolute text-[9px] font-bold pt-0.5 tabular-nums">
              10
            </span>
          </button>
        </div>
      </footer>

      {/* Lazy-Loaded Synced Script Bottom Sheet */}
      <PodcastScriptSheet
        open={isScriptOpen}
        onOpenChange={setIsScriptOpen}
        slug={episode.slug}
        episodeTitle={displayTitle}
        currentTimeSec={currentTime}
        isPlaying={isPlaying}
        audioRef={audioRef}
        isGuest={effectiveIsGuest}
        onPauseAudio={() => {
          audioRef.current?.pause();
          setIsPlaying(false);
        }}
        onResumeAudio={() => {
          const audio = audioRef.current;
          if (!audio || !audio.paused) return;
          primeAudioAnalyser(audio);
          void audio.play().then(() => setIsPlaying(true)).catch(() => {});
        }}
        onSeek={(timeSec) => {
          handleSeek(timeSec);
          if (audioRef.current && audioRef.current.paused) {
            primeAudioAnalyser(audioRef.current);
            void audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
          }
        }}
      />

      {/* Episode Details Dialog */}
      <Dialog open={isDetailsOpen} onOpenChange={setIsDetailsOpen}>
        <DialogContent
          dir={isRTL ? "rtl" : "ltr"}
          className="sm:max-w-md rounded-2xl"
        >
          <DialogHeader>
            <DialogTitle>{episode.titleEn}</DialogTitle>
            <DialogDescription>
              {isRTL ? episode.descriptionAr : episode.descriptionEn}
            </DialogDescription>
          </DialogHeader>
          <dl className="grid grid-cols-2 gap-3 text-xs pt-2">
            {showTitle && (
              <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
                <dt className="text-muted-foreground">{t("podcasts.showLabel")}</dt>
                <dd className="font-bold mt-1 text-foreground">{showTitle}</dd>
              </div>
            )}
            <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
              <dt className="text-muted-foreground">{t("podcasts.narrator")}</dt>
              <dd className="font-bold mt-1 text-foreground inline-flex items-center gap-1">
                <Mic className="size-3.5 text-blue-500 shrink-0" />
                {episode.narratorName}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
              <dt className="text-muted-foreground">{t("podcasts.accentLabel")}</dt>
              <dd className="font-bold mt-1">
                <PodcastAccentBadge accent={episode.accent} locale={locale} detailed />
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
              <dt className="text-muted-foreground">{t("podcasts.durationLabel")}</dt>
              <dd className="font-bold mt-1 tabular-nums" dir="ltr">
                {formatPodcastClock(episode.durationSec)}
              </dd>
            </div>
            <div className="rounded-xl border border-border/60 bg-muted/40 p-3">
              <dt className="text-muted-foreground">{t("podcasts.fileSizeLabel")}</dt>
              <dd className="font-bold mt-1 tabular-nums" dir="ltr">
                {sizeLabel}
              </dd>
            </div>
          </dl>
        </DialogContent>
      </Dialog>
    </div>
  );
}
