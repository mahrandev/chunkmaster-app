"use client";

import React, { useEffect, useState } from "react";
import { Volume2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import {
  getTtsAccent,
  setTtsAccent,
  type TtsAccent,
} from "@/lib/tts-accent";
import {
  speak,
  speakBrowserOnly,
  type TtsVoiceGender,
} from "@/lib/tts";
import { cn } from "@/lib/utils";

const ACCENT_MENU_ORDER: ReadonlyArray<{
  code: TtsAccent;
  shortLabel: "UK" | "US";
}> = [
  { code: "en-GB", shortLabel: "UK" },
  { code: "en-US", shortLabel: "US" },
];

export interface ListenAccentButtonProps {
  text: string;
  mode?: "neural" | "browser-only";
  gender?: TtsVoiceGender;
  slow?: boolean;
  rate?: number;
  rememberAccent?: boolean;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  align?: "start" | "center" | "end";
  side?: "top" | "bottom" | "left" | "right";
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  title?: string;
  children?: React.ReactNode;
  asCustomTrigger?: boolean;
  onPlayStart?: (accent: TtsAccent) => void;
  onPlayEnd?: () => void;
  onAfterPlay?: () => void;
}

/**
 * Reusable Listen trigger that opens a compact `UK / US` accent popover on click,
 * immediately plays the chosen accent, and remembers it as the global default.
 */
export function ListenAccentButton({
  text,
  mode = "neural",
  gender,
  slow,
  rate,
  rememberAccent = true,
  variant = "ghost",
  size = "sm",
  align = "center",
  side = "bottom",
  disabled = false,
  className,
  ariaLabel,
  title,
  children,
  asCustomTrigger = false,
  onPlayStart,
  onPlayEnd,
  onAfterPlay,
}: ListenAccentButtonProps) {
  const { t } = useTranslation();
  const [activeAccent, setActiveAccent] = useState<TtsAccent>(() =>
    getTtsAccent()
  );

  useEffect(() => {
    const syncAccent = () => {
      setActiveAccent(getTtsAccent());
    };
    window.addEventListener("chunkmaster-tts-settings-changed", syncAccent);
    return () =>
      window.removeEventListener(
        "chunkmaster-tts-settings-changed",
        syncAccent
      );
  }, []);

  const handleSelectAccent = (accent: TtsAccent) => {
    if (!text || !text.trim()) return;
    if (rememberAccent) {
      setTtsAccent(accent);
      setActiveAccent(accent);
    }
    onPlayStart?.(accent);
    if (mode === "browser-only") {
      void speakBrowserOnly(text, {
        lang: accent,
        rate: rate ?? (slow ? 0.78 : 1.0),
        gender,
        onEnd: onPlayEnd,
      });
      return;
    }
    void speak(text, accent, {
      gender,
      slow,
      rate,
      onEnd: onPlayEnd,
    });
  };

  const triggerContent = children ?? (
    <Volume2 className="size-4" aria-hidden="true" />
  );

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        {asCustomTrigger ? (
          <button
            type="button"
            disabled={disabled}
            aria-label={ariaLabel}
            title={title}
            onClick={(e) => e.stopPropagation()}
            className={className}
          >
            {triggerContent}
          </button>
        ) : (
          <Button
            type="button"
            variant={variant}
            size={size}
            disabled={disabled}
            aria-label={ariaLabel}
            title={title}
            onClick={(e) => e.stopPropagation()}
            className={className}
          >
            {triggerContent}
          </Button>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align={align}
        side={side}
        sideOffset={6}
        data-testid="listen-accent-menu"
        onClick={(e) => e.stopPropagation()}
        onCloseAutoFocus={(e) => {
          if (onAfterPlay) {
            e.preventDefault();
            onAfterPlay();
          }
        }}
        className="z-[70] w-auto min-w-[96px] rounded-xl p-1 shadow-lg"
      >
        <div dir="ltr" className="space-y-0.5">
          {ACCENT_MENU_ORDER.map(({ code, shortLabel }) => {
            const isActive = activeAccent === code;
            const label =
              code === "en-GB" ? t("tts.listenUk") : t("tts.listenUs");
            return (
              <DropdownMenuItem
                key={code}
                data-testid={
                  code === "en-GB"
                    ? "listen-accent-option-uk"
                    : "listen-accent-option-us"
                }
                aria-label={label}
                onSelect={() => handleSelectAccent(code)}
                className={cn(
                  "flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold tracking-wide transition-colors",
                  isActive
                    ? "bg-blue-600/15 font-bold text-blue-700 focus:bg-blue-600/20 focus:text-blue-700 dark:bg-blue-500/25 dark:text-blue-200 dark:focus:bg-blue-500/30 dark:focus:text-blue-100"
                    : "text-foreground/85"
                )}
              >
                <Volume2
                  className={cn(
                    "size-4 shrink-0",
                    isActive
                      ? "text-blue-600 dark:text-blue-300"
                      : "opacity-50 group-focus/dropdown-menu-item:opacity-100"
                  )}
                  aria-hidden="true"
                />
                <span>{shortLabel}</span>
              </DropdownMenuItem>
            );
          })}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
