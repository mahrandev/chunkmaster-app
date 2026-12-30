"use client";

import type { TtsAccent } from "@/lib/tts-accent";
import { cn } from "@/lib/utils";

export interface AccentToggleProps {
  value: TtsAccent;
  onChange: (accent: TtsAccent) => void;
  size?: "xs" | "sm";
  className?: string;
}

const OPTIONS: ReadonlyArray<{ code: TtsAccent; label: "US" | "UK" }> = [
  { code: "en-US", label: "US" },
  { code: "en-GB", label: "UK" },
];

/**
 * Compact segmented `US | UK` accent toggle for bars with dedicated Play/Pause
 * controls (timed exams and live-TTS reading chapters).
 */
export function AccentToggle({
  value,
  onChange,
  size = "xs",
  className,
}: AccentToggleProps) {
  return (
    <div
      dir="ltr"
      role="group"
      aria-label="Pronunciation accent"
      className={cn(
        "inline-flex shrink-0 items-center rounded-lg border border-border/70 bg-muted/40 p-0.5 select-none",
        className
      )}
    >
      {OPTIONS.map(({ code, label }) => {
        const isActive = value === code;
        return (
          <button
            key={code}
            type="button"
            data-testid={
              code === "en-GB" ? "accent-toggle-uk" : "accent-toggle-us"
            }
            aria-pressed={isActive}
            onClick={() => onChange(code)}
            className={cn(
              "cursor-pointer rounded-md font-bold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
              size === "sm"
                ? "px-2.5 py-1 text-xs"
                : "px-2 py-0.5 text-[11px]",
              isActive
                ? "bg-blue-600 text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
