"use client";

import { useId } from "react";
import {
  Award,
  BookMarked,
  BookOpen,
  Brain,
  ClipboardCheck,
  Compass,
  Crown,
  Film,
  Flame,
  GraduationCap,
  Gem,
  Headphones,
  HelpCircle,
  Layers,
  Lock,
  Medal,
  Mic,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getAchievementDef, type AchievementTier } from "@/data/achievements-catalog";

const ICONS: Record<string, LucideIcon> = {
  Award, BookMarked, BookOpen, Brain, ClipboardCheck, Compass, Crown, Film, Flame,
  GraduationCap, Gem, Headphones, Layers, Medal, Mic, RotateCcw, ShieldAlert,
  Sparkles, Star, Swords, Target, Trophy, Zap,
};

const TIER_COLORS: Record<AchievementTier, { from: string; to: string; rim: string; glow: string }> = {
  bronze: { from: "#F59E5B", to: "#B45309", rim: "#FDBA74", glow: "rgba(217,119,6,0.45)" },
  silver: { from: "#CBD5E1", to: "#64748B", rim: "#F1F5F9", glow: "rgba(100,116,139,0.45)" },
  gold: { from: "#FDE047", to: "#D97706", rim: "#FEF9C3", glow: "rgba(234,179,8,0.55)" },
  diamond: { from: "#67E8F9", to: "#2563EB", rim: "#E0F2FE", glow: "rgba(37,99,235,0.6)" },
};

export interface AchievementBadgeProps {
  achievementKey: string;
  /** Fallback icon name from the DB when the key is not in the catalog. */
  fallbackIcon?: string;
  unlocked?: boolean;
  secret?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Hexagon medal with a tier-colored gradient (bronze → diamond), glossy highlight and a
 * glyph. Locked badges render as a muted silhouette with a small lock (or purple mystery
 * badge when secret).
 */
export function AchievementBadge({
  achievementKey,
  fallbackIcon,
  unlocked = true,
  secret = false,
  size = "md",
  className,
}: AchievementBadgeProps) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const def = getAchievementDef(achievementKey);
  const tier: AchievementTier = def?.tier ?? "bronze";
  const colors = TIER_COLORS[tier];
  const isSecretLocked = (secret || Boolean(def?.secret)) && !unlocked;
  const Glyph = isSecretLocked
    ? HelpCircle
    : (ICONS[def?.icon ?? fallbackIcon ?? ""] ?? Award);
  const shadow =
    size === "sm"
      ? `drop-shadow(0 2px 5px ${colors.glow})`
      : `drop-shadow(0 4px 10px ${colors.glow})`;
  const fillFrom = isSecretLocked ? "#2563EB" : unlocked ? colors.from : "#CBD5E1";
  const fillTo = isSecretLocked ? "#1E3A8A" : unlocked ? colors.to : "#94A3B8";
  const strokeColor = isSecretLocked ? "#93C5FD" : unlocked ? colors.rim : "#E2E8F0";

  return (
    <div
      className={cn("relative aspect-square select-none", className)}
      style={unlocked ? { filter: shadow } : undefined}
    >
      <svg viewBox="0 0 64 64" className="absolute inset-0 size-full" aria-hidden focusable="false">
        <defs>
          <linearGradient id={`${uid}-fill`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={fillFrom} />
            <stop offset="1" stopColor={fillTo} />
          </linearGradient>
          <linearGradient id={`${uid}-gloss`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.55" />
            <stop offset="0.55" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g opacity={unlocked ? 1 : isSecretLocked ? 0.78 : 0.45}>
          <path
            d="M32 3 L56 17 V45 L32 61 L8 45 V17 Z"
            fill={`url(#${uid}-fill)`}
            stroke={strokeColor}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <path
            d="M32 9 L51 20 V43 L32 55 L13 43 V20 Z"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.35"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <path d="M32 3 L56 17 V32 C44 28 20 28 8 32 V17 Z" fill={`url(#${uid}-gloss)`} />
        </g>
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <Glyph
          className={cn(
            "size-[44%] drop-shadow-sm",
            unlocked
              ? "text-white"
              : isSecretLocked
                ? "text-sky-100"
                : "text-slate-500/70"
          )}
          strokeWidth={2.2}
        />
      </div>
      {!unlocked && (
        <span
          className={cn(
            "absolute -bottom-0.5 -end-0.5 flex items-center justify-center rounded-full bg-slate-600 text-white ring-background",
            size === "sm" ? "size-[34%] ring-[1.5px]" : "size-[30%] ring-2"
          )}
        >
          <Lock className="size-[55%]" strokeWidth={2.5} />
        </span>
      )}
    </div>
  );
}
