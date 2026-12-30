"use client";

import React, { useId } from "react";
import type { CourseKey } from "@/data/curriculum-levels";
import { cn } from "@/lib/utils";

export interface CourseArtIconProps {
  course: CourseKey;
  className?: string;
  /** Accessible label. When omitted the icon is decorative (aria-hidden). */
  title?: string;
}

/**
 * Sculpted ceramic/glass app-style SVG icons for the four core courses
 * (Vocabulary, Listening, Shadowing, Reading). Each icon sits in its own
 * distinct hue family with a clean 2-plane white + frosted silhouette so it
 * stays crisp and immediately recognizable from 20px (nav) to 64px (hub).
 */
export function CourseArtIcon({ course, className, title }: CourseArtIconProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (name: string) => `${uid}-${name}`;

  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("shrink-0 select-none", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {course === "vocab" && <VocabularyArt id={id} />}
      {course === "shadowing" && <ShadowingArt id={id} />}
      {course === "reading" && <ReadingArt id={id} />}
      {course === "listening" && <ListeningArt id={id} />}
    </svg>
  );
}

type IdFn = (name: string) => string;

interface TileSurfaceProps {
  id: IdFn;
  from: string;
  mid: string;
  to: string;
  glowColor: string;
  shadowColor: string;
  glowOpacity?: number;
  borderTopOpacity?: number;
  borderBottomOpacity?: number;
  glassTopOpacity?: number;
  glassBottomOpacity?: number;
}

function TileSurface({
  id,
  from,
  mid,
  to,
  glowColor,
  shadowColor,
  glowOpacity = 0.34,
  borderTopOpacity = 0.42,
  borderBottomOpacity = 0.08,
  glassTopOpacity = 0.48,
  glassBottomOpacity = 0.24,
}: TileSurfaceProps) {
  return (
    <>
      <defs>
        <linearGradient id={id("bg")} x1="0.12" y1="0" x2="0.88" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="0.5" stopColor={mid} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <radialGradient id={id("glow")} cx="0.5" cy="0.06" r="0.72">
          <stop offset="0" stopColor={glowColor} stopOpacity={glowOpacity} />
          <stop offset="1" stopColor={glowColor} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id("border")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={borderTopOpacity} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={borderBottomOpacity} />
        </linearGradient>
        <linearGradient id={id("glyph")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F8FAFC" />
        </linearGradient>
        <linearGradient id={id("glass")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity={glassTopOpacity} />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity={glassBottomOpacity} />
        </linearGradient>
        <filter id={id("shadow")} x="-30%" y="-30%" width="160%" height="175%">
          <feDropShadow
            dx="0"
            dy="2.5"
            stdDeviation="2.4"
            floodColor={shadowColor}
            floodOpacity="0.36"
          />
        </filter>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${id("bg")})`} />
      <rect width="64" height="64" rx="16" fill={`url(#${id("glow")})`} />
      <rect
        x="0.75"
        y="0.75"
        width="62.5"
        height="62.5"
        rx="15.25"
        fill="none"
        stroke={`url(#${id("border")})`}
        strokeWidth="1.25"
      />
    </>
  );
}

/* ─────────────────── Vocabulary · Royal Cobalt Blue ─────────────────── */

function VocabularyArt({ id }: { id: IdFn }) {
  return (
    <>
      <TileSurface
        id={id}
        from="#3B82F6"
        mid="#2563EB"
        to="#1D4ED8"
        glowColor="#93C5FD"
        shadowColor="#1E3A8A"
      />
      {/* Frosted back flashcard */}
      <rect
        x="19"
        y="11"
        width="32"
        height="36"
        rx="7"
        fill={`url(#${id("glass")})`}
      />
      {/* Crisp pure-white front card */}
      <g filter={`url(#${id("shadow")})`}>
        <rect
          x="13"
          y="17"
          width="32"
          height="36"
          rx="7.5"
          fill={`url(#${id("glyph")})`}
        />
      </g>
      {/* Bold architectural "A" + clean meaning bar */}
      <path
        d="M22.5 39.5 L29 24.5 L35.5 39.5 M24.9 34.8 H33.1"
        fill="none"
        stroke="#1D4ED8"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="21" y="44.5" width="16" height="2.8" rx="1.4" fill="#93C5FD" />
    </>
  );
}

/* ─────────────────── Shadowing · Vivid Crimson-Rose ─────────────────── */

function ShadowingArt({ id }: { id: IdFn }) {
  return (
    <>
      <TileSurface
        id={id}
        from="#FB7185"
        mid="#E11D48"
        to="#BE123C"
        glowColor="#FDA4AF"
        shadowColor="#881337"
      />
      {/* Frosted echo / shadow frame */}
      <rect
        x="17"
        y="19"
        width="36"
        height="32"
        rx="10"
        fill={`url(#${id("glass")})`}
      />
      {/* Front cinema play tile */}
      <g filter={`url(#${id("shadow")})`}>
        <rect
          x="11"
          y="13"
          width="36"
          height="32"
          rx="10"
          fill={`url(#${id("glyph")})`}
        />
      </g>
      {/* Optically centered rounded Play mark */}
      <path
        d="M24.8 22.8 L35.8 29 L24.8 35.2 Z"
        fill="#E11D48"
        stroke="#E11D48"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
    </>
  );
}

/* ─────────────────── Reading · Lush Forest-Emerald ─────────────────── */

function ReadingArt({ id }: { id: IdFn }) {
  const leftPagePath =
    "M32 20.5 C27 16.6 19.5 15.8 11.5 17.5 C10.6 17.7 10 18.5 10 19.4 V44.2 C10 45.4 11.1 46.3 12.2 46.1 C19.5 44.6 26.8 45.3 32 49 Z";
  const rightPagePath =
    "M32 20.5 C37 16.6 44.5 15.8 52.5 17.5 C53.4 17.7 54 18.5 54 19.4 V44.2 C54 45.4 52.9 46.3 51.8 46.1 C44.5 44.6 37.2 45.3 32 49 Z";

  return (
    <>
      <TileSurface
        id={id}
        from="#34D399"
        mid="#16A34A"
        to="#15803D"
        glowColor="#A7F3D0"
        shadowColor="#064E3B"
      />
      <defs>
        <linearGradient id={id("pageL")} x1="0" y1="0" x2="1" y2="0.4">
          <stop offset="0" stopColor="#ECFDF5" />
          <stop offset="1" stopColor="#D1FAE5" />
        </linearGradient>
        <clipPath id={id("pageRClip")}>
          <path d={rightPagePath} />
        </clipPath>
      </defs>
      {/* Frosted cover base peeking underneath pages */}
      <path
        d="M9 23 C9 21 10.6 19.5 12.6 19.5 H51.4 C53.4 19.5 55 21 55 23 V46.2 C55 48.2 53.4 49.6 51.4 49.3 C44.5 48.2 37.4 48.9 32 52 C26.6 48.9 19.5 48.2 12.6 49.3 C10.6 49.6 9 48.2 9 46.2 Z"
        fill={`url(#${id("glass")})`}
      />
      {/* Sculpted dual-lit open book pages */}
      <g filter={`url(#${id("shadow")})`}>
        <path d={leftPagePath} fill={`url(#${id("pageL")})`} />
        <path d={rightPagePath} fill={`url(#${id("glyph")})`} />
      </g>
      {/* Subtle spine crease */}
      <path
        d="M32 20.5 V49"
        stroke="#16A34A"
        strokeOpacity="0.18"
        strokeWidth="1.2"
      />
      {/* Minimal text lines on shaded left page */}
      <g
        fill="none"
        stroke="#16A34A"
        strokeOpacity="0.48"
        strokeWidth="2.4"
        strokeLinecap="round"
      >
        <path d="M15.5 26 C19.5 25.2 23.5 25.6 27 27" />
        <path d="M15.5 33 C19.5 32.2 23.5 32.6 27 34" />
      </g>
      {/* Harmonious forest-green bookmark ribbon clipped to right page */}
      <g clipPath={`url(#${id("pageRClip")})`}>
        <path d="M40.5 15 H47.5 V31.5 L44 28.6 L40.5 31.5 Z" fill="#16A34A" />
      </g>
    </>
  );
}

/* ─────────────────── Listening · Bright Electric Cyan ─────────────────── */

function ListeningArt({ id }: { id: IdFn }) {
  return (
    <>
      <TileSurface
        id={id}
        from="#22D3EE"
        mid="#06B6D4"
        to="#0E7490"
        glowColor="#A5F3FC"
        shadowColor="#164E63"
      />
      <g filter={`url(#${id("shadow")})`}>
        {/* Studio headband */}
        <path
          d="M14.5 35 V31 C14.5 20.2 22.1 12.5 32 12.5 C41.9 12.5 49.5 20.2 49.5 31 V35"
          fill="none"
          stroke={`url(#${id("glyph")})`}
          strokeWidth="5.2"
          strokeLinecap="round"
        />
        {/* Rounded ear cups */}
        <rect
          x="9.5"
          y="30.5"
          width="12.5"
          height="21"
          rx="6.25"
          fill={`url(#${id("glyph")})`}
        />
        <rect
          x="42"
          y="30.5"
          width="12.5"
          height="21"
          rx="6.25"
          fill={`url(#${id("glyph")})`}
        />
      </g>
      {/* Subtle inward-facing cyan acoustic cushions */}
      <rect x="17.2" y="34.2" width="3.8" height="13.6" rx="1.9" fill="#A5F3FC" />
      <rect x="43" y="34.2" width="3.8" height="13.6" rx="1.9" fill="#A5F3FC" />
      {/* Symmetrical pill soundwave bars */}
      <rect x="25.5" y="37" width="3.4" height="8" rx="1.7" fill="#FFFFFF" opacity="0.72" />
      <rect x="30.3" y="33" width="3.4" height="16" rx="1.7" fill="#FFFFFF" />
      <rect x="35.1" y="37" width="3.4" height="8" rx="1.7" fill="#FFFFFF" opacity="0.72" />
    </>
  );
}

/* ─────────────────── Podcasts · Deep Studio Obsidian ─────────────────── */

export interface PodcastArtIconProps {
  className?: string;
  /** Accessible label. When omitted the icon is decorative (aria-hidden). */
  title?: string;
}

/**
 * Neo-noir obsidian studio icon for the standalone Podcasts library, matching
 * the dark atmospheric covers of Mind Traps and Cold Files with a crisp
 * specular rim for strong visibility in both Light and Dark mode.
 */
export function PodcastArtIcon({ className, title }: PodcastArtIconProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (name: string) => `${uid}-${name}`;

  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("shrink-0 select-none", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <TileSurface
        id={id}
        from="#3F4756"
        mid="#1F242D"
        to="#0F1117"
        glowColor="#94A3B8"
        shadowColor="#000000"
        glowOpacity={0.22}
        borderTopOpacity={0.38}
        borderBottomOpacity={0.18}
        glassTopOpacity={0.62}
        glassBottomOpacity={0.36}
      />
      <defs>
        <radialGradient id={id("onair")} cx="0.5" cy="0.44" r="0.48">
          <stop offset="0" stopColor="#FB7185" stopOpacity="0.34" />
          <stop offset="0.55" stopColor="#F97316" stopOpacity="0.12" />
          <stop offset="1" stopColor="#0F1117" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Subtle ON-AIR studio backlight behind mic */}
      <rect width="64" height="64" rx="16" fill={`url(#${id("onair")})`} />
      {/* Bold symmetrical coral-pink broadcast signal arcs */}
      <g
        fill="none"
        stroke="#FB7185"
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.9"
      >
        <path d="M19 15.3 A16.5 16.5 0 0 0 19 35.7" />
        <path d="M45 15.3 A16.5 16.5 0 0 1 45 35.7" />
      </g>
      {/* Frosted studio cradle, stem & base */}
      <path
        d="M20.5 29 A11.5 11.5 0 0 0 43.5 29"
        fill="none"
        stroke={`url(#${id("glass")})`}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M32 40.5 V49.5 M24.5 49.5 H39.5"
        fill="none"
        stroke={`url(#${id("glass")})`}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      {/* Pure-white condenser capsule */}
      <g filter={`url(#${id("shadow")})`}>
        <rect
          x="25"
          y="13.5"
          width="14"
          height="23"
          rx="7"
          fill={`url(#${id("glyph")})`}
        />
      </g>
      {/* Minimalist ruby-coral LIVE LED pill */}
      <rect x="29" y="19.5" width="6" height="3" rx="1.5" fill="#F43F5E" />
    </svg>
  );
}

/* ─────────────────── Career Tracks · Burnished Amber-Gold ─────────────────── */

export interface CareerArtIconProps {
  className?: string;
  /** Accessible label. When omitted the icon is decorative (aria-hidden). */
  title?: string;
}

/**
 * Warm amber-gold executive briefcase icon for the standalone Career Tracks
 * library, sculpted to match the core course icons with unmistakable separation.
 */
export function CareerArtIcon({ className, title }: CareerArtIconProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (name: string) => `${uid}-${name}`;

  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("shrink-0 select-none", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      <TileSurface
        id={id}
        from="#FBBF24"
        mid="#F59E0B"
        to="#D97706"
        glowColor="#FEF3C7"
        shadowColor="#92400E"
        glassTopOpacity={0.56}
        glassBottomOpacity={0.32}
      />
      {/* Frosted top handle */}
      <path
        d="M23.5 22 V17 C23.5 14.5 25.5 12.5 28 12.5 H36 C38.5 12.5 40.5 14.5 40.5 17 V22"
        fill="none"
        stroke={`url(#${id("glass")})`}
        strokeWidth="4.4"
        strokeLinecap="round"
      />
      {/* Frosted translucent lower body */}
      <rect
        x="11"
        y="29"
        width="42"
        height="21.5"
        rx="7.5"
        fill={`url(#${id("glass")})`}
      />
      {/* Sculpted pure-white upper executive lid */}
      <g filter={`url(#${id("shadow")})`}>
        <rect
          x="11"
          y="20.5"
          width="42"
          height="17"
          rx="7"
          fill={`url(#${id("glyph")})`}
        />
      </g>
      {/* Warm-bronze recessed center clasp pill */}
      <rect x="26.5" y="33.5" width="11" height="7" rx="3.5" fill="#D97706" />
      <rect x="29" y="35.75" width="6" height="2.5" rx="1.25" fill="#FEF3C7" />
    </svg>
  );
}
