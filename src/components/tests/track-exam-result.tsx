"use client";

import React, { useState } from "react";
import {
  Award,
  BookOpen,
  CalendarClock,
  Check,
  CheckCircle2,
  Headphones,
  Loader2,
  PenTool,
  PlusCircle,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useTranslation } from "@/hooks/use-translation";
import type { ComprehensiveExaminerReport } from "@/lib/placement-scoring";
import type { SentenceEvaluationItem, TrackCooldownStatus } from "@/lib/track-exam-engine";
import { ExaminerReportPanel } from "./examiner-report-panel";

export interface MissedTrackWordItem {
  chunk: string;
  ipa: string | null;
  meaning: string;
  example: string;
  wordType: string;
  category: string;
  alreadyInDeck: boolean;
}

export interface TrackExamResultData {
  attemptId: string;
  createdAt: string;
  trackKey: string;
  testType: "JOURNEY_BOOK" | "SPECIALIZED_TRACK";
  trackTitleEn: string;
  trackTitleAr: string;
  overallScore: number;
  passed: boolean;
  sectionScores: {
    context: number;
    definition: number;
    listening: number;
    sentences: number;
  };
  objectiveSummary: {
    contextCorrect: number;
    contextTotal: number;
    definitionCorrect: number;
    definitionTotal: number;
    listeningCorrect: number;
    listeningTotal: number;
  };
  sentenceEvaluations: SentenceEvaluationItem[];
  missedWords: MissedTrackWordItem[];
  examinerReport?: ComprehensiveExaminerReport | null;
  xpAwarded: number;
  cooldown?: TrackCooldownStatus | null;
}

interface TrackExamResultProps {
  result: TrackExamResultData;
  onRetake: (trackKey: string) => void;
  onClose: () => void;
}

export function TrackExamResult({
  result,
  onRetake,
  onClose,
}: TrackExamResultProps) {
  const { t, isRTL } = useTranslation();

  const [savedChunks, setSavedChunks] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const w of result.missedWords) {
      if (w.alreadyInDeck) initial[w.chunk.toLowerCase()] = true;
    }
    return initial;
  });
  const [savingChunk, setSavingChunk] = useState<string | null>(null);
  const [isSavingAll, setIsSavingAll] = useState(false);

  const saveOneWord = async (word: MissedTrackWordItem): Promise<boolean> => {
    const res = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chunk: word.chunk.slice(0, 300),
        ipa: word.ipa || null,
        meaning: word.meaning.slice(0, 1000),
        example: word.example.slice(0, 2000),
        category: word.category.slice(0, 100),
        wordType: word.wordType.slice(0, 60) || "Vocabulary",
        language: "en-US",
      }),
    });

    if (res.ok || res.status === 409) {
      return true;
    }
    return false;
  };

  const handleSaveSingleWord = async (word: MissedTrackWordItem) => {
    const key = word.chunk.toLowerCase();
    if (savedChunks[key]) return;
    setSavingChunk(key);
    try {
      const ok = await saveOneWord(word);
      if (ok) {
        setSavedChunks((prev) => ({ ...prev, [key]: true }));
        toast.success(isRTL ? `تم حفظ "${word.chunk}" في بطاقاتك` : `Saved "${word.chunk}" to your deck`);
      } else {
        toast.error(t("common.actionFailed"));
      }
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setSavingChunk(null);
    }
  };

  const pendingMissedWords = result.missedWords.filter(
    (w) => !savedChunks[w.chunk.toLowerCase()]
  );

  const handleSaveAllMissed = async () => {
    if (pendingMissedWords.length === 0) return;
    setIsSavingAll(true);
    let addedCount = 0;
    try {
      for (const word of pendingMissedWords) {
        const ok = await saveOneWord(word);
        if (ok) {
          addedCount += 1;
          setSavedChunks((prev) => ({ ...prev, [word.chunk.toLowerCase()]: true }));
        }
      }
      if (addedCount > 0) {
        toast.success(
          isRTL
            ? `تمت إضافة ${addedCount} كلمة إلى بطاقات المراجعة`
            : `Added ${addedCount} missed word(s) to your flashcards`
        );
      } else {
        toast.error(t("common.actionFailed"));
      }
    } finally {
      setIsSavingAll(false);
    }
  };

  const skillRows = [
    {
      key: "context",
      label: t("tests.track.sectionContext"),
      score: result.sectionScores.context,
      sub: `${result.objectiveSummary.contextCorrect}/${result.objectiveSummary.contextTotal}`,
      icon: <BookOpen className="size-4 text-blue-500" />,
    },
    {
      key: "definition",
      label: t("tests.track.sectionDefinition"),
      score: result.sectionScores.definition,
      sub: `${result.objectiveSummary.definitionCorrect}/${result.objectiveSummary.definitionTotal}`,
      icon: <Award className="size-4 text-emerald-500" />,
    },
    {
      key: "listening",
      label: t("tests.track.sectionListening"),
      score: result.sectionScores.listening,
      sub: `${result.objectiveSummary.listeningCorrect}/${result.objectiveSummary.listeningTotal}`,
      icon: <Headphones className="size-4 text-sky-500" />,
    },
    {
      key: "sentences",
      label: t("tests.track.sectionSentences"),
      score: result.sectionScores.sentences,
      sub: `${result.sentenceEvaluations.filter((e) => e.passed).length}/${result.sentenceEvaluations.length}`,
      icon: <PenTool className="size-4 text-sky-500" />,
    },
  ];

  return (
    <Card className="border-blue-500/30 bg-card shadow-lg rounded-2xl overflow-hidden font-outfit">
      <CardContent className="p-5 sm:p-7 space-y-6">
        {/* Header Summary */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-5">
          <div className="space-y-2">
            <div className="text-xs font-bold text-blue-600 dark:text-blue-400">
              {isRTL ? result.trackTitleAr : result.trackTitleEn}
            </div>
            <h3 className="text-xl font-extrabold text-foreground">
              {result.passed ? t("tests.track.passedTitle") : t("tests.track.keepPracticingTitle")}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                className={
                  result.passed
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                }
              >
                {result.passed ? t("tests.track.passedBadge") : t("tests.track.passThresholdNote")}
              </Badge>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-2.5 py-0.5 text-xs font-bold">
                <Sparkles className="size-3" />
                {t("tests.xpEarned", { xp: result.xpAwarded })}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-blue-500/10 border border-blue-500/20 px-5 py-3 text-center shrink-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("tests.overallScoreLabel")}
            </div>
            <div className="text-2xl font-black text-blue-600 dark:text-blue-400 tabular-nums">
              {result.overallScore}%
            </div>
          </div>
        </div>

        {/* 4 Section Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {skillRows.map((row) => (
            <div
              key={row.key}
              className="rounded-xl border border-border/60 bg-muted/25 p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-foreground">
                  {row.icon}
                  <span>{row.label}</span>
                </span>
                <span className="font-bold tabular-nums text-foreground">
                  {row.score}% <span className="text-muted-foreground font-normal">({row.sub})</span>
                </span>
              </div>
              <Progress value={row.score} className="h-2 bg-muted" />
            </div>
          ))}
        </div>

        {/* Rich Holistic Examiner Feedback (Overall Summary, Strengths, Weaknesses, Action Plan) */}
        <ExaminerReportPanel report={result.examinerReport} />

        {/* Sentence Evaluations */}
        {result.sentenceEvaluations.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
              <PenTool className="size-4 text-sky-500" />
              <span>{t("tests.track.sentenceReviewTitle")}</span>
            </h4>
            <div className="space-y-3">
              {result.sentenceEvaluations.map((ev) => (
                <div
                  key={ev.taskId}
                  className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span dir="ltr" className="text-sm font-bold text-blue-600 dark:text-blue-400">
                      {ev.word}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        ev.passed
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                      }
                    >
                      {ev.score}%
                    </Badge>
                  </div>
                  <p dir="ltr" className="text-xs italic text-foreground/90 bg-background/70 rounded-lg px-3 py-2 border border-border/40 text-left">
                    &ldquo;{ev.userSentence}&rdquo;
                  </p>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {isRTL ? ev.feedbackAr : ev.feedbackEn}
                  </p>
                  <p dir="ltr" className="text-[11px] text-emerald-700 dark:text-emerald-300 text-left">
                    <span className="font-semibold">
                      {isRTL ? "مثال نموذجي: " : "Model example: "}
                    </span>
                    {ev.improvedSentence}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Missed Words Recovery Panel */}
        <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h4 className="text-sm font-bold text-foreground flex items-center gap-2">
              <CheckCircle2 className="size-4 text-amber-500" />
              <span>
                {result.missedWords.length > 0
                  ? t("tests.track.missedWordsTitle", { count: result.missedWords.length })
                  : t("tests.track.allCorrectNote")}
              </span>
            </h4>
            {pendingMissedWords.length > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={handleSaveAllMissed}
                disabled={isSavingAll}
                className="h-8 text-xs font-bold bg-blue-600 text-white hover:bg-blue-500 gap-1.5 cursor-pointer"
              >
                {isSavingAll ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <PlusCircle className="size-3.5" />
                )}
                <span>{t("tests.track.addAllMissed")}</span>
              </Button>
            )}
          </div>

          {result.missedWords.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {result.missedWords.map((w) => {
                const key = w.chunk.toLowerCase();
                const isSaved = Boolean(savedChunks[key]);
                const isBusy = savingChunk === key;

                return (
                  <div
                    key={w.chunk}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-background/80 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div dir="ltr" className="text-xs font-bold text-foreground truncate text-left">
                        {w.chunk}
                      </div>
                      <div dir="ltr" className="text-[11px] text-muted-foreground truncate text-left">
                        {w.meaning}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={isSaved ? "ghost" : "outline"}
                      disabled={isSaved || isBusy || isSavingAll}
                      onClick={() => handleSaveSingleWord(w)}
                      className="h-7 px-2.5 text-[11px] font-semibold shrink-0 cursor-pointer"
                    >
                      {isBusy ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : isSaved ? (
                        <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <Check className="size-3" />
                          {t("tests.track.inDeckLabel")}
                        </span>
                      ) : (
                        t("tests.track.addSingleMissed")
                      )}
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-border/50">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="h-9 text-xs cursor-pointer"
          >
            {t("tests.track.backToHub")}
          </Button>
          {result.cooldown && !result.cooldown.canTakeTest ? (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
              <CalendarClock className="size-3.5 shrink-0" />
              <span>
                {t("tests.retakeUnlocksIn", {
                  days: result.cooldown.daysRemaining,
                  date: result.cooldown.nextAvailableAt
                    ? new Date(result.cooldown.nextAvailableAt).toLocaleDateString(
                        isRTL ? "ar-EG" : "en-US",
                        { month: "short", day: "numeric" }
                      )
                    : "",
                })}
              </span>
            </span>
          ) : (
            <Button
              type="button"
              size="sm"
              onClick={() => onRetake(result.trackKey)}
              className="h-9 text-xs font-bold bg-blue-600 text-white hover:bg-blue-500 gap-1.5 cursor-pointer"
            >
              <RefreshCw className="size-3.5" />
              <span>{t("tests.track.retakeNewSet")}</span>
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
