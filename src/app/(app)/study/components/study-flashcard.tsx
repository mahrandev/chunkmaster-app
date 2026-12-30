"use client";

import { useEffect, useState } from "react";
import { useTranslation } from "@/hooks/use-translation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SpellingPracticePanel } from "./spelling-practice-panel";
import { IncorrectAttempt } from "@/components/shared/incorrect-attempt";
import { Volume2, Video, Sparkles, CheckCircle2, Gauge, UserRound, Pencil } from "lucide-react";
import {
  speak,
  getTtsVoiceGender,
  setTtsVoiceGender,
  getTtsSpeed,
  setTtsSpeed,
  type TtsVoiceGender,
  type TtsSpeedMode,
} from "@/lib/tts";
import { getTtsAccent } from "@/lib/tts-accent";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { computeSpellingDiff, maskChunkInText } from "@/lib/study-utils";
import { splitLegacyBilingualMeaning, isSpecializedBookCategory } from "@/lib/chunk-normalizer";
import { ArabicHint } from "@/components/shared/arabic-hint";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import type { StudyCard } from "@/hooks/use-study-session";
import type { CardDirection, SingleCardReviewMode } from "@/types";

interface StudyFlashcardProps {
  card: StudyCard;
  isFlipped: boolean;
  setIsFlipped: (val: boolean) => void;
  activePracticeMode: string;
  reviewMode?: SingleCardReviewMode;
  cardDirection?: CardDirection;
  isAnswerChecked: boolean;
  isSpellingCorrect: boolean | null;
  typedAnswer: string;
  setIsContextOpen: (val: boolean) => void;
  setIsAiTutorOpen: (val: boolean) => void;
  onCheckSpelling: (answer: string) => void;
  onEditCard?: () => void;
}

export function StudyFlashcard({
  card,
  isFlipped,
  setIsFlipped,
  activePracticeMode,
  reviewMode,
  cardDirection = "normal",
  isAnswerChecked,
  isSpellingCorrect,
  typedAnswer,
  setIsContextOpen,
  setIsAiTutorOpen,
  onCheckSpelling,
  onEditCard,
}: StudyFlashcardProps) {
  const { t, isRTL } = useTranslation();
  const [voiceGender, setVoiceGenderState] = useState<TtsVoiceGender>(() => getTtsVoiceGender());
  const [speedMode, setSpeedModeState] = useState<TtsSpeedMode>(() => getTtsSpeed());

  useEffect(() => {
    const syncSettings = () => {
      setVoiceGenderState(getTtsVoiceGender());
      setSpeedModeState(getTtsSpeed());
    };
    window.addEventListener("chunkmaster-tts-settings-changed", syncSettings);
    return () => window.removeEventListener("chunkmaster-tts-settings-changed", syncSettings);
  }, []);

  const toggleVoiceGender = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next: TtsVoiceGender = voiceGender === "male" ? "female" : "male";
    setTtsVoiceGender(next);
    setVoiceGenderState(next);
    speak(card.chunk, getTtsAccent(), { gender: next, slow: speedMode === "slow" });
  };

  const toggleSpeedMode = (e: React.MouseEvent) => {
    e.stopPropagation();
    const next: TtsSpeedMode = speedMode === "normal" ? "slow" : "normal";
    setTtsSpeed(next);
    setSpeedModeState(next);
    speak(card.chunk, getTtsAccent(), { gender: voiceGender, slow: next === "slow" });
  };

  const effectiveReviewMode: SingleCardReviewMode =
    reviewMode ??
    (activePracticeMode === "writing"
      ? "dictation"
      : cardDirection === "reverse"
        ? "meaning_to_word"
        : "flashcard");
  const isTypingMode =
    effectiveReviewMode === "dictation" || effectiveReviewMode === "meaning_to_word";
  const { meaningEn: resolvedMeaningEn, meaningAr: resolvedMeaningAr } =
    splitLegacyBilingualMeaning(card.meaning, card.meaningAr);
  const displayMeaningEn = resolvedMeaningEn || card.meaning;
  const isReverseMode = effectiveReviewMode === "meaning_to_word";
  const maskedReverseMeaning = isReverseMode
    ? maskChunkInText(resolvedMeaningEn || card.meaning, card.chunk)
    : displayMeaningEn;
  const clozeSentence = card.example ? maskChunkInText(card.example, card.chunk) : null;

  const cornerBadge = (
    <div className="font-outfit select-none">
      {card.reps === 0 ? (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/20">
          {t("study.newWord")}
        </span>
      ) : (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-500 dark:text-blue-400 border border-blue-500/20">
          {t("study.reviewWord")}
        </span>
      )}
    </div>
  );

  // In unflipped typing modes (dictation / meaning_to_word), render without 3D CSS transform or absolute inset-0
  // so tall cards expand naturally on mobile and position:sticky thumb CTAs stick cleanly.
  if (isTypingMode && !isFlipped) {
    return (
      <div className="select-none w-full">
        <SpellingPracticePanel
          card={card}
          variant={effectiveReviewMode}
          isAnswerChecked={isAnswerChecked}
          onCheckSpelling={onCheckSpelling}
          statusBadge={cornerBadge}
        />
      </div>
    );
  }

  return (
    <div
      className={`${isFlipped ? "select-text" : "select-none"} ${isTypingMode ? "" : "cursor-pointer"}`}
      style={{ perspective: "1000px" }}
      onClick={() => {
        if (!isTypingMode) {
          setIsFlipped(true);
        }
      }}
    >
      <div
        className="relative transition-transform duration-500"
        style={{
          transformStyle: "preserve-3d",
          transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
          minHeight: "420px",
        }}
      >
        {/* Front Side */}
        <Card
          className="absolute inset-0 border-border bg-card flex flex-col items-center justify-center p-5 sm:p-8 text-center"
          style={{ backfaceVisibility: "hidden" }}
        >
          {/* Badge showing if the card is a New Word or Review Word */}
          <div className="absolute top-3 end-3 z-10">{cornerBadge}</div>
          <CardContent className="flex flex-col items-center gap-4 pt-0 w-full">
            {isTypingMode ? (
              <SpellingPracticePanel
                card={card}
                variant={effectiveReviewMode}
                isAnswerChecked={isAnswerChecked}
                onCheckSpelling={onCheckSpelling}
              />
            ) : isReverseMode ? (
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
                <div className="text-3xl sm:text-4xl font-bold text-foreground leading-snug max-w-xl">
                  {maskedReverseMeaning}
                </div>
                {clozeSentence && (
                  <div className="bg-muted/35 border border-border/50 rounded-xl px-4 py-3 max-w-lg w-full">
                    <div className="text-[10px] uppercase tracking-wider font-semibold text-muted-foreground mb-1">
                      {t("study.clozePrompt")}
                    </div>
                    <p className="text-sm text-muted-foreground italic" dir="ltr">
                      &ldquo;{clozeSentence}&rdquo;
                    </p>
                  </div>
                )}
                {card.category && (
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {card.category}
                  </span>
                )}
                <p className="text-xs text-muted-foreground mt-2">{t("study.tapOrSpace")}</p>
              </>
            ) : (
              <>
                <div className="text-5xl font-bold text-foreground leading-tight">{card.chunk}</div>
                {(card.ipa || card.wordType) && (
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {card.ipa && (
                      <div className="font-mono text-muted-foreground text-base">[{card.ipa}]</div>
                    )}
                    <WordTypeBadge
                      wordType={card.wordType}
                      size="sm"
                      locale={isRTL ? "ar" : "en"}
                    />
                  </div>
                )}
                <div className="flex flex-wrap items-center justify-center gap-2 mt-1" onClick={(e) => e.stopPropagation()}>
                  <ListenAccentButton
                    text={card.chunk}
                    gender={voiceGender}
                    slow={speedMode === "slow"}
                    size="sm"
                    variant="ghost"
                    ariaLabel={t("study.listen")}
                  >
                    <Volume2 className="size-4 mr-1" /> {t("study.listen")}
                  </ListenAccentButton>
                  <Button
                    size="sm"
                    variant="outline"
                    title={isRTL ? "استماع ببطء (0.8x)" : "Listen Slowly (0.8x)"}
                    className={`h-8 px-2.5 text-xs font-semibold ${
                      speedMode === "slow"
                        ? "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/40"
                        : "text-muted-foreground"
                    }`}
                    onClick={toggleSpeedMode}
                  >
                    <Gauge className="size-3.5 mr-1" />
                    {speedMode === "slow" ? "🐢 0.8x" : "1.0x"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    title={isRTL ? "تبديل الصوت (رجل / بنت)" : "Switch Voice (Male / Female)"}
                    className="h-8 px-2.5 text-xs font-semibold text-blue-600 dark:text-blue-400 border-blue-500/30 bg-blue-500/5 hover:bg-blue-500/15"
                    onClick={toggleVoiceGender}
                  >
                    <UserRound className="size-3.5 mr-1" />
                    {voiceGender === "male"
                      ? isRTL
                        ? "👨 صوت رجل"
                        : "👨 Male"
                      : isRTL
                        ? "👩 صوت بنت"
                        : "👩 Female"}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-4">{t("study.tapOrSpace")}</p>
              </>
            )}
          </CardContent>
        </Card>

        {/* Back Side */}
        <Card
          className="relative border-border bg-card w-full min-h-[420px]"
          style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
        >
          {/* Top-right controls: Quick Edit + Card status badge */}
          <div
            className="absolute top-3 right-3 z-10 font-outfit select-none flex items-center gap-2"
            onClick={(e) => e.stopPropagation()}
          >
            {onEditCard && (
              <Button
                type="button"
                size="icon"
                variant="ghost"
                title={t("study.editCard")}
                aria-label={t("study.editCard")}
                onClick={(e) => {
                  e.stopPropagation();
                  onEditCard();
                }}
                className="size-7 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted/60 cursor-pointer"
              >
                <Pencil className="size-3.5" />
              </Button>
            )}
            {card.reps === 0 ? (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border border-emerald-500/20">
                {t("study.newWord")}
              </span>
            ) : (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/10 text-blue-500 dark:text-blue-400 border border-blue-500/20">
                {t("study.reviewWord")}
              </span>
            )}
          </div>
          <CardContent className="pt-6 space-y-4">
            {isTypingMode && isAnswerChecked && (
              <div className={`p-4 rounded-xl border text-sm font-medium transition-all duration-300 ${
                isSpellingCorrect
                  ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                  : "bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400"
              }`}>
                {isSpellingCorrect ? (
                  <p className="flex items-center justify-center gap-1.5 font-bold">
                    <CheckCircle2 className="size-4 animate-bounce text-emerald-500" /> {t("study.spellingCorrect")}
                  </p>
                ) : (
                  <div className="space-y-2.5 text-center">
                    <p className="font-bold text-red-500 leading-tight">{t("study.spellingIncorrect")}</p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-x-4 gap-y-1.5 pt-2 border-t border-red-500/10 mt-2 text-xs">
                      <p className="opacity-90 flex items-center gap-1.5">
                        <span className="text-red-700/80 dark:text-red-300/80">{t("study.yourSpelling")}</span>
                        <IncorrectAttempt attempt={typedAnswer} className="font-bold text-red-600 dark:text-red-400" iconSize={13} />
                      </p>
                      <span className="hidden sm:inline text-red-500/20">|</span>
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                        <span className="text-red-700/80 dark:text-red-300/80 font-normal">{t("study.correctSpelling")} </span>
                        <span dir="ltr" className="font-mono tracking-wide inline-flex items-center gap-0.5 bg-background/60 px-2 py-0.5 rounded border border-border/50">
                          {computeSpellingDiff(typedAnswer, card.chunk).map((tok, idx) => (
                            <span
                              key={idx}
                              className={
                                tok.matched
                                  ? "text-emerald-600 dark:text-emerald-400 font-bold"
                                  : "text-red-500 dark:text-red-400 font-extrabold underline decoration-wavy"
                              }
                            >
                              {tok.char === " " ? "\u00A0" : tok.char}
                            </span>
                          ))}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-col items-center gap-2">
              <div className="text-center text-3xl font-bold text-foreground">{card.chunk}</div>
              {(card.ipa || card.wordType) && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {card.ipa && (
                    <div className="font-mono text-xs text-muted-foreground">[{card.ipa}]</div>
                  )}
                  <WordTypeBadge
                    wordType={card.wordType}
                    size="sm"
                    locale={isRTL ? "ar" : "en"}
                  />
                </div>
              )}
              <div className="flex items-center justify-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                <ListenAccentButton
                  text={card.chunk}
                  gender={voiceGender}
                  slow={false}
                  size="sm"
                  variant="ghost"
                  ariaLabel={t("study.listen")}
                  className="h-7 px-2 text-xs"
                >
                  <Volume2 className="size-3.5 mr-1" /> {t("study.listen")}
                </ListenAccentButton>
                <ListenAccentButton
                  text={card.chunk}
                  gender={voiceGender}
                  slow={true}
                  size="sm"
                  variant="outline"
                  ariaLabel={isRTL ? "استماع ببطء (0.8x)" : "Listen slowly (0.8x)"}
                  className="h-7 px-2 text-[11px]"
                >
                  🐢 0.8x
                </ListenAccentButton>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 px-2 text-[11px] text-blue-600 dark:text-blue-400 border-blue-500/30"
                  onClick={toggleVoiceGender}
                >
                  {voiceGender === "male" ? (isRTL ? "👨 رجل" : "👨 Male") : (isRTL ? "👩 بنت" : "👩 Female")}
                </Button>
              </div>
            </div>

            {/* Meaning */}
            <div className="space-y-2">
              <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">{t("study.meaning")}</div>
              <div className="flex items-start gap-2">
                <p className="text-base text-foreground flex-1">{displayMeaningEn}</p>
                <ListenAccentButton
                  asCustomTrigger
                  text={displayMeaningEn}
                  gender={voiceGender}
                  ariaLabel={t("study.listen")}
                  className="text-muted-foreground hover:text-foreground transition-colors mt-0.5 cursor-pointer"
                >
                  <Volume2 className="size-3.5" />
                </ListenAccentButton>
              </div>
              <ArabicHint meaningAr={resolvedMeaningAr} />
            </div>

            {/* Example */}
            {card.example && (
              <div>
                <div className="text-xs text-muted-foreground uppercase tracking-widest mb-1">{t("study.example")}</div>
                <div className="flex items-start gap-2">
                  <p className="text-base text-muted-foreground italic flex-1">&ldquo;{card.example}&rdquo;</p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <ListenAccentButton
                      asCustomTrigger
                      text={card.example}
                      gender={voiceGender}
                      slow={false}
                      title={isRTL ? "استماع للجملة" : "Listen to example"}
                      ariaLabel={isRTL ? "استماع للجملة" : "Listen to example"}
                      className="text-muted-foreground hover:text-foreground transition-colors mt-0.5 cursor-pointer"
                    >
                      <Volume2 className="size-3.5" />
                    </ListenAccentButton>
                    <ListenAccentButton
                      asCustomTrigger
                      text={card.example}
                      gender={voiceGender}
                      slow={true}
                      title={isRTL ? "استماع للجملة ببطء (0.8x)" : "Listen slowly (0.8x)"}
                      ariaLabel={isRTL ? "استماع للجملة ببطء (0.8x)" : "Listen slowly (0.8x)"}
                      className="text-[10px] font-bold px-1.5 py-0.5 rounded border border-border/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                    >
                      🐢
                    </ListenAccentButton>
                  </div>
                </div>
              </div>
            )}

            {/* Notes */}
            {card.conclusions && (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
                <p className="text-xs text-amber-600 dark:text-amber-300 whitespace-pre-line">{card.conclusions}</p>
              </div>
            )}

            {/* Compact Context + Learn by Specialty Actions */}
            <div className={`grid grid-cols-1 ${!isSpecializedBookCategory(card.category) ? "sm:grid-cols-2" : ""} gap-2 pt-1`}>
              <Button size="sm" variant="outline" className="w-full cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsContextOpen(true);
                }}>
                <Video className="size-3.5 mr-2" /> {t("study.watchContext")}
              </Button>

              {!isSpecializedBookCategory(card.category) && (
                <Button size="sm" variant="outline" className="w-full cursor-pointer bg-blue-50/50 dark:bg-blue-950/20 border-blue-200/60 dark:border-blue-900/50 hover:bg-blue-100 dark:hover:bg-blue-900/40 text-blue-600 dark:text-blue-400 font-medium"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsAiTutorOpen(true);
                  }}>
                  <Sparkles className="size-3.5 mr-2 text-blue-500" /> {t("study.learnBySpecialty")}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
