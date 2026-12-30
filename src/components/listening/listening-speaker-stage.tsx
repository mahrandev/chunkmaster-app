"use client";

import React, { useEffect, useMemo, useRef } from "react";
import type { ListeningSpeaker } from "@/data/listening-tracks";
import { resolveStageTargetAmplitude } from "@/lib/listening-stage-wave";
import { cn } from "@/lib/utils";
import { SpeakerAvatar } from "./speaker-avatar";

export interface SpeakerAccentStyle {
  hex: string;
  rgb: [number, number, number];
  ringClass: string;
  textClass: string;
  badgeClass: string;
  bgTintClass: string;
}

export const SPEAKER_ACCENTS: readonly SpeakerAccentStyle[] = [
  {
    hex: "#2563eb",
    rgb: [37, 99, 235],
    ringClass: "border-blue-500 shadow-[0_0_22px_rgba(37,99,235,0.35)]",
    textClass: "text-blue-600 dark:text-blue-400",
    badgeClass:
      "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300",
    bgTintClass: "bg-blue-500/15 text-blue-600 dark:text-blue-300",
  },
  {
    hex: "#f43f5e",
    rgb: [244, 63, 94],
    ringClass: "border-rose-500 shadow-[0_0_22px_rgba(244,63,94,0.35)]",
    textClass: "text-rose-600 dark:text-rose-400",
    badgeClass:
      "border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300",
    bgTintClass: "bg-rose-500/15 text-rose-600 dark:text-rose-300",
  },
  {
    hex: "#10b981",
    rgb: [16, 185, 129],
    ringClass: "border-emerald-500 shadow-[0_0_22px_rgba(16,185,129,0.35)]",
    textClass: "text-emerald-600 dark:text-emerald-400",
    badgeClass:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    bgTintClass: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300",
  },
  {
    hex: "#f59e0b",
    rgb: [245, 158, 11],
    ringClass: "border-amber-500 shadow-[0_0_22px_rgba(245,158,11,0.35)]",
    textClass: "text-amber-600 dark:text-amber-400",
    badgeClass:
      "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    bgTintClass: "bg-amber-500/15 text-amber-600 dark:text-amber-300",
  },
];

export function getSpeakerAccentByIndex(index: number): SpeakerAccentStyle {
  return SPEAKER_ACCENTS[Math.max(0, index) % SPEAKER_ACCENTS.length];
}

interface AudioAnalyserEntry {
  context: AudioContext;
  analyser: AnalyserNode;
  dataArray: Uint8Array<ArrayBuffer>;
}

const audioAnalyserCache = new WeakMap<HTMLAudioElement, AudioAnalyserEntry>();

function getOrCreateAudioAnalyser(
  audioEl: HTMLAudioElement | null
): AudioAnalyserEntry | null {
  if (!audioEl || typeof window === "undefined") return null;
  const existing = audioAnalyserCache.get(audioEl);
  if (existing) {
    // "suspended" or iOS "interrupted" contexts must be resumed inside a gesture
    if (existing.context.state !== "running") {
      void existing.context.resume().catch(() => {});
    }
    return existing;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    const context = new AudioCtx();
    const source = context.createMediaElementSource(audioEl);
    const analyser = context.createAnalyser();
    analyser.fftSize = 128;
    analyser.smoothingTimeConstant = 0.78;
    source.connect(analyser);
    analyser.connect(context.destination);
    const dataArray = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
    const entry = { context, analyser, dataArray };
    audioAnalyserCache.set(audioEl, entry);
    if (context.state !== "running") {
      void context.resume().catch(() => {});
    }
    return entry;
  } catch {
    return null;
  }
}

/**
 * Create/resume the Web Audio analyser for the track audio element.
 * Call this synchronously inside a click/touch handler before `audio.play()`
 * so mobile browsers (iOS Safari especially) allow the AudioContext to run.
 */
export function primeAudioAnalyser(audioEl: HTMLAudioElement | null) {
  return getOrCreateAudioAnalyser(audioEl);
}

export interface ListeningSpeakerStageProps {
  speakers: readonly ListeningSpeaker[];
  activeSpeaker: ListeningSpeaker | null;
  isPlaying: boolean;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  isRTL: boolean;
  speakingNowLabel: string;
  pausedLabel: string;
  gapLabel: string;
  timeDisplay: string;
}

export function ListeningSpeakerStage({
  speakers,
  activeSpeaker,
  isPlaying,
  audioRef,
  isRTL,
  speakingNowLabel,
  pausedLabel,
  gapLabel,
  timeDisplay,
}: ListeningSpeakerStageProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeSpeakerIndex = useMemo(() => {
    if (!activeSpeaker) return -1;
    return speakers.findIndex((spk) => spk.id === activeSpeaker.id);
  }, [speakers, activeSpeaker]);

  const activeAccent =
    activeSpeakerIndex >= 0
      ? getSpeakerAccentByIndex(activeSpeakerIndex)
      : SPEAKER_ACCENTS[0];

  const targetRgbRef = useRef<[number, number, number]>(activeAccent.rgb);
  const isPlayingRef = useRef(isPlaying);
  const hasActiveSpeakerRef = useRef(Boolean(activeSpeaker));

  useEffect(() => {
    targetRgbRef.current = activeAccent.rgb;
    isPlayingRef.current = isPlaying;
    hasActiveSpeakerRef.current = Boolean(activeSpeaker);
  }, [activeAccent.rgb, isPlaying, activeSpeaker]);

  // Connect Web Audio API analyser safely when user starts playing
  useEffect(() => {
    if (!isPlaying) return;
    getOrCreateAudioAnalyser(audioRef.current);
  }, [isPlaying, audioRef]);

  // Fluid glowing wave horizon animation
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let phase = 0;
    let smoothAmp = 0.05;
    const currentRgb: [number, number, number] = [...targetRgbRef.current];

    const syncCanvasSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const nextW = Math.max(240, Math.floor(rect.width * dpr));
      const nextH = Math.max(88, Math.floor(rect.height * dpr));
      if (canvas.width !== nextW || canvas.height !== nextH) {
        canvas.width = nextW;
        canvas.height = nextH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return {
        w: Math.max(240, rect.width || 480),
        h: Math.max(88, rect.height || 104),
      };
    };

    const renderFrame = () => {
      const { w, h } = syncCanvasSize();
      ctx.clearRect(0, 0, w, h);

      const tgt = targetRgbRef.current;
      for (let i = 0; i < 3; i += 1) {
        currentRgb[i] += (tgt[i] - currentRgb[i]) * 0.1;
      }
      const r = Math.round(currentRgb[0]);
      const g = Math.round(currentRgb[1]);
      const b = Math.round(currentRgb[2]);

      const playingNow = isPlayingRef.current;
      const entry = playingNow
        ? audioRef.current
          ? audioAnalyserCache.get(audioRef.current)
          : undefined
        : undefined;
      const analyserRunning = entry?.context.state === "running";
      let measuredAverage: number | null = null;

      if (entry && analyserRunning) {
        entry.analyser.getByteFrequencyData(entry.dataArray);
        let sum = 0;
        const bins = Math.min(entry.dataArray.length, 28);
        for (let i = 0; i < bins; i += 1) {
          sum += entry.dataArray[i];
        }
        measuredAverage = sum / Math.max(1, bins) / 255;
      }

      const targetAmp = resolveStageTargetAmplitude({
        isPlaying: playingNow,
        analyserRunning,
        measuredAverage,
        hasActiveSpeaker: hasActiveSpeakerRef.current,
        phase,
      });

      if (prefersReducedMotion) {
        // Gentle, slower wave instead of a frozen flat line so mobile users
        // with Reduce Motion enabled still see playback feedback.
        smoothAmp += (targetAmp - smoothAmp) * 0.22;
        phase += playingNow ? 0.03 : 0.008;
      } else {
        smoothAmp += (targetAmp - smoothAmp) * (playingNow ? 0.24 : 0.08);
        phase += playingNow ? 0.075 : 0.018;
      }

      const midY = h * 0.56;

      // Soft horizon glow behind the wave
      const radial = ctx.createRadialGradient(
        w * 0.5,
        midY,
        6,
        w * 0.5,
        midY,
        w * 0.48
      );
      radial.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.24 + smoothAmp * 0.26})`);
      radial.addColorStop(0.6, `rgba(${r}, ${g}, ${b}, ${0.07 + smoothAmp * 0.09})`);
      radial.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, w, h);

      const layers = [
        { freq: 0.014, speed: 1.0, scale: 1.0, alpha: 0.85, width: 2.4 },
        { freq: 0.022, speed: -1.3, scale: 0.65, alpha: 0.45, width: 1.7 },
        { freq: 0.009, speed: 0.6, scale: 0.42, alpha: 0.28, width: 1.3 },
      ];

      const motionScale = prefersReducedMotion ? 0.6 : 1;
      for (const layer of layers) {
        ctx.beginPath();
        const maxLift = h * 0.38 * smoothAmp * layer.scale * motionScale;
        for (let x = 0; x <= w; x += 4) {
          const normX = (x / w) * 2 - 1;
          const envelope = Math.exp(-normX * normX * 2.8);
          const waveY =
            Math.sin(x * layer.freq + phase * layer.speed) *
            Math.cos(x * layer.freq * 0.5 - phase * 0.55) *
            maxLift *
            envelope;
          const y = midY + waveY;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${layer.alpha})`;
        ctx.lineWidth = layer.width;
        ctx.stroke();

        if (layer === layers[0]) {
          ctx.lineTo(w, h);
          ctx.lineTo(0, h);
          ctx.closePath();
          const fillGrad = ctx.createLinearGradient(0, midY - maxLift, 0, h);
          fillGrad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${0.14 + smoothAmp * 0.12})`);
          fillGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = fillGrad;
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(renderFrame);
    };

    renderFrame();

    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [audioRef]);

  const indicatorLabel =
    isPlaying && activeSpeaker
      ? speakingNowLabel.replace("{name}", activeSpeaker.name)
      : isPlaying
        ? gapLabel
        : pausedLabel;

  return (
    <div
      data-testid="live-speaker-stage"
      data-active-speaker={activeSpeaker?.id ?? ""}
      className="relative overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-b from-blue-50/75 via-background to-muted/40 dark:from-blue-950/35 dark:via-zinc-950/90 dark:to-zinc-950 px-4 pt-4 pb-2"
    >
      {/* Top row: timestamp badge */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div
          data-testid="live-speaker-indicator"
          className={cn(
            "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-bold transition-colors motion-reduce:transition-none",
            isPlaying && activeSpeaker
              ? activeAccent.badgeClass
              : "border-border/70 bg-background/80 text-muted-foreground"
          )}
        >
          <span
            className="inline-flex items-end gap-0.5 h-3"
            aria-hidden="true"
          >
            <span
              className={cn(
                "w-0.5 rounded-full bg-current transition-all",
                isPlaying && activeSpeaker
                  ? "h-3 animate-pulse motion-reduce:animate-none"
                  : "h-1.5 opacity-60"
              )}
            />
            <span
              className={cn(
                "w-0.5 rounded-full bg-current transition-all",
                isPlaying && activeSpeaker
                  ? "h-2 animate-pulse [animation-delay:150ms] motion-reduce:animate-none"
                  : "h-2.5 opacity-60"
              )}
            />
            <span
              className={cn(
                "w-0.5 rounded-full bg-current transition-all",
                isPlaying && activeSpeaker
                  ? "h-3 animate-pulse [animation-delay:300ms] motion-reduce:animate-none"
                  : "h-1.5 opacity-60"
              )}
            />
          </span>
          <span>{indicatorLabel}</span>
          {isPlaying && activeSpeaker && (
            <span className="font-normal opacity-80 hidden sm:inline">
              · {isRTL ? activeSpeaker.roleAr : activeSpeaker.roleEn}
            </span>
          )}
        </div>

        <span
          dir="ltr"
          className="tabular-nums text-xs font-bold text-foreground bg-background/80 border border-border/60 rounded-full px-2.5 py-1 shrink-0"
        >
          {timeDisplay}
        </span>
      </div>

      {/* Active Speaker Cast Dock (supports 2–4 speakers) */}
      <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6 pb-1">
        {speakers.map((spk, idx) => {
          const accent = getSpeakerAccentByIndex(idx);
          const isSpeakingNow = isPlaying && activeSpeaker?.id === spk.id;
          const isIdle = !isPlaying || !activeSpeaker;

          return (
            <div
              key={spk.id}
              data-testid={`speaker-node-${spk.id}`}
              data-speaking={isSpeakingNow ? "true" : "false"}
              className={cn(
                "flex flex-col items-center gap-1.5 min-w-[82px] transition-all duration-300 motion-reduce:transition-none",
                isSpeakingNow
                  ? "scale-105 opacity-100"
                  : isIdle
                    ? "scale-100 opacity-90"
                    : "scale-95 opacity-55"
              )}
            >
              <div
                className={cn(
                  "relative size-12 sm:size-14 rounded-full border-2 flex items-center justify-center bg-card transition-all duration-300 motion-reduce:transition-none",
                  isSpeakingNow ? accent.ringClass : "border-border/70"
                )}
              >
                <div className="size-10 sm:size-11 rounded-full">
                  <SpeakerAvatar speaker={spk} accent={accent} />
                </div>
                {isSpeakingNow && (
                  <span
                    aria-hidden="true"
                    className="absolute -inset-1.5 rounded-full border-2 border-current opacity-40 animate-ping motion-reduce:animate-none pointer-events-none"
                    style={{ color: accent.hex }}
                  />
                )}
              </div>
              <div className="text-center leading-tight">
                <p
                  className={cn(
                    "text-xs font-extrabold",
                    isSpeakingNow ? accent.textClass : "text-foreground"
                  )}
                >
                  {spk.name}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {isRTL ? spk.roleAr : spk.roleEn}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Glowing Wave Horizon */}
      <div className="w-full h-24 sm:h-28 -mx-1 pointer-events-none">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="w-full h-full block"
        />
      </div>
    </div>
  );
}
