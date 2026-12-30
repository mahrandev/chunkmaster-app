"use client";

import React, { useId } from "react";
import { cn } from "@/lib/utils";

export interface CareerTrackAccent {
  tileBg: string;
  iconColor: string;
  barGradient: string;
  hoverBorder: string;
  chipBg: string;
  progressIndicator: string;
}

const TRACK_ACCENTS: Record<string, CareerTrackAccent> = {
  "tourism-travel": {
    tileBg: "bg-amber-500/12 border-amber-500/25",
    iconColor: "text-amber-600 dark:text-amber-400",
    barGradient: "from-amber-500 to-orange-500",
    hoverBorder: "hover:border-amber-500/45",
    chipBg: "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20",
    progressIndicator: "bg-amber-500",
  },
  "business-english": {
    tileBg: "bg-blue-500/12 border-blue-500/25",
    iconColor: "text-blue-600 dark:text-blue-400",
    barGradient: "from-blue-600 to-sky-500",
    hoverBorder: "hover:border-blue-500/45",
    chipBg: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20",
    progressIndicator: "bg-blue-600",
  },
  "technology-it": {
    tileBg: "bg-cyan-500/12 border-cyan-500/25",
    iconColor: "text-cyan-600 dark:text-cyan-400",
    barGradient: "from-cyan-500 to-sky-600",
    hoverBorder: "hover:border-cyan-500/45",
    chipBg: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/20",
    progressIndicator: "bg-cyan-500",
  },
  "medicine-healthcare": {
    tileBg: "bg-emerald-500/12 border-emerald-500/25",
    iconColor: "text-emerald-600 dark:text-emerald-400",
    barGradient: "from-emerald-500 to-teal-500",
    hoverBorder: "hover:border-emerald-500/45",
    chipBg: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20",
    progressIndicator: "bg-emerald-500",
  },
  "academic-english": {
    tileBg: "bg-sky-500/12 border-sky-500/25",
    iconColor: "text-sky-600 dark:text-sky-400",
    barGradient: "from-sky-500 to-blue-600",
    hoverBorder: "hover:border-sky-500/45",
    chipBg: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
    progressIndicator: "bg-sky-500",
  },
  "customer-service": {
    tileBg: "bg-rose-500/12 border-rose-500/25",
    iconColor: "text-rose-600 dark:text-rose-400",
    barGradient: "from-rose-500 to-pink-500",
    hoverBorder: "hover:border-rose-500/45",
    chipBg: "bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20",
    progressIndicator: "bg-rose-500",
  },
  "legal-english": {
    tileBg: "bg-slate-500/12 border-slate-500/25",
    iconColor: "text-slate-700 dark:text-slate-300",
    barGradient: "from-slate-600 to-amber-600",
    hoverBorder: "hover:border-slate-500/45",
    chipBg: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
    progressIndicator: "bg-slate-600 dark:bg-slate-400",
  },
  "conversational-idioms": {
    tileBg: "bg-blue-500/12 border-sky-500/25",
    iconColor: "text-sky-600 dark:text-sky-400",
    barGradient: "from-sky-400 to-blue-600",
    hoverBorder: "hover:border-sky-500/45",
    chipBg: "bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/20",
    progressIndicator: "bg-sky-500",
  },
};

const DEFAULT_ACCENT: CareerTrackAccent = TRACK_ACCENTS["business-english"];

export function getCareerTrackAccent(trackSlug: string): CareerTrackAccent {
  return TRACK_ACCENTS[trackSlug] ?? DEFAULT_ACCENT;
}

type IdFn = (name: string) => string;

function CareerTileBase({
  id,
  from,
  to,
}: {
  id: IdFn;
  from: string;
  to: string;
}) {
  return (
    <>
      <defs>
        <linearGradient id={id("bg")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={from} />
          <stop offset="1" stopColor={to} />
        </linearGradient>
        <linearGradient id={id("gloss")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="0.52" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id("glyph")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E0F2FE" />
        </linearGradient>
        <linearGradient id={id("gold")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FDE68A" />
          <stop offset="1" stopColor="#F59E0B" />
        </linearGradient>
        <filter id={id("drop")} x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="2" stdDeviation="2.2" floodColor="#0F172A" floodOpacity="0.3" />
        </filter>
      </defs>
      <rect width="64" height="64" rx="16" fill={`url(#${id("bg")})`} />
      <rect width="64" height="64" rx="16" fill={`url(#${id("gloss")})`} />
      <circle cx="53" cy="9" r="20" fill="#FFFFFF" opacity="0.09" />
      <rect
        x="0.5"
        y="0.5"
        width="63"
        height="63"
        rx="15.5"
        fill="none"
        stroke="#FFFFFF"
        strokeOpacity="0.3"
      />
    </>
  );
}

/* ─────────────────────────── Tourism & Travel ─────────────────────────── */

function TourismArt({ id }: { id: IdFn }) {
  return (
    <>
      <CareerTileBase id={id} from="#F59E0B" to="#EA580C" />
      {/* Subtle globe arcs */}
      <g fill="none" stroke="#FFFFFF" strokeWidth="1.6" opacity="0.26">
        <circle cx="29" cy="36" r="16" />
        <ellipse cx="29" cy="36" rx="8" ry="16" />
        <path d="M13.5 36 H44.5" />
      </g>
      {/* Curved flight trail */}
      <path
        d="M15 48 C22 45 26 39 32 33"
        fill="none"
        stroke="#FEF3C7"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="3.2 4"
        opacity="0.9"
      />
      {/* Warm sun / destination dot */}
      <circle cx="15" cy="18" r="5" fill="#FEF3C7" opacity="0.85" />
      <circle cx="15" cy="18" r="2.6" fill="#FDE68A" />
      {/* Soaring airplane */}
      <g filter={`url(#${id("drop")})`} transform="translate(36 27) rotate(-38) scale(1.02)">
        <path
          d="M-16 -2.5 L-4 -2.2 L3 -16 L7.5 -16 L3.5 -2.2 L13 -1.8 L17.5 -7.5 L20.5 -7.5 L18.2 0 L20.5 7.5 L17.5 7.5 L13 1.8 L3.5 2.2 L7.5 16 L3 16 L-4 2.2 L-16 2.5 C-18.5 2.5 -19.8 1.3 -19.8 0 C-19.8 -1.3 -18.5 -2.5 -16 -2.5 Z"
          fill={`url(#${id("glyph")})`}
        />
      </g>
      <circle cx="51" cy="13" r="2.4" fill="#FEF3C7" />
    </>
  );
}

/* ─────────────────────────── Business English ─────────────────────────── */

function BusinessArt({ id }: { id: IdFn }) {
  return (
    <>
      <CareerTileBase id={id} from="#2563EB" to="#1E40AF" />
      {/* Translucent analytics card backdrop */}
      <rect x="10" y="13" width="44" height="39" rx="9" fill="#FFFFFF" opacity="0.14" />
      <g stroke="#FFFFFF" strokeWidth="1.5" opacity="0.24" strokeLinecap="round">
        <path d="M16 26 H48" />
        <path d="M16 36 H48" />
      </g>
      {/* Rising growth bars */}
      <g filter={`url(#${id("drop")})`}>
        <rect x="15" y="36" width="9" height="14" rx="3.2" fill="#FFFFFF" opacity="0.68" />
        <rect x="27.5" y="28" width="9" height="22" rx="3.2" fill="#FFFFFF" opacity="0.86" />
        <rect x="40" y="19" width="9" height="31" rx="3.2" fill={`url(#${id("glyph")})`} />
      </g>
      {/* Upward golden trend line + arrowhead */}
      <g filter={`url(#${id("drop")})`}>
        <path
          d="M15 31 L29 22 L38 25 L50 13"
          fill="none"
          stroke={`url(#${id("gold")})`}
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M43.5 13 H50.5 V20"
          fill="none"
          stroke={`url(#${id("gold")})`}
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="15" cy="31" r="2.6" fill="#FDE68A" />
      </g>
    </>
  );
}

/* ─────────────────────────── Technology & IT ─────────────────────────── */

function TechnologyArt({ id }: { id: IdFn }) {
  return (
    <>
      <CareerTileBase id={id} from="#06B6D4" to="#0369A1" />
      {/* Microchip circuit pins */}
      <g stroke="#E0F2FE" strokeWidth="3" strokeLinecap="round" opacity="0.82">
        <path d="M23 9 V15" />
        <path d="M32 9 V15" />
        <path d="M41 9 V15" />
        <path d="M23 49 V55" />
        <path d="M32 49 V55" />
        <path d="M41 49 V55" />
        <path d="M9 23 H15" />
        <path d="M9 32 H15" />
        <path d="M9 41 H15" />
        <path d="M49 23 H55" />
        <path d="M49 32 H55" />
        <path d="M49 41 H55" />
      </g>
      {/* Frosted chip core */}
      <g filter={`url(#${id("drop")})`}>
        <rect x="14" y="14" width="36" height="36" rx="9" fill={`url(#${id("glyph")})`} />
      </g>
      {/* Crisp inner frame */}
      <rect x="18" y="18" width="28" height="28" rx="6" fill="#E0F2FE" opacity="0.55" />
      {/* Bold < / > code glyph */}
      <g fill="none" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M25.5 26.5 L19.5 32 L25.5 37.5" stroke="#0369A1" />
        <path d="M38.5 26.5 L44.5 32 L38.5 37.5" stroke="#0369A1" />
        <path d="M34.2 24.2 L29.8 39.8" stroke="#F59E0B" />
      </g>
      {/* AI sparkle */}
      <path
        d="M52 7 L53.4 10.6 L57 12 L53.4 13.4 L52 17 L50.6 13.4 L47 12 L50.6 10.6 Z"
        fill="#FDE68A"
      />
    </>
  );
}

/* ─────────────────────────── Medicine & Healthcare ─────────────────────────── */

function MedicineArt({ id }: { id: IdFn }) {
  return (
    <>
      <CareerTileBase id={id} from="#10B981" to="#0F766E" />
      {/* Medical shield */}
      <g filter={`url(#${id("drop")})`}>
        <path
          d="M32 10 L50 17.5 V31.5 C50 42.8 42.4 51.2 32 55 C21.6 51.2 14 42.8 14 31.5 V17.5 Z"
          fill={`url(#${id("glyph")})`}
        />
      </g>
      {/* Emerald medical cross */}
      <rect x="27.5" y="19.5" width="9" height="24" rx="3" fill="#10B981" />
      <rect x="20" y="27" width="24" height="9" rx="3" fill="#10B981" />
      {/* Golden heartbeat ECG line */}
      <path
        d="M17.5 32 H24 L27 25.5 L31.2 38.5 L35.2 28.5 L38 32 H46.5"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M17.5 32 H24 L27 25.5 L31.2 38.5 L35.2 28.5 L38 32 H46.5"
        fill="none"
        stroke="#F59E0B"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="46.5" cy="32" r="2.2" fill="#FDE68A" />
    </>
  );
}

/* ─────────────────────────── Academic English ─────────────────────────── */

function AcademicArt({ id }: { id: IdFn }) {
  return (
    <>
      <CareerTileBase id={id} from="#0284C7" to="#1D4ED8" />
      {/* Open scholarly book base */}
      <g opacity="0.92">
        <path
          d="M32 39 C26.5 36.2 18.8 36 13 37.6 V49.5 C18.8 48.2 26.5 48.6 32 51.6 Z"
          fill="#FFFFFF"
          opacity="0.72"
        />
        <path
          d="M32 39 C37.5 36.2 45.2 36 51 37.6 V49.5 C45.2 48.2 37.5 48.6 32 51.6 Z"
          fill="#FFFFFF"
          opacity="0.92"
        />
      </g>
      {/* Floating mortarboard graduation cap */}
      <g filter={`url(#${id("drop")})`}>
        <path d="M21 25.5 V32.8 C21 36.2 26 38.8 32 38.8 C38 38.8 43 36.2 43 32.8 V25.5 Z" fill="#E0F2FE" />
        <path
          d="M32 11 L54 21 L32 31 L10 21 Z"
          fill={`url(#${id("glyph")})`}
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </g>
      {/* Golden center button & tassel */}
      <circle cx="32" cy="21" r="2.5" fill="#F59E0B" />
      <path
        d="M32 21 L47.5 24 V35"
        fill="none"
        stroke={`url(#${id("gold")})`}
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="47.5" cy="36.2" r="3" fill="#FDE68A" />
      {/* Sparkle */}
      <path
        d="M14 10 L15.1 13 L18 14.1 L15.1 15.2 L14 18.2 L12.9 15.2 L10 14.1 L12.9 13 Z"
        fill="#FDE68A"
      />
    </>
  );
}

/* ─────────────────────────── Customer Service ─────────────────────────── */

function CustomerArt({ id }: { id: IdFn }) {
  return (
    <>
      <CareerTileBase id={id} from="#F43F5E" to="#E11D48" />
      {/* Headset headband */}
      <g filter={`url(#${id("drop")})`}>
        <path
          d="M13.5 34 V30 C13.5 19.2 21.8 11.5 32 11.5 C42.2 11.5 50.5 19.2 50.5 30 V34"
          fill="none"
          stroke={`url(#${id("glyph")})`}
          strokeWidth="4.6"
          strokeLinecap="round"
        />
        {/* Ear cups */}
        <rect x="9.5" y="29" width="8.5" height="16" rx="4.2" fill="#FFFFFF" />
        <rect x="46" y="29" width="8.5" height="16" rx="4.2" fill="#FFFFFF" />
        {/* Mic boom */}
        <path
          d="M50 43 C50 49.5 44 52 36.5 52"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <rect x="30" y="49.2" width="7.5" height="5.4" rx="2.7" fill={`url(#${id("gold")})`} />
        {/* Friendly glossy chat bubble inside */}
        <path
          d="M21 25 C21 22.2 23.2 20 26 20 H38 C40.8 20 43 22.2 43 25 V35.5 C43 38.3 40.8 40.5 38 40.5 H28.5 L22.5 45 V40.5 H26 C23.2 40.5 21 38.3 21 35.5 Z"
          fill={`url(#${id("glyph")})`}
        />
      </g>
      {/* Warm care heart inside bubble */}
      <path
        d="M32 35.8 C32 35.8 25.8 31.8 25.8 28.2 C25.8 26.2 27.3 24.8 29.2 24.8 C30.4 24.8 31.4 25.5 32 26.5 C32.6 25.5 33.6 24.8 34.8 24.8 C36.7 24.8 38.2 26.2 38.2 28.2 C38.2 31.8 32 35.8 32 35.8 Z"
        fill="#F43F5E"
      />
      <circle cx="51" cy="14" r="2.6" fill="#FDE68A" />
    </>
  );
}

/* ─────────────────────────── Legal English ─────────────────────────── */

function LegalArt({ id }: { id: IdFn }) {
  return (
    <>
      <CareerTileBase id={id} from="#334155" to="#0F172A" />
      <g filter={`url(#${id("drop")})`}>
        {/* Central pillar & stepped pedestal */}
        <rect x="29.6" y="16" width="4.8" height="31" rx="2.4" fill={`url(#${id("glyph")})`} />
        <rect x="22" y="45.5" width="20" height="4.2" rx="2.1" fill={`url(#${id("glyph")})`} />
        <rect x="17" y="49.5" width="30" height="4.5" rx="2.2" fill={`url(#${id("gold")})`} />
        {/* Balanced golden crossbeam */}
        <rect x="12" y="18.2" width="40" height="4.2" rx="2.1" fill={`url(#${id("gold")})`} />
        {/* Golden top finial */}
        <circle cx="32" cy="14.5" r="3.8" fill={`url(#${id("gold")})`} />
        <circle cx="32" cy="14.5" r="1.6" fill="#FEF3C7" />
        {/* Left pan chains & bowl */}
        <path
          d="M16.5 22 L11.5 34 M16.5 22 L21.5 34"
          stroke="#FDE68A"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M9.5 33.8 H23.5 C23.5 38.6 20.4 41.2 16.5 41.2 C12.6 41.2 9.5 38.6 9.5 33.8 Z"
          fill={`url(#${id("glyph")})`}
        />
        {/* Right pan chains & bowl */}
        <path
          d="M47.5 22 L42.5 34 M47.5 22 L52.5 34"
          stroke="#FDE68A"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M40.5 33.8 H54.5 C54.5 38.6 51.4 41.2 47.5 41.2 C43.6 41.2 40.5 38.6 40.5 33.8 Z"
          fill={`url(#${id("glyph")})`}
        />
      </g>
    </>
  );
}

/* ─────────────────────────── Conversational Idioms ─────────────────────────── */

function ConversationalArt({ id }: { id: IdFn }) {
  return (
    <>
      <CareerTileBase id={id} from="#38BDF8" to="#2563EB" />
      {/* Back translucent bubble */}
      <path
        d="M27 16 C27 12.7 29.7 10 33 10 H47 C50.3 10 53 12.7 53 16 V26 C53 29.3 50.3 32 47 32 H45 V38.5 L38.5 32 H33 C29.7 32 27 29.3 27 26 Z"
        fill="#FFFFFF"
        opacity="0.38"
      />
      {/* Front glossy white speech bubble */}
      <g filter={`url(#${id("drop")})`}>
        <path
          d="M10 27.5 C10 23.4 13.4 20 17.5 20 H36.5 C40.6 20 44 23.4 44 27.5 V39.5 C44 43.6 40.6 47 36.5 47 H23.5 L14.5 54 V47 H17.5 C13.4 47 10 43.6 10 39.5 Z"
          fill={`url(#${id("glyph")})`}
        />
      </g>
      {/* 3 expressive conversation dots */}
      <circle cx="20" cy="33.5" r="3" fill="#2563EB" />
      <circle cx="27" cy="33.5" r="3" fill="#F59E0B" />
      <circle cx="34" cy="33.5" r="3" fill="#2563EB" />
      {/* Sparkle */}
      <path
        d="M49 39 L50.3 42.3 L53.6 43.6 L50.3 44.9 L49 48.2 L47.7 44.9 L44.4 43.6 L47.7 42.3 Z"
        fill="#FDE68A"
      />
    </>
  );
}

export function CareerTrackIcon({
  trackSlug,
  className,
  title,
}: {
  trackSlug: string;
  iconName?: string;
  className?: string;
  iconClassName?: string;
  title?: string;
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (name: string) => `${uid}-${name}`;

  const renderArtwork = () => {
    switch (trackSlug) {
      case "tourism-travel":
        return <TourismArt id={id} />;
      case "business-english":
        return <BusinessArt id={id} />;
      case "technology-it":
        return <TechnologyArt id={id} />;
      case "medicine-healthcare":
        return <MedicineArt id={id} />;
      case "academic-english":
        return <AcademicArt id={id} />;
      case "customer-service":
        return <CustomerArt id={id} />;
      case "legal-english":
        return <LegalArt id={id} />;
      case "conversational-idioms":
        return <ConversationalArt id={id} />;
      default:
        return <BusinessArt id={id} />;
    }
  };

  return (
    <svg
      viewBox="0 0 64 64"
      className={cn("size-12 rounded-2xl shrink-0 select-none shadow-md", className)}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {renderArtwork()}
    </svg>
  );
}
