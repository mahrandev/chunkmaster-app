"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, RotateCcw, X, XCircle } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

export interface CourseExamQuestion {
  id: string;
  questionEn: string;
  questionAr?: string;
  options: string[];
  correctIndex: number;
  explanationEn?: string;
  explanationAr?: string;
}

export interface CourseExamResult {
  score: number;
  correctCount: number;
  totalCount: number;
  passed: boolean;
  answers: Record<string, number>;
}

export interface FocusedCourseExamProps {
  title: string;
  questions: CourseExamQuestion[];
  passingScore?: number;
  onComplete: (result: CourseExamResult) => void | boolean | Promise<void | boolean>;
  onClose: () => void;
  onRetake?: () => void;
  renderPostResultActions?: (result: CourseExamResult) => React.ReactNode;
}

export function FocusedCourseExam({
  title,
  questions,
  passingScore = 80,
  onComplete,
  onClose,
  onRetake,
  renderPostResultActions,
}: FocusedCourseExamProps) {
  const { t, isRTL } = useTranslation();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<CourseExamResult | null>(null);
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const totalCount = questions.length;
  const activeQuestion = questions[currentIndex] ?? null;
  const selectedOption = activeQuestion
    ? answers[activeQuestion.id]
    : undefined;
  const isLastQuestion = currentIndex >= totalCount - 1;
  const progressPercent =
    result !== null
      ? 100
      : totalCount > 0
        ? Math.round(((currentIndex + 1) / totalCount) * 100)
        : 0;

  const handleSelectOption = (optionIndex: number) => {
    if (!activeQuestion) return;
    setAnswers((prev) => ({
      ...prev,
      [activeQuestion.id]: optionIndex,
    }));
  };

  const handleAdvance = () => {
    if (!activeQuestion || selectedOption === undefined) return;

    if (!isLastQuestion) {
      setCurrentIndex((prev) => prev + 1);
      return;
    }

    let correctCount = 0;
    for (const q of questions) {
      if (answers[q.id] === q.correctIndex) {
        correctCount += 1;
      }
    }

    const score =
      totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
    const computed: CourseExamResult = {
      score,
      correctCount,
      totalCount,
      passed: score >= passingScore,
      answers,
    };

    setSaveError(false);
    setResult(computed);
    Promise.resolve(onComplete(computed))
      .then((outcome) => {
        if (outcome === false) {
          setSaveError(true);
        }
      })
      .catch(() => {
        setSaveError(true);
      });
  };

  const handleRetake = () => {
    onRetake?.();
    setSaveError(false);
    setCurrentIndex(0);
    setAnswers({});
    setResult(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 bg-background overflow-y-auto px-4 py-6 sm:px-6 font-outfit"
    >
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Top Focus Bar */}
        <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-4">
          <div className="min-w-0 space-y-1">
            <h2 className="text-base sm:text-lg font-extrabold text-foreground truncate">
              {title}
            </h2>
            {result === null && totalCount > 0 && (
              <p className="text-xs text-muted-foreground tabular-nums">
                {t("exam.questionOf", {
                  current: currentIndex + 1,
                  total: totalCount,
                })}
              </p>
            )}
          </div>

          {(activeQuestion !== null || result !== null) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="h-9 rounded-xl text-xs font-bold gap-1.5 shrink-0 cursor-pointer"
            >
              <X className="size-4" />
              <span>{t("exam.close")}</span>
            </Button>
          )}
        </div>

        <Progress value={progressPercent} className="h-2 bg-muted" />

        {/* Empty State */}
        {result === null && !activeQuestion && (
          <Card className="border border-border/60 bg-card rounded-2xl shadow-sm">
            <CardContent className="p-6 text-center space-y-4">
              <p className="text-sm font-medium text-muted-foreground">
                {t("exam.noQuestions")}
              </p>
              <Button
                type="button"
                onClick={onClose}
                className="h-10 rounded-xl bg-blue-600 text-white hover:bg-blue-500 text-xs font-bold px-5 cursor-pointer"
              >
                {t("exam.close")}
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Question View */}
        {result === null && activeQuestion && (
          <Card className="border border-border/60 bg-card rounded-2xl shadow-sm">
            <CardContent className="p-5 sm:p-6 space-y-5">
              <div className="space-y-2">
                {isRTL && activeQuestion.questionAr && (
                  <p className="text-xs font-semibold text-muted-foreground">
                    {activeQuestion.questionAr}
                  </p>
                )}
                <p
                  dir="ltr"
                  className="text-base sm:text-lg font-bold text-foreground leading-relaxed text-start"
                >
                  {activeQuestion.questionEn}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5" dir="ltr">
                {activeQuestion.options.map((optionText, idx) => {
                  const isSelected = selectedOption === idx;
                  return (
                    <button
                      key={`${activeQuestion.id}-opt-${idx}`}
                      type="button"
                      onClick={() => handleSelectOption(idx)}
                      className={cn(
                        "w-full text-start rounded-xl border px-4 py-3 text-sm font-semibold transition-colors cursor-pointer",
                        isSelected
                          ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                          : "bg-muted/30 text-foreground border-border/60 hover:bg-muted/70"
                      )}
                    >
                      {optionText}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-end pt-2">
                <Button
                  type="button"
                  disabled={selectedOption === undefined}
                  onClick={handleAdvance}
                  className="h-11 px-6 rounded-xl bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs cursor-pointer"
                >
                  {isLastQuestion ? t("exam.submit") : t("exam.next")}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Result Summary View */}
        {result !== null && (
          <Card className="border border-border/60 bg-card rounded-2xl shadow-sm">
            <CardContent className="p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/50 pb-5">
                <div className="flex items-center gap-3">
                  {result.passed ? (
                    <div className="size-12 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="size-6" />
                    </div>
                  ) : (
                    <div className="size-12 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 flex items-center justify-center shrink-0">
                      <XCircle className="size-6" />
                    </div>
                  )}
                  <div className="space-y-1">
                    <h3 className="text-lg font-extrabold text-foreground">
                      {result.passed
                        ? t("exam.passedTitle")
                        : t("exam.retryTitle")}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {result.correctCount} / {result.totalCount} ·{" "}
                      {t("exam.passingRule", { score: passingScore })}
                    </p>
                  </div>
                </div>

                <Badge
                  className={cn(
                    "text-base font-black px-4 py-1.5 rounded-xl border self-start sm:self-center tabular-nums",
                    result.passed
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                      : "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30"
                  )}
                >
                  {result.score}%
                </Badge>
              </div>

              {saveError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-700 dark:text-rose-300"
                >
                  {t("exam.saveError")}
                </div>
              )}

              {/* Quick Answer Review */}
              <div className="space-y-2.5">
                {questions.map((q, index) => {
                  const chosen = result.answers[q.id];
                  const isCorrect = chosen === q.correctIndex;
                  const explanation =
                    isRTL && q.explanationAr
                      ? q.explanationAr
                      : q.explanationEn || q.explanationAr;
                  return (
                    <div
                      key={q.id}
                      className={cn(
                        "rounded-xl border p-3.5 text-xs space-y-1",
                        isCorrect
                          ? "border-emerald-500/25 bg-emerald-500/5"
                          : "border-rose-500/25 bg-rose-500/5"
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-foreground">
                        <span className="min-w-0 break-words">
                          {index + 1}.{" "}
                          <bdi dir="ltr">{q.options[q.correctIndex]}</bdi>
                        </span>
                        <span
                          className={cn(
                            "shrink-0",
                            isCorrect
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-rose-600 dark:text-rose-400"
                          )}
                        >
                          {isCorrect ? (
                            "✓"
                          ) : (
                            <>
                              ✗ (<bdi dir="ltr">{q.options[chosen] ?? "-"}</bdi>)
                            </>
                          )}
                        </span>
                      </div>
                      {explanation && (
                        <p className="text-muted-foreground leading-relaxed">
                          {explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {renderPostResultActions && (
                <div className="pt-2 border-t border-border/50">
                  {renderPostResultActions(result)}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                {!result.passed && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleRetake}
                    className="h-10 rounded-xl text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="size-3.5" />
                    <span>{t("exam.retake")}</span>
                  </Button>
                )}
                <Button
                  type="button"
                  onClick={onClose}
                  className="h-10 rounded-xl bg-blue-600 text-white hover:bg-blue-500 text-xs font-bold px-5 cursor-pointer"
                >
                  {t("exam.close")}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
