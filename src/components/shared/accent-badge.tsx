import { Globe } from "lucide-react";
import type { PodcastAccent } from "@/data/podcasts";
import { getPodcastAccentMeta } from "@/lib/podcast-loader";
import { cn } from "@/lib/utils";

export type AccentCode = PodcastAccent;

export interface AccentBadgeProps {
  accent: AccentCode;
  locale?: "en" | "ar";
  variant?: "default" | "dark";
  detailed?: boolean;
  className?: string;
  dataTestId?: string;
}

/**
 * Tiny cross-platform inline SVG flag marks so badges stay crisp on Windows
 * (where OS emoji fonts fall back to bare "us"/"gb" letters).
 */
function AccentFlagIcon({ accent }: { accent: AccentCode }) {
  if (accent === "US") {
    return (
      <svg
        viewBox="0 0 20 14"
        className="h-2.5 w-3.5 rounded-[2px] shrink-0 overflow-hidden"
        aria-hidden="true"
      >
        <rect width="20" height="14" fill="#B22234" />
        <rect y="2" width="20" height="2" fill="#FFFFFF" />
        <rect y="6" width="20" height="2" fill="#FFFFFF" />
        <rect y="10" width="20" height="2" fill="#FFFFFF" />
        <rect width="9" height="8" fill="#3C3B6E" />
        <circle cx="2.5" cy="2.3" r="0.65" fill="#FFFFFF" />
        <circle cx="6.2" cy="2.3" r="0.65" fill="#FFFFFF" />
        <circle cx="4.35" cy="4.1" r="0.65" fill="#FFFFFF" />
        <circle cx="2.5" cy="5.9" r="0.65" fill="#FFFFFF" />
        <circle cx="6.2" cy="5.9" r="0.65" fill="#FFFFFF" />
      </svg>
    );
  }
  if (accent === "UK") {
    return (
      <svg
        viewBox="0 0 20 14"
        className="h-2.5 w-3.5 rounded-[2px] shrink-0 overflow-hidden"
        aria-hidden="true"
      >
        <rect width="20" height="14" fill="#012169" />
        <path d="M0 0 L20 14 M20 0 L0 14" stroke="#FFFFFF" strokeWidth="2.8" />
        <path d="M0 0 L20 14 M20 0 L0 14" stroke="#C8102E" strokeWidth="1.2" />
        <path d="M10 0 V14 M0 7 H20" stroke="#FFFFFF" strokeWidth="4.2" />
        <path d="M10 0 V14 M0 7 H20" stroke="#C8102E" strokeWidth="2.3" />
      </svg>
    );
  }
  return <Globe className="size-3 shrink-0" aria-hidden="true" />;
}

/**
 * Shared compact pill badge identifying a narrator's spoken accent
 * (e.g. `US` / `UK`). Safe in both server and client components.
 */
export function AccentBadge({
  accent,
  locale = "en",
  variant = "default",
  detailed = false,
  className,
  dataTestId = "accent-badge",
}: AccentBadgeProps) {
  const meta = getPodcastAccentMeta(accent);
  const label = detailed
    ? locale === "ar"
      ? meta.labelAr
      : meta.labelEn
    : locale === "ar"
      ? meta.shortAr
      : meta.shortEn;
  const title = locale === "ar" ? meta.labelAr : meta.labelEn;

  return (
    <span
      dir={locale === "ar" ? "rtl" : "ltr"}
      title={title}
      aria-label={title}
      data-testid={dataTestId}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold leading-none whitespace-nowrap shrink-0 select-none",
        variant === "dark" ? meta.darkPillClass : meta.lightPillClass,
        className
      )}
    >
      <AccentFlagIcon accent={accent} />
      <span>{label}</span>
    </span>
  );
}
