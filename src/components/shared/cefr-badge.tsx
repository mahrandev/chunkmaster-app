"use client";

import React from "react";
import Link from "next/link";
import { Award } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/hooks/use-translation";
import { normalizeLegacyLevel } from "@/lib/legacy-level";

export const CEFR_STYLES: Record<string, string> = {
  A1: "bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30",
  A2: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  B1: "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30",
  B2: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
};

export function getLevelStageLabel(
  level: string | null | undefined,
  isRTL: boolean
): string {
  const norm = normalizeLegacyLevel(level).toUpperCase();
  switch (norm) {
    case "A1":
      return isRTL ? "مبتدئ تأسيسي" : "Beginner";
    case "A2":
      return isRTL ? "ما قبل المتوسط" : "Pre-Intermediate";
    case "B1":
      return isRTL ? "متوسط" : "Intermediate";
    case "B2":
      return isRTL ? "فوق المتوسط" : "Upper-Intermediate";
    default:
      return "";
  }
}

interface CefrBadgeProps {
  level?: string | null;
  href?: string;
  size?: "sm" | "md" | "lg";
  showPlaceholderIfEmpty?: boolean;
  className?: string;
}

export function CefrBadge({
  level,
  href,
  size = "sm",
  showPlaceholderIfEmpty = false,
  className,
}: CefrBadgeProps) {
  const { t, isRTL } = useTranslation();
  const normalized = level ? normalizeLegacyLevel(level).toUpperCase() || null : null;

  if (!normalized && !showPlaceholderIfEmpty) {
    return null;
  }

  const badgeStyle = normalized
    ? CEFR_STYLES[normalized] || CEFR_STYLES.B1
    : "bg-muted/60 text-muted-foreground border-border/60 hover:bg-muted";

  const content = (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border font-bold tracking-wide transition-colors",
        size === "lg"
          ? "px-4 py-1.5 text-sm"
          : size === "md"
          ? "px-3 py-1 text-xs"
          : "px-2.5 py-0.5 text-[11px]",
        badgeStyle,
        className
      )}
    >
      <Award
        className={
          size === "lg" ? "size-4" : size === "md" ? "size-3.5" : "size-3"
        }
      />
      <span>
        {normalized
          ? isRTL
            ? `مستواك: ${normalized}`
            : `Level ${normalized}`
          : t("tests.takeLevelTestLink")}
      </span>
    </span>
  );

  if (href) {
    return (
      <Link href={href} className="inline-flex focus:outline-none">
        {content}
      </Link>
    );
  }

  return content;
}
