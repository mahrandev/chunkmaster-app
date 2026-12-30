import type { PodcastAccent } from "@/data/podcasts";
import { AccentBadge } from "@/components/shared/accent-badge";

export interface PodcastAccentBadgeProps {
  accent: PodcastAccent;
  locale?: "en" | "ar";
  variant?: "default" | "dark";
  detailed?: boolean;
  className?: string;
}

/**
 * Podcast-scoped wrapper around the shared `<AccentBadge />` preserving
 * `data-testid="podcast-accent-badge"` for existing callers and tests.
 */
export function PodcastAccentBadge({
  accent,
  locale = "en",
  variant = "default",
  detailed = false,
  className,
}: PodcastAccentBadgeProps) {
  return (
    <AccentBadge
      accent={accent}
      locale={locale}
      variant={variant}
      detailed={detailed}
      className={className}
      dataTestId="podcast-accent-badge"
    />
  );
}
