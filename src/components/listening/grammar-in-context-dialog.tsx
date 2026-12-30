"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Globe,
  GraduationCap,
  Layers,
  Lightbulb,
  MessageSquareQuote,
  Sparkles,
  Target,
  Volume2,
} from "lucide-react";
import type { ListeningTrack } from "@/data/listening-tracks";
import { useTranslation } from "@/hooks/use-translation";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import {
  parseExplanation,
  splitHighlightedSentence,
  tokenizeExplanationBullet,
} from "@/lib/grammar-display";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { GrammarFormula } from "./grammar-formula";

export interface GrammarInContextDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  track: ListeningTrack;
}

function renderTokenizedBullet(text: string) {
  const tokens = tokenizeExplanationBullet(text);
  return tokens.map((token, idx) => {
    if (token.tone === "warning") {
      return (
        <span
          key={idx}
          className="font-extrabold text-rose-700 dark:text-rose-300"
        >
          {token.text}
        </span>
      );
    }
    if (token.tone === "emphasis") {
      return (
        <span
          key={idx}
          className="font-bold text-amber-800 dark:text-amber-300"
        >
          {token.text}
        </span>
      );
    }
    if (token.tone === "suffix") {
      return (
        <code
          key={idx}
          dir="ltr"
          className="inline-block rounded-md border border-amber-500/30 bg-amber-500/10 px-1 py-0 font-mono text-[11px] font-bold text-amber-900 dark:border-amber-400/30 dark:bg-amber-400/15 dark:text-amber-200"
        >
          {token.text}
        </code>
      );
    }
    if (token.tone === "arrow") {
      return (
        <span
          key={idx}
          className="px-0.5 font-mono font-bold text-amber-700 dark:text-amber-300"
        >
          {token.text}
        </span>
      );
    }
    return <React.Fragment key={idx}>{token.text}</React.Fragment>;
  });
}

export function GrammarInContextDialog({
  open,
  onOpenChange,
  track,
}: GrammarInContextDialogProps) {
  const { t, isRTL } = useTranslation();
  const [arRevealState, setArRevealState] = useState<{
    trackId: string;
    open: boolean;
  }>({ trackId: track.id, open: false });

  const showArabicCard =
    arRevealState.trackId === track.id && arRevealState.open;

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setArRevealState({ trackId: track.id, open: false });
    }
    onOpenChange(nextOpen);
  };

  const activeExplanation = isRTL
    ? track.grammarFocus.explanationAr
    : track.grammarFocus.explanationEn || track.grammarFocus.explanationAr;

  const parsedExplanation = useMemo(
    () => parseExplanation(activeExplanation),
    [activeExplanation]
  );

  const parsedArabicExplanation = useMemo(
    () =>
      !isRTL && showArabicCard
        ? parseExplanation(track.grammarFocus.explanationAr)
        : null,
    [isRTL, showArabicCard, track.grammarFocus.explanationAr]
  );

  const canToggleArabic =
    !isRTL && Boolean(track.grammarFocus.explanationAr?.trim());

  const formulaLabels = useMemo(
    () => ({
      positive: t("listening.grammarKindPositive"),
      question: t("listening.grammarKindQuestion"),
      negative: t("listening.grammarKindNegative"),
      note: t("listening.grammarKindNote"),
      examples: t("listening.grammarExamplesFromRule"),
    }),
    [t]
  );

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        data-testid="listening-grammar-modal"
        className="max-h-[88vh] gap-4 overflow-y-auto p-4 sm:max-w-2xl sm:p-6"
      >
        <DialogHeader className="gap-2.5 text-start">
          {/* Compact top eyebrow badges */}
          <div className="flex flex-wrap items-center gap-1.5 pe-7">
            <span className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-muted/60 px-2.5 py-0.5 text-[10px] font-bold text-foreground">
              <GraduationCap className="size-3 text-blue-600 dark:text-blue-400" />
              <span>{t("listening.grammarTitle")}</span>
            </span>
            <Badge
              variant="secondary"
              className="h-5 rounded-full px-2 text-[10px] font-extrabold"
            >
              {track.level}
            </Badge>
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 text-[10px] font-bold text-blue-600 dark:text-blue-400">
              <Sparkles className="size-3" />
              <span>{t("listening.checkGrammarBadge")}</span>
            </span>
          </div>

          <DialogDescription className="sr-only">
            {t("listening.grammarModalDescription")}
          </DialogDescription>

          {/* 1. Rule Spotlight Hero Card — always first */}
          <section
            data-testid="listening-grammar-role"
            className="space-y-3 rounded-2xl border border-blue-500/30 bg-gradient-to-br from-blue-500/12 via-sky-500/8 to-transparent p-4 sm:p-5"
          >
            <DialogTitle
              dir={isRTL ? "rtl" : "ltr"}
              className="text-start text-lg font-extrabold leading-snug tracking-tight text-foreground sm:text-xl"
            >
              {isRTL ? track.grammarFocus.topicAr : track.grammarFocus.topicEn}
            </DialogTitle>

            <div className="flex items-start gap-2.5 rounded-xl border border-blue-500/20 bg-background/75 px-3.5 py-2.5 dark:bg-background/45">
              <Target
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-blue-600 dark:text-blue-400"
              />
              <div className="min-w-0 space-y-0.5">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  {t("listening.grammarRoleLabel")}
                </p>
                <p
                  dir={isRTL ? "rtl" : "ltr"}
                  className="text-start text-sm font-semibold leading-relaxed text-foreground"
                >
                  {isRTL ? track.grammarFocus.roleAr : track.grammarFocus.roleEn}
                </p>
              </div>
            </div>
          </section>
        </DialogHeader>

        <div className="min-w-0 space-y-4">
          {/* 2. Visual Structure & Formula */}
          <section
            data-testid="listening-grammar-pattern"
            className="space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10 text-emerald-600 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-400"
              >
                <Layers className="size-3.5" />
              </span>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                {t("listening.grammarPatternLabel")}
              </h3>
            </div>

            <GrammarFormula
              testId="listening-grammar-formula"
              variant="dialog"
              formula={track.grammarFocus.patternFormula}
              labels={formulaLabels}
            />
          </section>

          {/* 3. How It Works — Scannable bullets + Form changes + optional AR toggle */}
          <section
            data-testid="listening-grammar-explanation"
            className="space-y-3 rounded-2xl border border-amber-500/25 bg-amber-500/[0.04] p-4 dark:border-amber-400/20 dark:bg-amber-400/[0.04]"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="flex size-6 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/15 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300"
                >
                  <Lightbulb className="size-3.5" />
                </span>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  {t("listening.grammarHowItWorksLabel")}
                </h3>
              </div>

              {canToggleArabic && (
                <button
                  type="button"
                  data-testid="listening-grammar-ar-toggle"
                  aria-expanded={showArabicCard}
                  onClick={() =>
                    setArRevealState((prev) => ({
                      trackId: track.id,
                      open: prev.trackId === track.id ? !prev.open : true,
                    }))
                  }
                  className={cn(
                    "inline-flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-bold transition-colors",
                    showArabicCard
                      ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "border-border/70 bg-background/80 text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                >
                  <Globe className="size-3.5" />
                  <span>
                    {showArabicCard
                      ? t("listening.grammarHideArabic")
                      : t("listening.grammarShowArabic")}
                  </span>
                </button>
              )}
            </div>

            <ul className="space-y-2">
              {parsedExplanation.bullets.map((bullet, idx) => (
                <li
                  key={idx}
                  dir={isRTL ? "rtl" : "ltr"}
                  className="flex items-start gap-2.5 text-start text-xs leading-relaxed text-foreground/90 sm:text-sm"
                >
                  <span
                    aria-hidden="true"
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-amber-500 dark:bg-amber-400"
                  />
                  <span className="min-w-0 flex-1 break-words">
                    {renderTokenizedBullet(bullet)}
                  </span>
                </li>
              ))}
            </ul>

            {parsedExplanation.transformations.length >= 2 && (
              <div
                data-testid="listening-grammar-transformations"
                className="space-y-2 border-t border-amber-500/20 pt-3 dark:border-amber-400/15"
              >
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800/80 dark:text-amber-300/80">
                  {t("listening.grammarTransformationsLabel")}
                </p>
                <div dir="ltr" className="flex flex-wrap gap-1.5">
                  {parsedExplanation.transformations.map((pair, idx) => (
                    <span
                      key={`${idx}-${pair.from}-${pair.to}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-500/25 bg-background/85 px-2 py-1 font-mono text-[11px] leading-none shadow-[0_1px_0_rgba(0,0,0,0.02)] dark:border-amber-400/20 dark:bg-background/50"
                    >
                      <span className="text-muted-foreground">{pair.from}</span>
                      <ArrowRight
                        aria-hidden="true"
                        className="size-3 shrink-0 text-amber-600 dark:text-amber-400"
                      />
                      <span className="font-bold text-foreground">
                        {pair.to}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {parsedArabicExplanation && (
              <div
                dir="rtl"
                lang="ar"
                data-testid="listening-grammar-ar-panel"
                className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.07] p-3.5 text-start"
              >
                <p className="text-xs font-bold leading-relaxed text-emerald-900 dark:text-emerald-200">
                  {track.grammarFocus.roleAr}
                </p>
                <ul className="space-y-1.5">
                  {parsedArabicExplanation.bullets.map((bullet, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs leading-relaxed text-emerald-950/85 dark:text-emerald-100/90"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-1.5 shrink-0 rounded-full bg-emerald-500"
                      />
                      <span className="min-w-0 flex-1 break-words">
                        {bullet}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 4. In This Dialogue — Inline highlights + audio playback */}
          <section
            data-testid="listening-grammar-examples"
            className="space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className="flex size-6 shrink-0 items-center justify-center rounded-lg border border-sky-500/25 bg-sky-500/10 text-sky-600 dark:border-sky-400/25 dark:bg-sky-400/10 dark:text-sky-400"
              >
                <MessageSquareQuote className="size-3.5" />
              </span>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                {t("listening.grammarExamplesLabel")}
              </h3>
              <Badge
                variant="secondary"
                className="h-5 rounded-full px-1.5 text-[10px] font-bold"
              >
                {track.grammarFocus.examplesFromDialogue.length}
              </Badge>
            </div>

            <div className="space-y-2">
              {track.grammarFocus.examplesFromDialogue.map((ex, index) => {
                const sourceSeg = track.segments[ex.segmentIndex];
                const highlighted = sourceSeg
                  ? splitHighlightedSentence(sourceSeg.text, ex.highlight)
                  : null;

                return (
                  <div
                    key={`${ex.segmentIndex}-${index}`}
                    data-testid={`listening-grammar-example-${index}`}
                    className="space-y-2 rounded-xl border border-sky-500/20 bg-sky-500/[0.04] p-3.5 dark:border-sky-400/20 dark:bg-sky-400/[0.05]"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      {sourceSeg && highlighted ? (
                        <p
                          dir="ltr"
                          className="min-w-0 flex-1 text-start text-xs font-medium leading-relaxed text-foreground sm:text-sm"
                        >
                          &ldquo;
                          {highlighted.segments.map((seg, segIdx) =>
                            seg.highlighted ? (
                              <mark
                                key={segIdx}
                                className="rounded-md bg-sky-500/20 px-1 py-0.5 font-bold text-sky-900 ring-1 ring-sky-500/35 dark:bg-sky-400/20 dark:text-sky-100"
                              >
                                {seg.text}
                              </mark>
                            ) : (
                              <React.Fragment key={segIdx}>
                                {seg.text}
                              </React.Fragment>
                            )
                          )}
                          &rdquo;
                        </p>
                      ) : (
                        <span
                          dir="ltr"
                          className="rounded-md bg-sky-500/20 px-2 py-0.5 text-xs font-bold text-sky-900 ring-1 ring-sky-500/35 dark:bg-sky-400/20 dark:text-sky-100"
                        >
                          {ex.highlight}
                        </span>
                      )}

                      {sourceSeg && (
                        <ListenAccentButton
                          asCustomTrigger
                          text={sourceSeg.text}
                          ariaLabel={t("listening.listenExample")}
                          title={t("listening.listenExample")}
                          className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-sky-500/25 bg-background/85 text-sky-600 transition-colors hover:bg-sky-500/10 hover:text-sky-700 dark:border-sky-400/25 dark:bg-background/50 dark:text-sky-400"
                        >
                          <Volume2 className="size-3.5" />
                        </ListenAccentButton>
                      )}
                    </div>

                    {(!sourceSeg || !highlighted?.matched) && (
                      <span
                        dir="ltr"
                        className="inline-block rounded-md bg-sky-500/15 px-1.5 py-0.5 text-[11px] font-bold text-sky-800 dark:text-sky-200"
                      >
                        {ex.highlight}
                      </span>
                    )}

                    <div className="flex items-start gap-2 border-t border-sky-500/15 pt-2 dark:border-sky-400/15">
                      <Lightbulb
                        aria-hidden="true"
                        className="mt-0.5 size-3.5 shrink-0 text-sky-600/80 dark:text-sky-400/80"
                      />
                      <p
                        dir={isRTL ? "rtl" : "ltr"}
                        className="text-start text-xs leading-relaxed text-muted-foreground"
                      >
                        {isRTL ? ex.noteAr : ex.noteEn || ex.noteAr}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
