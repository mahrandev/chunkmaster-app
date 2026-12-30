"use client";

import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Volume2, Lightbulb } from "lucide-react";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { useTranslation } from "@/hooks/use-translation";
import { buildProgressiveHint, maskChunkInText } from "@/lib/study-utils";
import { splitLegacyBilingualMeaning } from "@/lib/chunk-normalizer";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import type { StudyCard } from "@/hooks/use-study-session";

interface SpellingPracticePanelProps {
  card: StudyCard;
  variant?: "dictation" | "meaning_to_word";
  isAnswerChecked: boolean;
  onCheckSpelling: (answer: string) => void;
  statusBadge?: ReactNode;
}

export function SpellingPracticePanel({
  card,
  variant = "dictation",
  isAnswerChecked,
  onCheckSpelling,
  statusBadge,
}: SpellingPracticePanelProps) {
  const { t, isRTL } = useTranslation();
  const [localAnswer, setLocalAnswer] = useState("");
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [showContextInDictation, setShowContextInDictation] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const { meaningEn } = splitLegacyBilingualMeaning(card.meaning, card.meaningAr);
  const maskedMeaning = maskChunkInText(meaningEn || card.meaning, card.chunk);
  const clozeSentence = card.example ? maskChunkInText(card.example, card.chunk) : null;
  const isMeaningMode = variant === "meaning_to_word";

  const refocusInput = () => {
    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  };

  const handleCheck = () => {
    if (localAnswer.trim()) {
      onCheckSpelling(localAnswer);
    }
  };

  return (
    <div className="space-y-4 w-full" onClick={(e) => e.stopPropagation()}>
      <Card className="relative border-border bg-card flex flex-col items-center justify-center p-5 sm:p-8 text-center w-full min-h-[340px]">
        {statusBadge && <div className="absolute top-3 end-3 z-10">{statusBadge}</div>}
        <CardContent className="flex flex-col items-center gap-4 pt-2 sm:pt-0 w-full max-w-md mx-auto px-0">
          {isMeaningMode ? (
            <>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-widest text-blue-600 dark:text-blue-400 bg-blue-500/10 border border-blue-500/20 px-3 py-1 rounded-full">
                  {t("study.reversePromptTitle")}
                </span>
                <WordTypeBadge
                  wordType={card.wordType}
                  size="sm"
                  locale={isRTL ? "ar" : "en"}
                />
              </div>
              <div className="w-full space-y-2 rounded-xl bg-muted/35 border border-border/50 px-4 py-3.5 text-center">
                <div className="text-[11px] uppercase tracking-wider font-bold text-muted-foreground">
                  {t("study.meaning")}
                </div>
                <p dir="ltr" className="text-base font-semibold text-foreground">
                  {maskedMeaning}
                </p>
                {clozeSentence && (
                  <p className="text-xs italic text-muted-foreground pt-1.5 border-t border-border/40" dir="ltr">
                    &ldquo;{clozeSentence}&rdquo;
                  </p>
                )}
              </div>
              <div className="flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={isAnswerChecked || hintLevel >= 2}
                  onClick={() => {
                    setHintLevel((prev) => (prev === 0 ? 1 : 2));
                    refocusInput();
                  }}
                  className="min-h-11 px-4 py-2 rounded-full bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 text-xs font-bold transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1.5"
                >
                  <Lightbulb className="size-3.5" />
                  {t("study.hint")}
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Audio & Progressive Hint Controls for Dictation */}
              <div className="flex items-center justify-center gap-3">
                <ListenAccentButton
                  asCustomTrigger
                  text={card.chunk}
                  slow={false}
                  ariaLabel={t("study.listen")}
                  onAfterPlay={refocusInput}
                  className="w-16 h-16 rounded-full bg-blue-600/10 dark:bg-blue-400/10 hover:bg-blue-600/20 text-blue-600 dark:text-blue-400 flex items-center justify-center transition-all duration-300 transform hover:scale-105 active:scale-95 shadow-md shadow-blue-600/5 group cursor-pointer"
                >
                  <Volume2 className="size-7 group-hover:animate-bounce" />
                </ListenAccentButton>
                <ListenAccentButton
                  asCustomTrigger
                  text={card.chunk}
                  slow={true}
                  title="0.8x Slow"
                  ariaLabel="0.8x Slow"
                  onAfterPlay={refocusInput}
                  className="min-h-11 px-3.5 py-2 rounded-full bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-xs font-bold transition-all cursor-pointer"
                >
                  🐢 0.8x
                </ListenAccentButton>
                <button
                  type="button"
                  disabled={isAnswerChecked || hintLevel >= 2}
                  onClick={() => {
                    setHintLevel((prev) => (prev === 0 ? 1 : 2));
                    refocusInput();
                  }}
                  className="min-h-11 px-3.5 py-2 rounded-full bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 border border-cyan-500/30 text-xs font-bold transition-all cursor-pointer disabled:opacity-40 flex items-center gap-1"
                >
                  <Lightbulb className="size-3.5" />
                  {t("study.hint")}
                </button>
              </div>

              <div className="flex items-center justify-center gap-2">
                <WordTypeBadge
                  wordType={card.wordType}
                  size="xs"
                  locale={isRTL ? "ar" : "en"}
                />
              </div>
              {(maskedMeaning || clozeSentence) && (
                <div className="w-full text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowContextInDictation((prev) => !prev);
                      refocusInput();
                    }}
                    className="text-[11px] font-semibold text-muted-foreground hover:text-foreground underline-offset-2 hover:underline cursor-pointer"
                  >
                    {t("study.clozePrompt")}
                  </button>
                  {showContextInDictation && (
                    <div className="mt-2 w-full space-y-1.5 rounded-xl bg-muted/35 border border-border/50 px-4 py-2.5 text-center">
                      <p dir="ltr" className="text-xs font-medium text-foreground">{maskedMeaning}</p>
                      {clozeSentence && (
                        <p className="text-[11px] italic text-muted-foreground" dir="ltr">
                          &ldquo;{clozeSentence}&rdquo;
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {(hintLevel === 1 || hintLevel === 2) && (
            <div
              dir="ltr"
              className="w-full text-center font-mono text-sm tracking-wider font-bold text-blue-600 dark:text-blue-400 bg-blue-500/10 border border-blue-500/20 rounded-lg py-1.5 px-3"
            >
              {buildProgressiveHint(card.chunk, hintLevel)}
            </div>
          )}

          <div className="relative w-full">
            <input
              ref={inputRef}
              type="text"
              dir="ltr"
              placeholder={t("study.typeSpelling")}
              value={localAnswer}
              onChange={(e) => setLocalAnswer(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && localAnswer.trim() && !isAnswerChecked) {
                  handleCheck();
                }
              }}
              disabled={isAnswerChecked}
              className="w-full px-4 py-3 rounded-xl border text-center text-lg font-semibold bg-background/50 border-border focus:border-blue-500 focus:ring-blue-500 focus:outline-none focus:ring-2 transition-all duration-300"
              autoFocus
            />
          </div>
        </CardContent>
      </Card>

      {/* Thumb-Zone Sticky Check CTA outside any transformed ancestor */}
      <div className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:static z-20 p-2 rounded-2xl bg-background/85 backdrop-blur-md border border-border/60 shadow-lg md:p-0 md:bg-transparent md:border-0 md:shadow-none md:backdrop-blur-none">
        <Button
          onClick={handleCheck}
          disabled={!localAnswer.trim() || isAnswerChecked}
          className="w-full h-11 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold rounded-xl transition-all duration-300 cursor-pointer shadow-md"
        >
          {t("study.checkSpelling")}
        </Button>
      </div>
    </div>
  );
}
