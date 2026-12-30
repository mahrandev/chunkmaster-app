"use client";

import React, { useEffect, useRef } from "react";
import { primeAudioAnalyser } from "@/components/listening/listening-speaker-stage";
import { resolveStageTargetAmplitude } from "@/lib/listening-stage-wave";
import { cn } from "@/lib/utils";

export interface PodcastHorizonWaveProps {
  isPlaying: boolean;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  className?: string;
}

/**
 * Minimalist NotebookLM-style glowing horizon wave adapted for both Light and Dark modes.
 * Reacts to live Web Audio frequency energy when available and falls back to
 * a smooth synthetic pulse on iOS Safari / restricted audio contexts.
 */
export function PodcastHorizonWave({
  isPlaying,
  audioRef,
  className,
}: PodcastHorizonWaveProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const analyserEntryRef = useRef<ReturnType<typeof primeAudioAnalyser>>(null);
  const isPlayingRef = useRef(isPlaying);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
    if (isPlaying && audioRef.current) {
      analyserEntryRef.current = primeAudioAnalyser(audioRef.current);
    }
  }, [isPlaying, audioRef]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let isDark =
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark");
    const themeObserver =
      typeof MutationObserver !== "undefined" && typeof document !== "undefined"
        ? new MutationObserver(() => {
            isDark = document.documentElement.classList.contains("dark");
          })
        : null;
    themeObserver?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    let rafId = 0;
    let phase = 0;
    let smoothAmp = 0.04;

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(240, rect.width || 600);
      const cssH = Math.max(160, rect.height || 260);
      const targetW = Math.floor(cssW * dpr);
      const targetH = Math.floor(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w: cssW, h: cssH };
    };

    const render = () => {
      const { w, h } = syncSize();
      ctx.clearRect(0, 0, w, h);

      const playingNow = isPlayingRef.current;
      const entry = playingNow ? analyserEntryRef.current : null;
      const analyserRunning = entry?.context.state === "running";
      let measuredAverage: number | null = null;

      if (entry && analyserRunning) {
        entry.analyser.getByteFrequencyData(entry.dataArray);
        let sum = 0;
        const bins = Math.min(entry.dataArray.length, 32);
        for (let i = 0; i < bins; i += 1) {
          sum += entry.dataArray[i];
        }
        measuredAverage = sum / Math.max(1, bins) / 255;
      }

      const targetAmp = resolveStageTargetAmplitude({
        isPlaying: playingNow,
        analyserRunning,
        measuredAverage,
        hasActiveSpeaker: playingNow,
        phase,
      });

      if (prefersReducedMotion) {
        smoothAmp += (targetAmp - smoothAmp) * 0.2;
        phase += playingNow ? 0.025 : 0.006;
      } else {
        smoothAmp += (targetAmp - smoothAmp) * (playingNow ? 0.22 : 0.07);
        phase += playingNow ? 0.068 : 0.016;
      }

      const midY = h * 0.5;
      const motionScale = prefersReducedMotion ? 0.45 : 1;

      // Ambient nebula halo (obsidian blue/sky in dark, soft contained royal-blue/sky glow in light)
      const haloRadius = isDark
        ? Math.max(w * 0.52, 220)
        : Math.min(w * 0.42, h * 0.48);
      const halo = ctx.createRadialGradient(w * 0.5, midY, 4, w * 0.5, midY, haloRadius);
      if (isDark) {
        halo.addColorStop(0, `rgba(37, 99, 235, ${0.14 + smoothAmp * 0.2})`);
        halo.addColorStop(0.42, `rgba(14, 165, 233, ${0.1 + smoothAmp * 0.14})`);
        halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      } else {
        halo.addColorStop(0, `rgba(37, 99, 235, ${0.08 + smoothAmp * 0.12})`);
        halo.addColorStop(0.45, `rgba(14, 165, 233, ${0.05 + smoothAmp * 0.08})`);
        halo.addColorStop(1, "rgba(255, 255, 255, 0)");
      }
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // Horizontal gradient matching the electric blue -> cyan -> sky ribbon
      const ribbonGrad = ctx.createLinearGradient(0, midY, w, midY);
      if (isDark) {
        ribbonGrad.addColorStop(0, "rgba(56, 189, 248, 0.22)");
        ribbonGrad.addColorStop(0.28, "rgba(56, 189, 248, 0.85)");
        ribbonGrad.addColorStop(0.52, "rgba(96, 165, 250, 0.98)");
        ribbonGrad.addColorStop(0.76, "rgba(34, 211, 238, 0.85)");
        ribbonGrad.addColorStop(1, "rgba(56, 189, 248, 0.22)");
      } else {
        ribbonGrad.addColorStop(0, "rgba(2, 132, 199, 0.16)");
        ribbonGrad.addColorStop(0.24, "rgba(2, 132, 199, 0.86)");
        ribbonGrad.addColorStop(0.5, "rgba(37, 99, 235, 0.94)");
        ribbonGrad.addColorStop(0.74, "rgba(29, 78, 216, 0.9)");
        ribbonGrad.addColorStop(1, "rgba(14, 165, 233, 0.16)");
      }

      const layers = isDark
        ? [
            { freq: 0.012, speed: 1.0, scale: 1.0, alpha: 0.95, width: 2.2, blur: 10 },
            { freq: 0.019, speed: -1.18, scale: 0.68, alpha: 0.52, width: 1.5, blur: 4 },
            { freq: 0.008, speed: 0.58, scale: 0.42, alpha: 0.34, width: 1.1, blur: 0 },
          ]
        : [
            { freq: 0.012, speed: 1.0, scale: 1.0, alpha: 0.96, width: 2.6, blur: 7 },
            { freq: 0.019, speed: -1.18, scale: 0.68, alpha: 0.58, width: 1.7, blur: 3 },
            { freq: 0.008, speed: 0.58, scale: 0.42, alpha: 0.4, width: 1.15, blur: 0 },
          ];

      for (const layer of layers) {
        ctx.save();
        ctx.beginPath();
        const lift = h * 0.2 * (0.14 + smoothAmp * 0.86) * layer.scale * motionScale;

        for (let x = 0; x <= w; x += 3) {
          const norm = (x / w) * 2 - 1;
          const envelope = Math.exp(-norm * norm * 2.25);
          const y =
            midY +
            Math.sin(x * layer.freq + phase * layer.speed) *
              Math.cos(x * layer.freq * 0.45 - phase * 0.45) *
              lift *
              envelope;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        ctx.globalAlpha = layer.alpha;
        ctx.strokeStyle = ribbonGrad;
        ctx.lineWidth = layer.width;
        if (layer.blur > 0) {
          ctx.shadowColor = isDark
            ? "rgba(125, 211, 252, 0.65)"
            : "rgba(37, 99, 235, 0.28)";
          ctx.shadowBlur = layer.blur;
        }
        ctx.stroke();
        ctx.restore();
      }

      // Soft bottom atmospheric reflection (Dark Mode only so Light stays spotless)
      if (isDark) {
        const fade = ctx.createLinearGradient(0, midY - 30, 0, h);
        fade.addColorStop(0, "rgba(0, 0, 0, 0)");
        fade.addColorStop(0.5, `rgba(56, 189, 248, ${0.06 + smoothAmp * 0.08})`);
        fade.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = fade;
        ctx.fillRect(0, midY - 30, w, h - (midY - 30));
      }

      rafId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(rafId);
      themeObserver?.disconnect();
    };
  }, []);

  return (
    <div
      data-testid="podcast-horizon-wave"
      aria-hidden="true"
      className={cn(
        "relative w-full h-56 sm:h-72 select-none pointer-events-none [mask-image:linear-gradient(to_bottom,transparent_0%,black_18%,black_82%,transparent_100%)]",
        className
      )}
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}
