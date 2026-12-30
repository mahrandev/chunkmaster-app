"use client";

import React from "react";
import { ArrowLeft, ArrowRight, Volume2 } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { ArabicHint } from "@/components/shared/arabic-hint";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface WordDetailModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Headword shown as the dialog title. */
  word: string;
  ipa?: string | null;
  meaning: string;
  meaningAr?: string | null;
  example?: string | null;
  wordType?: string | null;
  /** TTS language code (defaults to `en-US`). */
  language?: string;
  /** 0-based global position used for the `#index / total` badge. */
  index: number;
  total: number;
  /** Badge rendered at the end of the header row (level, status, ...). */
  topBadge?: React.ReactNode;
  /** Optional extra details rendered under the IPA. */
  meta?: React.ReactNode;
  /** Action buttons rendered on the end side of the footer. */
  footerActions?: React.ReactNode;
  onPrev?: () => void;
  onNext?: () => void;
  canPrev?: boolean;
  canNext?: boolean;
  prevLabel?: string;
  nextLabel?: string;
  className?: string;
}

/**
 * Shared word detail dialog used by both the Core Vocabulary unit list and
 * the My Cards compact library. Mirrors the vocabulary modal design:
 * headword + IPA + audio, meaning with on-demand Arabic hint, example with
 * listen button, previous/next navigation, and page-specific footer actions.
 */
export function WordDetailModal({
  open,
  onOpenChange,
  word,
  ipa,
  meaning,
  meaningAr,
  example,
  wordType,
  index,
  total,
  topBadge,
  meta,
  footerActions,
  onPrev,
  onNext,
  canPrev = false,
  canNext = false,
  prevLabel,
  nextLabel,
  className,
}: WordDetailModalProps) {
  const { t, isRTL } = useTranslation();
  const PrevIcon = isRTL ? ArrowRight : ArrowLeft;
  const NextIcon = isRTL ? ArrowLeft : ArrowRight;
  const safeTotal = Math.max(total, 1);
  const safeIndex = Math.max(0, Math.min(index, safeTotal - 1));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "max-w-lg max-h-[90dvh] overflow-y-auto rounded-2xl",
          className
        )}
      >
        <DialogHeader className="space-y-2">
          <div className="flex items-center justify-between gap-2 pe-6">
            <Badge
              variant="secondary"
              className="text-[11px] font-bold tabular-nums"
            >
              #{safeIndex + 1} / {total}
            </Badge>
            {topBadge}
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
            <div className="space-y-0.5 min-w-0">
              <DialogTitle
                dir="ltr"
                className="text-2xl font-black text-foreground text-start break-words"
              >
                {word}
              </DialogTitle>
              <div className="flex flex-wrap items-center gap-2">
                <DialogDescription
                  dir="ltr"
                  className={cn(
                    "font-mono text-xs text-muted-foreground text-start",
                    !ipa && "sr-only"
                  )}
                >
                  {ipa ? `/${ipa}/` : meaning}
                </DialogDescription>
                <WordTypeBadge
                  wordType={wordType}
                  size="sm"
                  locale={isRTL ? "ar" : "en"}
                />
              </div>
              {meta}
            </div>

            <ListenAccentButton
              text={word}
              variant="outline"
              size="icon"
              ariaLabel={t("study.listen")}
              className="size-10 rounded-xl shrink-0 cursor-pointer"
            >
              <Volume2 className="size-5 text-blue-600 dark:text-blue-400" />
            </ListenAccentButton>
          </div>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 space-y-2">
            <div className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              {t("study.meaning")}
            </div>
            <p
              dir="ltr"
              className="text-sm font-medium text-foreground leading-relaxed text-start"
            >
              {meaning}
            </p>
            <ArabicHint meaningAr={meaningAr} />
          </div>

          {example ? (
            <div className="rounded-xl border border-border/60 bg-muted/30 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                  {t("study.example")}
                </span>
                <ListenAccentButton
                  text={example}
                  variant="ghost"
                  size="sm"
                  ariaLabel={t("study.listen")}
                  className="h-7 px-2 text-xs gap-1 cursor-pointer"
                >
                  <Volume2 className="size-3.5" />
                  <span>{t("study.listen")}</span>
                </ListenAccentButton>
              </div>
              <p
                dir="ltr"
                className="text-sm text-foreground/90 italic leading-relaxed text-start"
              >
                &ldquo;{example}&rdquo;
              </p>
            </div>
          ) : null}
        </div>

        <DialogFooter className="flex-col sm:flex-row sm:justify-between gap-2 pt-2 border-t border-border/50">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canPrev || !onPrev}
              onClick={onPrev}
              className="h-9 rounded-xl text-xs font-bold gap-1 cursor-pointer"
            >
              <PrevIcon className="size-3.5" />
              <span>{prevLabel ?? t("vocabulary.prevWord")}</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!canNext || !onNext}
              onClick={onNext}
              className="h-9 rounded-xl text-xs font-bold gap-1 cursor-pointer"
            >
              <span>{nextLabel ?? t("vocabulary.nextWord")}</span>
              <NextIcon className="size-3.5" />
            </Button>
          </div>

          {footerActions ? (
            <div className="flex flex-wrap items-center justify-end gap-2">
              {footerActions}
            </div>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
