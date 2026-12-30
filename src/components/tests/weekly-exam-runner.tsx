"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Headphones,
  Loader2,
  PenTool,
  Sparkles,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { trackEvent } from "@/lib/analytics";
import { stopSpeaking } from "@/lib/tts";
import { PlacementListeningPlayer } from "./placement-listening-player";
import { ExamSpeechButton, EXAM_PLAY_LIMIT } from "./exam-speech-button";
import { cn } from "@/lib/utils";
import type { ClientWeeklyExamPaper } from "@/lib/weekly-exam-types";

interface WeeklyExamRunnerProps {
  sessionId: string;
  cefrLevel: string;
  paper: ClientWeeklyExamPaper;
  onCancel: () => void;
  onSubmitted: (payload: { attemptId: string; overallScore: number }) => void;
}

export function WeeklyExamRunner({
  sessionId,
  cefrLevel,
  paper,
  onCancel,
  onSubmitted,
}: WeeklyExamRunnerProps) {
  const { t, isRTL } = useTranslation();

  const totalSteps =
    paper.objectiveQuestions.length + paper.writingTasks.length;

  const [stepIndex, setStepIndex] = useState(0);
  const [objectiveAnswers, setObjectiveAnswers] = useState<
    Record<string, number>
  >({});
  const [writingResponses, setWritingResponses] = useState<
    Record<string, string>
  >({});
  const [playCounts, setPlayCounts] = useState<Record<string, number>>({});
  const [submitting, setSubmitting] = useState(false);

  const isObjectiveStep = stepIndex < paper.objectiveQuestions.length;
  const activeQuestion = isObjectiveStep
    ? paper.objectiveQuestions[stepIndex]
    : null;
  const activeWritingTask = !isObjectiveStep
    ? paper.writingTasks[stepIndex - paper.objectiveQuestions.length]
    : null;

  const progressPercent =
    totalSteps > 0 ? Math.round(((stepIndex + 1) / totalSteps) * 100) : 100;

  const isLastStep = stepIndex >= totalSteps - 1;

  const countWords = (text: string) =>
    text
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

  const canProceed = isObjectiveStep && activeQuestion
    ? typeof objectiveAnswers[activeQuestion.id] === "number"
    : activeWritingTask
      ? countWords(writingResponses[activeWritingTask.id] ?? "") >= 1
      : true;

  const listeningQuestions = paper.objectiveQuestions.filter(q => q.type === "listening_tts_mcq");
  const listeningIndex = activeQuestion ? listeningQuestions.indexOf(activeQuestion) : -1;
  const countPlay = (key: string) =>
    setPlayCounts(prev => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));

  const resolveWeeklyErrorToast = (code: unknown): string => {
    switch (code) {
      case "ALREADY_SUBMITTED":
        return isRTL
          ? "تم إرسال هذا الاختبار الأسبوعي مسبقاً."
          : "This Weekly Exam has already been submitted.";
      case "SESSION_EXPIRED":
        return isRTL
          ? "انتهت مهلة جلسة الاختبار الأسبوعي."
          : "This Weekly Exam session has expired.";
      case "COOLDOWN_ACTIVE":
        return t("tests.weekly.cooldownTitle");
      case "GENERATION_IN_PROGRESS":
        return t("tests.weekly.generatingLabel");
      default:
        return t("common.actionFailed");
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    stopSpeaking();

    try {
      const res = await fetch("/api/tests/weekly-ai/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId,
          objectiveAnswers,
          writingResponses,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.attemptId) {
        toast.error(resolveWeeklyErrorToast(data.error));
        setSubmitting(false);
        return;
      }

      trackEvent("weekly_ai_exam_completed", {
        cefrLevel,
        overallScore: data.overallScore ?? 0,
      });
      onSubmitted({
        attemptId: data.attemptId,
        overallScore: data.overallScore ?? 0,
      });
    } catch {
      toast.error(t("common.actionFailed"));
      setSubmitting(false);
    }
  };

  if (submitting) {
    return (
      <Card className="border-sky-500/30 bg-card rounded-2xl shadow-lg font-outfit">
        <CardContent className="p-10 sm:p-14 flex flex-col items-center text-center space-y-4">
          <div className="size-14 rounded-2xl bg-sky-500/15 text-sky-500 flex items-center justify-center">
            <Loader2 className="size-7 animate-spin" />
          </div>
          <h2 className="text-xl font-extrabold text-foreground">
            {t("tests.weekly.gradingTitle")}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-md">
            {t("tests.weekly.gradingDesc")}
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5 font-outfit">
      {/* Top Overlay Header */}
      <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2">
            <Badge className="bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30 text-[11px] font-bold gap-1">
              <Sparkles className="size-3" />
              <span>{t("hub.weeklyAiExam")}</span>
            </Badge>
            <Badge variant="outline" className="text-[11px] font-bold">
              {cefrLevel}
            </Badge>
          </div>
          <p className="text-xs font-semibold text-muted-foreground tabular-nums">
            {t("exam.questionOf", {
              current: Math.min(stepIndex + 1, totalSteps),
              total: totalSteps,
            })}
          </p>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            stopSpeaking();
            onCancel();
          }}
          className="h-9 px-3 rounded-xl text-xs font-bold gap-1.5 cursor-pointer"
        >
          <X className="size-4" />
          <span>{t("exam.close")}</span>
        </Button>
      </div>

      <Progress value={progressPercent} className="h-1.5 bg-muted" />

      {/* Question Card */}
      {isObjectiveStep && activeQuestion ? (
        <Card className="border-border/70 bg-card rounded-2xl shadow-sm">
          <CardContent className="p-5 sm:p-7 space-y-5">
            {activeQuestion.type === "reading_comp_mcq" &&
              activeQuestion.passage && (
                <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    <BookOpen className="size-3.5" />
                    <span>{t("tests.weekly.passageHeading")}</span>
                  </div>
                  <p
                    dir="ltr"
                    className="text-sm text-foreground leading-relaxed text-left"
                  >
                    {activeQuestion.passage}
                  </p>
                </div>
              )}

            {activeQuestion.type === "listening_tts_mcq" && (
              activeQuestion.recording ? (
                <PlacementListeningPlayer
                  key={activeQuestion.id}
                  clip={activeQuestion.recording}
                  clipIndex={listeningIndex}
                  totalClips={listeningQuestions.length}
                  playsUsed={playCounts[activeQuestion.id] ?? 0}
                  maxPlays={EXAM_PLAY_LIMIT}
                  isActiveClip
                  onActivateClip={stopSpeaking}
                  onConsumePlay={() => countPlay(activeQuestion.id)}
                />
              ) : activeQuestion.audioText && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-500/25 bg-sky-500/5 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-300">
                    <Headphones className="size-4" />
                    {t("tests.weekly.audioInstruction")}
                  </div>
                  <ExamSpeechButton
                    key={activeQuestion.id}
                    text={activeQuestion.audioText}
                    label={t("tests.playAudio")}
                    seed={sessionId}
                    index={listeningIndex}
                    plays={playCounts[activeQuestion.id] ?? 0}
                    onStart={() => countPlay(activeQuestion.id)}
                  />
                </div>
              )
            )}

            <div className="space-y-1.5">
              <h2 className="text-base sm:text-lg font-extrabold text-foreground leading-snug">
                {isRTL ? activeQuestion.promptAr : activeQuestion.promptEn}
              </h2>
              {isRTL && (
                <p
                  dir="ltr"
                  className="text-xs text-muted-foreground text-left"
                >
                  {activeQuestion.promptEn}
                </p>
              )}
            </div>

            <div className="space-y-2.5">
              {activeQuestion.options.map((opt, idx) => {
                const selected = objectiveAnswers[activeQuestion.id] === idx;
                return (
                  <button
                    key={`${activeQuestion.id}-${idx}`}
                    type="button"
                    dir="ltr"
                    onClick={() =>
                      setObjectiveAnswers((prev) => ({
                        ...prev,
                        [activeQuestion.id]: idx,
                      }))
                    }
                    className={cn(
                      "w-full min-h-12 px-4 py-3 rounded-xl border text-left text-sm font-semibold transition-all cursor-pointer flex items-center gap-3",
                      selected
                        ? "border-blue-600 bg-blue-500/15 text-foreground ring-1 ring-blue-500/40"
                        : "border-border/70 bg-background hover:border-blue-500/40 hover:bg-muted/40 text-foreground"
                    )}
                  >
                    <span
                      className={cn(
                        "size-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0",
                        selected
                          ? "bg-blue-600 text-white"
                          : "bg-muted text-muted-foreground"
                      )}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="flex-1">{opt}</span>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      ) : activeWritingTask ? (
        <Card className="border-sky-500/30 bg-card rounded-2xl shadow-sm">
          <CardContent className="p-5 sm:p-7 space-y-5">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-600 dark:text-sky-400">
              <PenTool className="size-4" />
              <span>{t("tests.weekly.appliedWritingHeading")}</span>
            </div>

            <div dir="ltr" lang="en" className="space-y-1.5 text-left">
              <h2 className="text-base sm:text-lg font-extrabold text-foreground leading-snug text-left">
                {activeWritingTask.promptEn}
              </h2>
            </div>

            <div dir="ltr" lang="en" className="flex flex-wrap items-center gap-2">
              {activeWritingTask.targetChunks.map((chunk) => (
                <Badge
                  key={chunk}
                  dir="ltr"
                  className="bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/30 text-xs font-bold px-3 py-1"
                >
                  {chunk}
                </Badge>
              ))}
            </div>

            <div className="space-y-2">
              <Textarea
                dir="ltr"
                lang="en"
                rows={4}
                value={writingResponses[activeWritingTask.id] ?? ""}
                onChange={(e) =>
                  setWritingResponses((prev) => ({
                    ...prev,
                    [activeWritingTask.id]: e.target.value,
                  }))
                }
                placeholder="Write a complete, natural English sentence using the highlighted chunk..."
                className="text-sm rounded-xl text-left"
              />
              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{t("tests.weekly.writingMinHint")}</span>
                <span className="tabular-nums font-semibold">
                  {countWords(writingResponses[activeWritingTask.id] ?? "")}{" "}
                  {isRTL ? "كلمة" : "words"}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* Thumb-Zone Sticky Footer Navigation */}
      <div className="sticky bottom-3 z-20 rounded-2xl border border-border/70 bg-background/95 backdrop-blur-md p-3 shadow-lg flex items-center justify-between gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={stepIndex === 0}
          onClick={() => {
            stopSpeaking();
            setStepIndex((i) => Math.max(0, i - 1));
          }}
          className="h-11 px-4 rounded-xl text-xs font-bold gap-1.5 cursor-pointer"
        >
          {isRTL ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
          <span>{t("vocabulary.prevWord")}</span>
        </Button>

        {isLastStep ? (
          <Button
            type="button"
            disabled={!canProceed}
            onClick={() => void handleSubmit()}
            className="h-11 px-6 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold gap-1.5 cursor-pointer"
          >
            <Sparkles className="size-4" />
            <span>{t("exam.submit")}</span>
          </Button>
        ) : (
          <Button
            type="button"
            disabled={!canProceed}
            onClick={() => {
              stopSpeaking();
              setStepIndex((i) => Math.min(totalSteps - 1, i + 1));
            }}
            className="h-11 px-6 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold gap-1.5 cursor-pointer"
          >
            <span>{t("exam.next")}</span>
            {isRTL ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
          </Button>
        )}
      </div>
    </div>
  );
}
