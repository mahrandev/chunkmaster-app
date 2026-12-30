"use client";

import React, { useId, useMemo, useState } from "react";
import Link from "next/link";
import { PlanInvite } from "@/components/study-plan/plan-invite";
import {
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Compass,
  Headphones,
  Info,
  MinusCircle,
  PenTool,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  CEFR_STYLES,
  getLevelStageLabel,
} from "@/components/shared/cefr-badge";
import { useTranslation } from "@/hooks/use-translation";
import { normalizeLegacyLevel } from "@/lib/legacy-level";
import { cn } from "@/lib/utils";
import type {
  ComprehensiveExaminerReport,
  PlacementQuestionReview,
} from "@/lib/placement-scoring";
import { ExaminerReportPanel } from "./examiner-report-panel";

export interface PlacementResultData {
  cefrLevel: string;
  overallScore: number;
  sectionScores: {
    grammarVocab: number;
    reading: number;
    listening: number;
    writing: number;
  };
  cappedReason?: string | null;
  recommendedTrack?: {
    code: string;
    labelEn: string;
    labelAr: string;
  } | null;
  writingPendingAi?: boolean;
  writingFeedback?: {
    strengthEn?: string;
    strengthAr?: string;
    improveEn?: string;
    improveAr?: string;
    usedFallback?: boolean;
  } | null;
  examinerReport?: ComprehensiveExaminerReport | null;
  questionReviews?: PlacementQuestionReview[];
  xpAwarded?: number;
  createdAt?: string | null;
}

type AnswerKeyFilter = "all" | "wrong" | "correct";
type AnswerKeySection = PlacementQuestionReview["section"];

const OPTION_LETTERS = ["A", "B", "C", "D"] as const;

interface PlacementAnswerKeyProps {
  reviews?: PlacementQuestionReview[] | null;
}

export function PlacementAnswerKey({ reviews }: PlacementAnswerKeyProps) {
  const { t } = useTranslation();
  const baseId = useId();
  const [filter, setFilter] = useState<AnswerKeyFilter>("all");
  const [openSections, setOpenSections] = useState<Record<AnswerKeySection, boolean>>({
    grammar: true,
    reading: true,
    listening: true,
  });

  const stats = useMemo(() => {
    const list = reviews ?? [];
    const correctCount = list.filter((r) => r.isCorrect).length;
    const wrongCount = list.length - correctCount;
    const indexMap = new Map<string, number>();
    list.forEach((item, idx) => {
      indexMap.set(item.id, idx + 1);
    });
    return {
      total: list.length,
      correctCount,
      wrongCount,
      indexMap,
    };
  }, [reviews]);

  if (!reviews || reviews.length === 0) {
    return null;
  }

  const sectionDefinitions: Array<{
    key: AnswerKeySection;
    label: string;
    icon: React.ReactNode;
  }> = [
    {
      key: "grammar",
      label: t("tests.sectionGrammar"),
      icon: <BookOpen className="size-4 text-blue-500 shrink-0" />,
    },
    {
      key: "reading",
      label: t("tests.sectionReading"),
      icon: <Award className="size-4 text-emerald-500 shrink-0" />,
    },
    {
      key: "listening",
      label: t("tests.sectionListening"),
      icon: <Headphones className="size-4 text-sky-500 shrink-0" />,
    },
  ];

  const filterButtons: Array<{
    id: AnswerKeyFilter;
    label: string;
  }> = [
    {
      id: "all",
      label: t("tests.answerKey.filterAll", { count: stats.total }),
    },
    {
      id: "wrong",
      label: t("tests.answerKey.filterWrong", { count: stats.wrongCount }),
    },
    {
      id: "correct",
      label: t("tests.answerKey.filterCorrect", { count: stats.correctCount }),
    },
  ];

  const matchesFilter = (item: PlacementQuestionReview) => {
    if (filter === "wrong") return !item.isCorrect;
    if (filter === "correct") return item.isCorrect;
    return true;
  };

  const visibleCount = reviews.filter(matchesFilter).length;

  const toggleSection = (section: AnswerKeySection) => {
    setOpenSections((prev) => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  return (
    <section
      aria-label={t("tests.answerKey.title")}
      className="rounded-2xl border border-border/70 bg-muted/15 p-4 sm:p-5 space-y-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-foreground">
            <ClipboardCheck className="size-4 text-blue-500 shrink-0" />
            <span>{t("tests.answerKey.title")}</span>
          </div>
          <p className="text-xs text-muted-foreground leading-relaxed">
            {t("tests.answerKey.subtitle")}
          </p>
        </div>

        <Badge
          variant="outline"
          className="self-start sm:self-auto rounded-full border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300 px-3 py-1 text-xs font-bold tabular-nums shrink-0"
        >
          {t("tests.answerKey.scoreSummary", {
            correct: stats.correctCount,
            total: stats.total,
          })}
        </Badge>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {filterButtons.map((btn) => {
          const isActive = filter === btn.id;
          return (
            <Button
              key={btn.id}
              type="button"
              size="sm"
              variant={isActive ? "default" : "outline"}
              aria-pressed={isActive}
              onClick={() => setFilter(btn.id)}
              className={cn(
                "h-8 rounded-full px-3 text-xs font-semibold cursor-pointer",
                isActive && "bg-blue-600 text-white hover:bg-blue-500"
              )}
            >
              {btn.label}
            </Button>
          );
        })}
      </div>

      {/* Section Accordions */}
      {visibleCount === 0 ? (
        <div className="rounded-xl border border-border/60 bg-background/80 p-4 text-center text-xs font-medium text-muted-foreground">
          {filter === "wrong"
            ? t("tests.answerKey.noWrongMatches")
            : t("tests.answerKey.noCorrectMatches")}
        </div>
      ) : (
        <div className="space-y-3">
          {sectionDefinitions.map((section) => {
            const sectionAll = reviews.filter((item) => item.section === section.key);
            if (sectionAll.length === 0) return null;

            const sectionFiltered = sectionAll.filter(matchesFilter);
            if (sectionFiltered.length === 0) return null;

            const sectionCorrect = sectionAll.filter((item) => item.isCorrect).length;
            const isOpen = openSections[section.key];
            const panelId = `${baseId}-section-${section.key}`;

            return (
              <div
                key={section.key}
                className="rounded-xl border border-border/60 bg-background/70 overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => toggleSection(section.key)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-start hover:bg-muted/30 transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-xs sm:text-sm font-bold text-foreground">
                    {section.icon}
                    <span>{section.label}</span>
                  </span>

                  <span className="flex items-center gap-2 shrink-0">
                    <Badge
                      variant="outline"
                      className="text-[11px] font-bold tabular-nums"
                    >
                      {sectionCorrect} / {sectionAll.length}
                    </Badge>
                    {isOpen ? (
                      <ChevronUp className="size-4 text-muted-foreground" />
                    ) : (
                      <ChevronDown className="size-4 text-muted-foreground" />
                    )}
                  </span>
                </button>

                {isOpen && (
                  <div
                    id={panelId}
                    className="border-t border-border/50 p-3 sm:p-4 space-y-3"
                  >
                    {sectionFiltered.map((item) => {
                      const questionNumber = stats.indexMap.get(item.id) ?? 0;
                      const isUnanswered = item.selectedIndex === null;

                      return (
                        <div
                          key={item.id}
                          className={cn(
                            "rounded-xl border p-3.5 sm:p-4 space-y-3 bg-card",
                            item.isCorrect
                              ? "border-emerald-500/30"
                              : isUnanswered
                              ? "border-border/70"
                              : "border-rose-500/30"
                          )}
                        >
                          {/* Top Metadata */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant="outline"
                                className="text-[11px] font-bold tabular-nums"
                              >
                                #{questionNumber}
                              </Badge>
                              <Badge
                                variant="outline"
                                dir="ltr"
                                className={cn(
                                  "text-[11px] font-bold",
                                  CEFR_STYLES[item.cefr] || CEFR_STYLES.B1
                                )}
                              >
                                {item.cefr}
                              </Badge>
                              {item.passageTitle && (
                                <span
                                  dir="ltr"
                                  lang="en"
                                  className="text-[11px] font-medium text-muted-foreground bg-muted/60 rounded-md px-2 py-0.5 text-left"
                                >
                                  {item.passageTitle}
                                </span>
                              )}
                            </div>

                            {item.isCorrect ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-bold">
                                <CheckCircle2 className="size-3.5" />
                                <span>{t("tests.answerKey.statusCorrect")}</span>
                              </span>
                            ) : isUnanswered ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-muted text-muted-foreground border border-border px-2.5 py-0.5 text-[11px] font-semibold">
                                <MinusCircle className="size-3.5" />
                                <span>{t("tests.answerKey.statusUnanswered")}</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 px-2.5 py-0.5 text-[11px] font-bold">
                                <XCircle className="size-3.5" />
                                <span>{t("tests.answerKey.statusWrong")}</span>
                              </span>
                            )}
                          </div>

                          {/* English Question & Options */}
                          <div dir="ltr" lang="en" className="text-left space-y-2.5">
                            <p className="text-xs sm:text-sm font-semibold text-foreground leading-relaxed">
                              {item.promptEn}
                            </p>

                            <div className="grid grid-cols-1 gap-1.5">
                              {item.options.map((opt, idx) => {
                                const isCorrectOpt = idx === item.correctIndex;
                                const isSelectedOpt = item.selectedIndex === idx;
                                const isWrongSelectedOpt = isSelectedOpt && !isCorrectOpt;

                                return (
                                  <div
                                    key={`${item.id}-opt-${idx}`}
                                    className={cn(
                                      "rounded-lg border px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2",
                                      isCorrectOpt
                                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100 font-semibold"
                                        : isWrongSelectedOpt
                                        ? "border-rose-500/40 bg-rose-500/10 text-rose-900 dark:text-rose-100 font-semibold"
                                        : "border-border/50 bg-background/60 text-foreground/85"
                                    )}
                                  >
                                    <span className="flex items-start gap-2 min-w-0">
                                      <span className="font-bold text-muted-foreground shrink-0">
                                        {OPTION_LETTERS[idx] ?? idx + 1}.
                                      </span>
                                      <span className="break-words">{opt}</span>
                                    </span>

                                    {isCorrectOpt && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                                        <CheckCircle2 className="size-3.5" />
                                        <span>
                                          {isSelectedOpt
                                            ? t("tests.answerKey.yourCorrectAnswer")
                                            : t("tests.answerKey.correctAnswer")}
                                        </span>
                                      </span>
                                    )}

                                    {isWrongSelectedOpt && (
                                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 shrink-0">
                                        <XCircle className="size-3.5" />
                                        <span>{t("tests.answerKey.yourAnswer")}</span>
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

interface PlacementResultReportProps {
  attemptId?: string;
  result: PlacementResultData;
  onClose?: () => void;
  onUnlockWithGoogle?: () => void;
}

function localizeCappedReason(
  reason: string | null | undefined,
  isRTL: boolean
): string | null {
  if (!reason) return null;
  if (!isRTL) return reason;

  if (reason.includes("B2")) {
    return "لتأكيد مستوى B2، يجب تحقيق 50% على الأقل في الكتابة و45% في الاستماع.";
  }
  if (reason.includes("A2") || reason.includes("30%")) {
    return "تم تحديد مستواك عند A2 لأن درجة الكتابة الفعالة كانت أقل من 30%، وذلك للتركيز على تقوية تكوين الجمل أولاً.";
  }
  return reason;
}

export function PlacementResultReport({
  result,
  onClose,
  attemptId,
  onUnlockWithGoogle,
}: PlacementResultReportProps) {
  const { t, isRTL } = useTranslation();

  const normalizedLevel =
    normalizeLegacyLevel(result.cefrLevel || "B1").toUpperCase() || "B1";
  const stageLabel = getLevelStageLabel(normalizedLevel, isRTL);
  const levelStyle = CEFR_STYLES[normalizedLevel] || CEFR_STYLES.B1;
  const localizedCap = localizeCappedReason(result.cappedReason, isRTL);

  const skillRows = [
    {
      key: "grammarVocab",
      label: t("tests.sectionGrammar"),
      score: result.sectionScores.grammarVocab,
      icon: <BookOpen className="size-4 text-blue-500" />,
    },
    {
      key: "reading",
      label: t("tests.sectionReading"),
      score: result.sectionScores.reading,
      icon: <Award className="size-4 text-emerald-500" />,
    },
    {
      key: "listening",
      label: t("tests.sectionListening"),
      score: result.sectionScores.listening,
      icon: <Headphones className="size-4 text-sky-500" />,
    },
    {
      key: "writing",
      label: t("tests.sectionWriting"),
      score: result.sectionScores.writing,
      icon: <PenTool className="size-4 text-sky-500" />,
    },
  ];

  const strengthText = isRTL
    ? result.writingFeedback?.strengthAr || result.writingFeedback?.strengthEn
    : result.writingFeedback?.strengthEn || result.writingFeedback?.strengthAr;

  const improveText = isRTL
    ? result.writingFeedback?.improveAr || result.writingFeedback?.improveEn
    : result.writingFeedback?.improveEn || result.writingFeedback?.improveAr;

  return (
    <Card className="border-blue-500/30 bg-card shadow-lg rounded-2xl overflow-hidden font-outfit">
      <CardContent className="p-5 sm:p-7 space-y-6">
        {/* Prominent Level Showcase Hero */}
        <div className="rounded-2xl border border-blue-500/25 bg-gradient-to-br from-blue-500/10 via-background to-emerald-500/10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div
              className={cn(
                "size-20 sm:size-24 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 shadow-md",
                levelStyle
              )}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                {isRTL ? "مستواك" : "Level"}
              </span>
              <span
                dir="ltr"
                className="text-3xl sm:text-4xl font-black tracking-tight leading-none mt-0.5"
              >
                {normalizedLevel}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">
                {t("tests.resultTitle")}
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-foreground">
                {isRTL
                  ? `مستواك الحالي: ${normalizedLevel}`
                  : `Your Current Level: ${normalizedLevel}`}
              </h3>
              {stageLabel && (
                <p className="text-xs sm:text-sm font-semibold text-muted-foreground">
                  {stageLabel}
                </p>
              )}
            </div>
          </div>

          <div className="rounded-xl bg-background/80 border border-border/60 px-5 py-3.5 text-center shrink-0">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {t("tests.overallScoreLabel")}
            </div>
            <div className="text-2xl sm:text-3xl font-black text-blue-600 dark:text-blue-400 tabular-nums">
              {result.overallScore}%
            </div>
          </div>
        </div>

        {/* 4 Skill Breakdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {skillRows.map((row) => {
            const isWritingPending = row.key === "writing" && Boolean(result.writingPendingAi);
            return (
              <div
                key={row.key}
                className={cn(
                  "rounded-xl border p-3.5 space-y-2",
                  isWritingPending
                    ? "border-blue-500/35 bg-blue-500/5"
                    : "border-border/60 bg-muted/25"
                )}
              >
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-foreground">
                    {row.icon}
                    <span>{row.label}</span>
                  </span>
                  {isWritingPending ? (
                    <Badge
                      variant="outline"
                      className="text-[10px] font-bold border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                    >
                      {isRTL ? "بانتظار تصحيح AI" : "Pending AI Grading"}
                    </Badge>
                  ) : (
                    <span className="font-bold tabular-nums text-foreground">
                      {row.score}%
                    </span>
                  )}
                </div>
                <Progress value={isWritingPending ? 0 : row.score} className="h-2 bg-muted" />
              </div>
            );
          })}
        </div>

        {/* Option B Guest CTA: Sign in with Google to run real AI grading & unlock certificate */}
        {result.writingPendingAi && (
          <div className="rounded-2xl border border-blue-500/35 bg-gradient-to-br from-blue-500/10 via-background to-sky-500/10 p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="size-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Sparkles className="size-5" />
              </div>
              <div className="space-y-1.5">
                <h4 className="text-sm sm:text-base font-black text-foreground">
                  {isRTL
                    ? "سجّل دخول مجاناً بحساب Google لفتح تصحيح الكتابة بالذكاء الاصطناعي"
                    : "Sign in free with Google to unlock AI Writing Grading"}
                </h4>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  {isRTL
                    ? "تم تصحيح القواعد والقراءة والاستماع فوراً أعلاه. سجّل الدخول الآن ليقوم المصحّح الذكي بتقييم إجابتَي الكتابة، وإصدار مستواك النهائي وتقرير الممتحن ثنائي اللغة والشهادة الرسمية + 50 XP."
                    : "Your Grammar, Reading, and Listening scores are ready above. Sign in free with Google to grade both writing tasks with AI and unlock your final CEFR level, bilingual examiner report, official certificate, and +50 XP."}
                </p>
              </div>
            </div>
            <div>
              {onUnlockWithGoogle ? (
                <Button
                  type="button"
                  onClick={onUnlockWithGoogle}
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl h-10 px-5 text-xs sm:text-sm cursor-pointer"
                >
                  {isRTL
                    ? "سجّل بحساب Google واعرض تصحيح الـ AI والشهادة"
                    : "Continue with Google for AI Report & Certificate"}
                </Button>
              ) : (
                <Button
                  asChild
                  className="bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl h-10 px-5 text-xs sm:text-sm"
                >
                  <Link href="/login">
                    {isRTL
                      ? "سجّل بحساب Google واعرض تصحيح الـ AI والشهادة"
                      : "Continue with Google for AI Report & Certificate"}
                  </Link>
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Honest fallback evaluation banner when AI grading timed out or emergency mode ran */}
        {!result.writingPendingAi && result.writingFeedback?.usedFallback && (
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 p-3.5 flex items-start gap-2.5 text-xs text-sky-900 dark:text-sky-200 leading-relaxed">
            <Info className="size-4 shrink-0 mt-0.5" />
            <span>
              {isRTL
                ? "تم تصحيح أسئلة القواعد والقراءة والاستماع بشكل فوري ودقيق، بينما استُخدم التقييم الاحتياطي التلقائي للكتابة بسبب ضغط الخدمة أو تعذّر الاتصال بالمصحّح الذكي. مستواك ونتيجتك محفوظان بالكامل."
                : "Grammar, Reading, and Listening were graded exactly. Writing used our instant automatic rubric because the AI examiner was temporarily busy. Your score and level are saved normally."}
            </span>
          </div>
        )}

        {/* Anti-guessing cap note if triggered */}
        {localizedCap && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 flex items-start gap-2.5 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
            <Info className="size-4 shrink-0 mt-0.5" />
            <span>{localizedCap}</span>
          </div>
        )}

        {/* Comprehensive All-in-One Examiner Report */}
        {!result.writingPendingAi && (
          <ExaminerReportPanel report={result.examinerReport} />
        )}

        {/* AI Writing Examiner Notes (fallback/compact summary if report wasn't present) */}
        {!result.writingPendingAi && !result.examinerReport && (strengthText || improveText) && (
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-foreground">
              <PenTool className="size-4 text-sky-500" />
              <span>{t("tests.aiFeedbackTitle")}</span>
            </div>
            {strengthText && (
              <p className="text-xs text-foreground/90 leading-relaxed">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {isRTL ? "نقطة القوة: " : "Strength: "}
                </span>
                {strengthText}
              </p>
            )}
            {improveText && (
              <p className="text-xs text-muted-foreground leading-relaxed">
                <span className="font-semibold text-blue-600 dark:text-blue-400">
                  {isRTL ? "للمستوى التالي: " : "Next Step: "}
                </span>
                {improveText}
              </p>
            )}
          </div>
        )}

        <PlanInvite guest={!attemptId} attemptId={attemptId} />
        {/* Objective Questions Answer Key */}
        <PlacementAnswerKey reviews={result.questionReviews} />

        {/* Recommended Track + Separate XP Pill + Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-border/50">
          <div className="flex flex-wrap items-center gap-3">
            {result.recommendedTrack && (
              <div className="space-y-0.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("tests.recommendedTrackLabel")}
                </div>
                <div className="text-sm font-bold text-foreground flex items-center gap-1.5">
                  <Compass className="size-4 text-blue-500 shrink-0" />
                  <span>
                    {isRTL
                      ? result.recommendedTrack.labelAr
                      : result.recommendedTrack.labelEn}
                  </span>
                </div>
              </div>
            )}

            {typeof result.xpAwarded === "number" && result.xpAwarded > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/25 px-2.5 py-1 text-[11px] font-semibold">
                <Sparkles className="size-3" />
                {t("tests.xpEarned", { xp: result.xpAwarded })}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onClose && (
              <Button variant="outline" size="sm" onClick={onClose} className="h-9 text-xs cursor-pointer">
                {t("common.back")}
              </Button>
            )}
            <Button
              asChild
              size="sm"
              className="h-9 text-xs font-bold bg-blue-600 text-white hover:bg-blue-500"
            >
              <Link href="/journey">
                {isRTL ? "افتح مسار الرحلة" : "Open Journey Track"}
              </Link>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
