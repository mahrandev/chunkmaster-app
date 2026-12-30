"use client";

import React, { useState } from "react";
import {
  BookA,
  BookOpen,
  Check,
  CheckCircle2,
  Clapperboard,
  Headphones,
  Loader2,
  PenTool,
  PlusCircle,
  Sparkles,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useTranslation } from "@/hooks/use-translation";
import type {
  WeeklyExamResultData,
  WeeklyMissedChunkItem,
} from "@/lib/weekly-exam-types";
import { ExaminerReportPanel } from "./examiner-report-panel";

interface WeeklyExamResultProps {
  result: WeeklyExamResultData;
  onClose: () => void;
}

export function WeeklyExamResult({ result, onClose }: WeeklyExamResultProps) {
  const { t, isRTL } = useTranslation();

  const [savedChunks, setSavedChunks] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    for (const item of result.missedChunks) {
      if (item.alreadyInDeck) initial[item.chunk.toLowerCase()] = true;
    }
    return initial;
  });
  const [savingSingle, setSavingSingle] = useState<string | null>(null);
  const [savingAll, setSavingAll] = useState(false);

  const pendingChunks = result.missedChunks.filter(
    (item) => !savedChunks[item.chunk.toLowerCase()]
  );

  const handleSaveSingleChunk = async (item: WeeklyMissedChunkItem) => {
    const lower = item.chunk.toLowerCase();
    if (savedChunks[lower]) return;
    setSavingSingle(lower);
    try {
      const res = await fetch("/api/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chunk: item.chunk.slice(0, 300),
          ipa: item.ipa || null,
          meaning: (item.meaning || item.chunk).slice(0, 1000),
          example: item.example ? item.example.slice(0, 2000) : null,
          category: "Weekly Exam Recovery",
          wordType: item.wordType.slice(0, 60) || "Phrase",
          language: "en-US",
        }),
      });
      if (res.ok || res.status === 409) {
        setSavedChunks((prev) => ({ ...prev, [lower]: true }));
        if (res.ok) {
          window.dispatchEvent(
            new CustomEvent("chunkmaster-due-changed", { detail: { delta: 1 } })
          );
        }
        toast.success(
          t("tests.weekly.chunkSavedToast", { chunk: item.chunk })
        );
      } else {
        toast.error(t("common.actionFailed"));
      }
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setSavingSingle(null);
    }
  };

  const handleSaveAllMissed = async () => {
    if (pendingChunks.length === 0) return;
    setSavingAll(true);
    try {
      let totalAdded = 0;
      for (let i = 0; i < pendingChunks.length; i += 30) {
        const batch = pendingChunks.slice(i, i + 30);
        const res = await fetch("/api/cards/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cards: batch.map((item) => ({
              chunk: item.chunk.slice(0, 300),
              ipa: item.ipa || null,
              meaning: (item.meaning || item.chunk).slice(0, 1000),
              example: item.example ? item.example.slice(0, 2000) : null,
              category: "Weekly Exam Recovery",
              wordType: item.wordType.slice(0, 60) || "Phrase",
              language: "en-US",
            })),
          }),
        });
        if (!res.ok) {
          throw new Error("Bulk save failed");
        }
        const json = (await res.json().catch(() => ({}))) as {
          addedCount?: number;
        };
        totalAdded += json.addedCount ?? batch.length;
        setSavedChunks((prev) => {
          const next = { ...prev };
          for (const item of batch) {
            next[item.chunk.toLowerCase()] = true;
          }
          return next;
        });
      }

      if (totalAdded > 0) {
        window.dispatchEvent(
          new CustomEvent("chunkmaster-due-changed", {
            detail: { delta: totalAdded },
          })
        );
      }

      toast.success(
        t("tests.weekly.bulkSavedToast", { count: totalAdded || pendingChunks.length })
      );
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setSavingAll(false);
    }
  };

  const courseRows = [
    {
      key: "vocab",
      label: t("hub.vocabCourse"),
      score: result.sectionScores.vocab,
      icon: <BookA className="size-4 text-blue-500" />,
    },
    {
      key: "shadowing",
      label: t("hub.shadowingCourse"),
      score: result.sectionScores.shadowing,
      icon: <Clapperboard className="size-4 text-sky-500" />,
    },
    {
      key: "reading",
      label: t("hub.readingCourse"),
      score: result.sectionScores.reading,
      icon: <BookOpen className="size-4 text-emerald-500" />,
    },
    {
      key: "listening",
      label: t("hub.listeningCourse"),
      score: result.sectionScores.listening,
      icon: <Headphones className="size-4 text-sky-500" />,
    },
    {
      key: "writing",
      label: t("tests.weekly.sectionWriting"),
      score: result.sectionScores.writing,
      icon: <PenTool className="size-4 text-amber-500" />,
    },
  ];

  return (
    <Card className="border-sky-500/30 bg-card shadow-lg rounded-2xl overflow-hidden font-outfit">
      <CardContent className="p-5 sm:p-7 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 dark:text-sky-400">
              <Sparkles className="size-3.5" />
              <span>{t("tests.weekly.reportBadge")}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-foreground">
              {t("tests.weekly.reportTitle", { level: result.cefrLevel })}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className="text-xs font-bold">
                {t("tests.weekly.objectiveRatio", {
                  correct: result.objectiveSummary.correctCount,
                  total: result.objectiveSummary.totalCount,
                })}
              </Badge>
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30 px-2.5 py-0.5 text-xs font-bold">
                <Sparkles className="size-3" />
                {t("tests.xpEarned", { xp: result.xpAwarded })}
              </span>
            </div>
          </div>

          <div className="rounded-xl bg-sky-500/10 border border-sky-500/25 px-5 py-3 text-center shrink-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("tests.overallScoreLabel")}
            </div>
            <div className="text-3xl font-black text-sky-600 dark:text-sky-400 tabular-nums">
              {result.overallScore}%
            </div>
          </div>
        </div>

        {/* 5 Course Bars */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {courseRows.map((row) => (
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
                  {row.score}%
                </span>
              </div>
              <Progress value={row.score} className="h-2 bg-muted" />
            </div>
          ))}
        </div>

        {/* Holistic Feedback Panel */}
        <ExaminerReportPanel report={result.examinerReport} />

        {/* Applied Writing Feedback */}
        {result.writingEvaluations.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <PenTool className="size-4 text-sky-500" />
              <span>{t("tests.weekly.writingFeedbackTitle")}</span>
            </h3>
            <div className="space-y-3">
              {result.writingEvaluations.map((ev) => (
                <div
                  key={ev.taskId}
                  className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-foreground">
                      {isRTL
                        ? ev.promptAr || ev.promptEn || ev.taskId
                        : ev.promptEn || ev.taskId}
                    </span>
                    <Badge
                      variant="outline"
                      className={
                        ev.passed
                          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 shrink-0"
                          : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300 shrink-0"
                      }
                    >
                      {ev.score}%
                    </Badge>
                  </div>

                  {ev.userAnswer ? (
                    <p
                      dir="ltr"
                      className="text-xs italic text-foreground/90 bg-background/80 rounded-lg px-3 py-2 border border-border/40 text-left"
                    >
                      &ldquo;{ev.userAnswer}&rdquo;
                    </p>
                  ) : null}

                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {isRTL ? ev.feedbackAr : ev.feedbackEn}
                  </p>

                  <p
                    dir="ltr"
                    className="text-[11px] text-emerald-700 dark:text-emerald-300 text-left"
                  >
                    <span className="font-semibold">
                      {isRTL ? "مثال نموذجي: " : "Model example: "}
                    </span>
                    {ev.modelExample}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Question-by-Question Review */}
        {result.questionReviews.length > 0 && (
          <div className="space-y-3">
            <h3 className="text-sm font-bold text-foreground">
              {t("tests.weekly.reviewBreakdownTitle")}
            </h3>
            <div className="space-y-2.5">
              {result.questionReviews.map((item, idx) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-border/60 bg-muted/15 p-3.5 space-y-1.5 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="font-semibold text-foreground leading-relaxed">
                      {idx + 1}.{" "}
                      {isRTL ? item.promptAr || item.promptEn : item.promptEn}
                    </span>
                    {item.isCorrect ? (
                      <CheckCircle2 className="size-4 text-emerald-500 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="size-4 text-rose-500 shrink-0 mt-0.5" />
                    )}
                  </div>
                  <p className="text-muted-foreground leading-relaxed">
                    {isRTL ? item.explanationAr : item.explanationEn}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Missed Chunks Bulk Recovery */}
        <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <CheckCircle2 className="size-4 text-amber-500" />
              <span>
                {result.missedChunks.length > 0
                  ? t("tests.weekly.missedChunksTitle", {
                      count: result.missedChunks.length,
                    })
                  : t("tests.track.allCorrectNote")}
              </span>
            </h3>
            {pendingChunks.length > 0 && (
              <Button
                type="button"
                size="sm"
                onClick={() => void handleSaveAllMissed()}
                disabled={savingAll}
                className="h-9 text-xs font-bold bg-blue-600 text-white hover:bg-blue-500 gap-1.5 cursor-pointer"
              >
                {savingAll ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <PlusCircle className="size-3.5" />
                )}
                <span>{t("tests.weekly.addAllMissedChunks")}</span>
              </Button>
            )}
          </div>

          {result.missedChunks.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {result.missedChunks.map((item) => {
                const lower = item.chunk.toLowerCase();
                const isSaved = Boolean(savedChunks[lower]);
                const isBusy = savingSingle === lower;

                return (
                  <div
                    key={item.chunk}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border/50 bg-background/80 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <div
                        dir="ltr"
                        className="text-xs font-bold text-foreground truncate text-left"
                      >
                        {item.chunk}
                      </div>
                      <div
                        dir="ltr"
                        className="text-[11px] text-muted-foreground truncate text-left"
                      >
                        {item.meaning}
                      </div>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant={isSaved ? "ghost" : "outline"}
                      disabled={isSaved || isBusy || savingAll}
                      onClick={() => void handleSaveSingleChunk(item)}
                      className="h-8 px-2.5 text-[11px] font-semibold shrink-0 cursor-pointer"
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

        <div className="flex justify-end pt-2 border-t border-border/50">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            className="h-10 px-4 text-xs font-bold cursor-pointer rounded-xl"
          >
            {t("tests.track.backToHub")}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
