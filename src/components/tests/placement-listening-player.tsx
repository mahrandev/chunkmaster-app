"use client";

import React, { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { toast } from "sonner";
import type { ExamRecording } from "@/data/placement-types";
import {
  ListeningSpeakerStage,
  primeAudioAnalyser,
} from "@/components/listening/listening-speaker-stage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { resolveStaticMediaUrl } from "@/lib/media-cdn";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";

export interface PlacementListeningPlayerProps {
  clip: ExamRecording;
  clipIndex: number;
  totalClips: number;
  playsUsed: number;
  maxPlays: number;
  isActiveClip: boolean;
  onActivateClip: (clipId: string) => void;
  onConsumePlay: (clipId: string) => void;
  children?: React.ReactNode;
}

function formatSeconds(sec: number): string {
  const safe = Number.isFinite(sec) && sec > 0 ? Math.floor(sec) : 0;
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${mins}:${String(rem).padStart(2, "0")}`;
}

export function PlacementListeningPlayer({
  clip,
  clipIndex,
  totalClips,
  playsUsed,
  maxPlays,
  isActiveClip,
  onActivateClip,
  onConsumePlay,
  children,
}: PlacementListeningPlayerProps) {
  const { t, isRTL } = useTranslation();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const charged = useRef(false);
  const request = useRef(0);
  const [isPlayingInternal, setIsPlayingInternal] = useState(false);
  const [hasInProgressPlay, setHasInProgressPlay] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(clip.durationSec);
  const [failed, setFailed] = useState(false);

  const isPlaying = isActiveClip && isPlayingInternal;
  const playsLeft = Math.max(0, maxPlays - playsUsed);
  const canResume = !isPlaying && hasInProgressPlay;
  const progressPercent =
    duration > 0 ? Math.min(100, Math.round((currentTime / duration) * 100)) : 0;

  const cue = clip.cues.find(c => currentTime >= c.startSec && currentTime < c.endSec);
  const activeSpeaker = isPlaying ? clip.speakers.find(s => s.id === cue?.speaker) : null;

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      if (audioRef.current) setCurrentTime(audioRef.current.currentTime);
    }, 60);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!isActiveClip) return;
    return () => {
      audio?.pause();
    };
  }, [isActiveClip]);

  const handleFailure = () => {
    setFailed(true);
    setIsPlayingInternal(false);
    setHasInProgressPlay(charged.current);
  };

  const handleTogglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    const token = ++request.current;
    if (isPlaying) {
      audio.pause();
      setIsPlayingInternal(false);
      return;
    }
    if (!canResume && playsLeft <= 0) {
      toast.error(t("tests.playsExhausted"));
      return;
    }
    onActivateClip(clip.id);
    primeAudioAnalyser(audio);
    if (failed) {
      audio.load();
      setFailed(false);
    }
    if (!canResume) audio.currentTime = 0;
    else if (failed) audio.currentTime = currentTime;
    setIsPlayingInternal(true);
    void audio.play()?.catch((error: unknown) => {
      if (request.current !== token) return;
      if (error instanceof DOMException && error.name === "AbortError") {
        setIsPlayingInternal(false);
        return;
      }
      handleFailure();
    });
  };

  const buttonLabel = isPlaying
    ? t("listening.pause")
    : failed
      ? (isRTL ? "إعادة المحاولة" : "Retry")
      : canResume
        ? t("listening.play")
        : playsUsed > 0 && playsLeft > 0
          ? t("listening.replay")
          : t("tests.playAudio");

  const isButtonDisabled =
    !isPlaying && !canResume && playsLeft <= 0;

  return (
    <Card className="border-border/60 bg-card rounded-2xl overflow-hidden">
      <CardContent className="p-3 sm:p-6 space-y-5">
        <audio
          ref={audioRef}
          src={resolveStaticMediaUrl(clip.audioUrl)}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              setDuration(d);
            }
          }}
          onTimeUpdate={(e) => {
            setCurrentTime(e.currentTarget.currentTime);
          }}
          onPlaying={() => {
            if (!charged.current) {
              charged.current = true;
              onConsumePlay(clip.id);
            }
            setHasInProgressPlay(true);
          }}
          onPause={() => {
            setIsPlayingInternal(false);
          }}
          onEnded={() => {
            charged.current = false;
            setIsPlayingInternal(false);
            setHasInProgressPlay(false);
            setCurrentTime(0);
          }}
          onError={handleFailure}
        />

        {/* Clip header & plays-remaining badge */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
              {isRTL
                ? `مقطع استماع ${clipIndex + 1} من ${totalClips}`
                : `Listening Clip ${clipIndex + 1} of ${totalClips}`}
            </span>
            <h3
              dir="ltr"
              className="text-base font-bold text-foreground text-left"
            >
              {clip.title}
            </h3>
          </div>

          <Badge
            variant="outline"
            data-testid={`clip-plays-badge-${clip.id}`}
            className={cn(
              "text-xs font-bold px-3 py-1 shrink-0",
              playsLeft > 0
                ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
            )}
          >
            {playsLeft > 0
              ? t("tests.playsRemaining", { left: playsLeft })
              : t("tests.playsExhausted")}
          </Badge>
        </div>

        {/* Live Speaker Stage */}
        <ListeningSpeakerStage
          speakers={clip.speakers}
          activeSpeaker={activeSpeaker ?? null}
          isPlaying={isPlaying}
          audioRef={audioRef}
          isRTL={isRTL}
          speakingNowLabel={t("listening.speakingNow")}
          pausedLabel={t("listening.stagePaused")}
          gapLabel={t("listening.stageGap")}
          timeDisplay={`${formatSeconds(currentTime)} / ${formatSeconds(duration)}`}
        />

        {/* Exam-safe controls: Play/Pause + read-only progress bar */}
        <div className="flex items-center gap-3">
          <Button
            type="button"
            data-testid={`clip-play-button-${clip.id}`}
            onClick={handleTogglePlayback}
            disabled={isButtonDisabled}
            className={cn(
              "h-10 px-4 text-xs font-bold rounded-xl gap-2 shrink-0 cursor-pointer",
              isPlaying
                ? "bg-rose-600 hover:bg-rose-500 text-white"
                : "bg-blue-600 hover:bg-blue-500 text-white"
            )}
          >
            {isPlaying ? (
              <Pause className="size-3.5 fill-current" />
            ) : (
              <Play className="size-3.5 fill-current" />
            )}
            <span>{buttonLabel}</span>
          </Button>

          <Progress
            value={progressPercent}
            aria-label={clip.title}
            className="h-2 flex-1 bg-muted pointer-events-none"
          />
        </div>

        {failed && (
          <p role="alert" className="text-sm text-destructive">
            {isRTL ? "تعذّر تشغيل التسجيل. راجع اتصالك وحاول مرة أخرى." : "Audio unavailable. Check your connection and retry."}
          </p>
        )}
        {children}
      </CardContent>
    </Card>
  );
}
