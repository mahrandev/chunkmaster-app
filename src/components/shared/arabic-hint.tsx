"use client";

import React, { useState } from "react";
import { Globe } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";

interface ArabicHintProps {
  meaningAr?: string | null;
  defaultExpanded?: boolean;
  size?: "sm" | "md";
  className?: string;
  /** Custom revealed content (e.g. an editable RTL input) instead of static text. */
  children?: React.ReactNode;
  /** Keep the globe toggle mounted even when there is no Arabic text yet. */
  showToggleWhenEmpty?: boolean;
}

/**
 * Unified on-demand Arabic meaning reveal button.
 * Keeps Arabic hidden from the DOM by default unless clicked or enabled via
 * the user's `showArabicAlways` preference.
 */
export function ArabicHint({
  meaningAr,
  defaultExpanded = false,
  size = "md",
  className,
  children,
  showToggleWhenEmpty = false,
}: ArabicHintProps) {
  const { t, showArabicAlways } = useTranslation();
  const [expanded, setExpanded] = useState(Boolean(defaultExpanded));

  const trimmedAr = typeof meaningAr === "string" ? meaningAr.trim() : "";
  const hasCustomContent =
    children !== undefined && children !== null && children !== false;
  if (!trimmedAr && !showToggleWhenEmpty && !hasCustomContent) return null;

  const isVisible = showArabicAlways || expanded;

  return (
    <div
      className={cn("inline-flex flex-wrap items-center gap-2", className)}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        aria-expanded={isVisible}
        aria-label={isVisible ? t("vocabulary.arabicHintHide") : t("vocabulary.arabicHintShow")}
        title={isVisible ? t("vocabulary.arabicHintHide") : t("vocabulary.arabicHintShow")}
        onClick={(e) => {
          e.stopPropagation();
          setExpanded((prev) => !prev);
        }}
        className={cn(
          "inline-flex items-center justify-center rounded-lg border transition-colors cursor-pointer shrink-0",
          size === "sm" ? "h-6 px-1.5 text-[11px]" : "h-7 px-2 text-xs",
          isVisible
            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
            : "bg-muted/50 text-muted-foreground hover:text-foreground hover:bg-muted border-border/60"
        )}
      >
        <Globe className={size === "sm" ? "size-3" : "size-3.5"} />
      </button>

      {isVisible &&
        (hasCustomContent ? (
          <div dir="rtl" lang="ar" className="flex-1 min-w-0">
            {children}
          </div>
        ) : trimmedAr ? (
          <span
            dir="rtl"
            lang="ar"
            className={cn(
              "font-semibold text-emerald-700 dark:text-emerald-300 leading-snug text-start select-text",
              size === "sm" ? "text-xs" : "text-sm"
            )}
          >
            {trimmedAr}
          </span>
        ) : null)}
    </div>
  );
}
