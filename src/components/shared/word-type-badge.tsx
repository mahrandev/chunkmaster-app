import { getWordTypeMeta } from "@/lib/word-type";
import { cn } from "@/lib/utils";

export interface WordTypeBadgeProps {
  wordType?: string | null;
  variant?: "short" | "full";
  size?: "xs" | "sm" | "md";
  locale?: "en" | "ar";
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<WordTypeBadgeProps["size"]>, string> = {
  xs: "px-1.5 py-0.5 text-[10px]",
  sm: "px-2 py-0.5 text-[11px]",
  md: "px-2.5 py-1 text-xs",
};

/**
 * Compact, color-coded part-of-speech pill badge shared across learning and
 * dictionary surfaces. Returns `null` for `"N/A"`, `"Word"`, or empty values.
 * Server- and client-safe (zero hooks).
 */
export function WordTypeBadge({
  wordType,
  variant = "short",
  size = "sm",
  locale = "en",
  className,
}: WordTypeBadgeProps) {
  const meta = getWordTypeMeta(wordType);
  if (!meta) return null;

  const tooltip =
    locale === "ar" ? `${meta.labelEn} · ${meta.labelAr}` : meta.labelEn;
  const label = variant === "full" ? meta.labelEn : meta.short;

  return (
    <span
      dir="ltr"
      lang="en"
      title={tooltip}
      aria-label={tooltip}
      className={cn(
        "inline-flex items-center justify-center rounded-md border font-semibold tracking-tight leading-none select-none shrink-0 whitespace-nowrap",
        SIZE_CLASSES[size],
        meta.badgeClassName,
        className
      )}
    >
      {label}
    </span>
  );
}
