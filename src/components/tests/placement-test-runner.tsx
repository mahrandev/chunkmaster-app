"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Headphones,
  Loader2,
  PenTool,
} from "lucide-react";
import { toast } from "sonner";
import type { ClientPlacementTestPaper } from "@/data/placement-types";
import { stopSpeaking } from "@/lib/tts";
import { useTranslation } from "@/hooks/use-translation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { CooldownStatus } from "@/lib/placement-scoring";
import { EXAM_PLAY_LIMIT } from "./exam-speech-button";
import { PlacementListeningPlayer } from "./placement-listening-player";
import type { PlacementResultData } from "./placement-result-report";

type RunnerStep = "grammar" | "reading" | "listening" | "writing" | "grading";

export type PlacementSubmissionPayload =
  | {
      isGuest?: false;
      attemptId: string;
      cooldown: CooldownStatus;
    }
  | {
      isGuest: true;
      placementResult: PlacementResultData;
      guestClaimToken: string;
    };

interface PlacementTestRunnerProps {
  paper: ClientPlacementTestPaper;
  onSubmitted: (payload: PlacementSubmissionPayload) => void;
  onCancel: () => void;
}

export function PlacementTestRunner({
  paper,
  onSubmitted,
  onCancel,
}: PlacementTestRunnerProps) {
  const { t, isRTL } = useTranslation();

  const [step, setStep] = useState<RunnerStep>("grammar");
  const [showSectionBriefing, setShowSectionBriefing] = useState(true);
  const [grammarAnswers, setGrammarAnswers] = useState<Record<string, number>>({});
  const [readingAnswers, setReadingAnswers] = useState<Record<string, number>>({});
  const [listeningAnswers, setListeningAnswers] = useState<Record<string, number>>({});
  const [writingResponses, setWritingResponses] = useState<Record<string, string>>({});

  // Listening playback tracking
  const [playCounts, setPlayCounts] = useState<Record<string, number>>({});
  const [activeClipId, setActiveClipId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const sectionOrder: RunnerStep[] = ["grammar", "reading", "listening", "writing"];
  const activeStepIndex = Math.max(0, sectionOrder.indexOf(step));
  const progressPercent =
    step === "grading" ? 100 : Math.round(((activeStepIndex + 1) / 4) * 100);

  const countWords = (text: string) =>
    text
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

  const handleGoNext = () => {
    stopSpeaking();
    setActiveClipId(null);

    if (step === "grammar") {
      const unanswered = paper.grammarVocab.some(
        (q) => typeof grammarAnswers[q.id] !== "number"
      );
      if (unanswered) {
        toast.error(t("tests.answerAllPrompt"));
        return;
      }
      setStep("reading");
      setShowSectionBriefing(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (step === "reading") {
      const allReadingQs = paper.reading.flatMap((p) => p.questions);
      if (allReadingQs.some((q) => typeof readingAnswers[q.id] !== "number")) {
        toast.error(t("tests.answerAllPrompt"));
        return;
      }
      setStep("listening");
      setShowSectionBriefing(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (step === "listening") {
      const allListeningQs = paper.listening.flatMap((c) => c.questions);
      if (allListeningQs.some((q) => typeof listeningAnswers[q.id] !== "number")) {
        toast.error(t("tests.answerAllPrompt"));
        return;
      }
      setStep("writing");
      setShowSectionBriefing(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleGoBack = () => {
    stopSpeaking();
    setActiveClipId(null);
    setShowSectionBriefing(false);
    if (step === "reading") setStep("grammar");
    else if (step === "listening") setStep("reading");
    else if (step === "writing") setStep("listening");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmitExam = async () => {
    stopSpeaking();
    setActiveClipId(null);

    const tooShort = paper.writing.some(
      (task) => countWords(writingResponses[task.id] || "") < task.minWords
    );
    if (tooShort) {
      toast.error(t("tests.writingMinWords"));
      return;
    }

    setStep("grading");
    try {
      const res = await fetch("/api/tests/placement/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          formId: paper.id,
          grammarAnswers,
          readingAnswers,
          listeningAnswers,
          writingResponses,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 429 && data.error === "GUEST_RATE_LIMIT") {
          toast.error(
            isRTL
              ? "وصلت للحد الأقصى لمحاولات الزائر حالياً. سجّل دخولك مجاناً لحفظ تقدمك والمتابعة."
              : "Guest submission limit reached. Sign in free to continue and save your progress."
          );
        } else {
          toast.error(data.error || t("common.actionFailed"));
        }
        setStep("writing");
        return;
      }

      if (data.isGuest && data.placementResult && data.guestClaimToken) {
        onSubmitted({
          isGuest: true,
          placementResult: data.placementResult,
          guestClaimToken: data.guestClaimToken,
        });
        return;
      }

      onSubmitted({
        isGuest: false,
        attemptId: data.attemptId,
        cooldown: data.cooldown,
      });
    } catch {
      toast.error(t("common.actionFailed"));
      setStep("writing");
    }
  };

  const stepLabels: { id: RunnerStep; label: string; icon: React.ReactNode }[] = [
    {
      id: "grammar",
      label: t("tests.sectionGrammar"),
      icon: <CheckCircle2 className="size-3.5" />,
    },
    {
      id: "reading",
      label: t("tests.sectionReading"),
      icon: <BookOpen className="size-3.5" />,
    },
    {
      id: "listening",
      label: t("tests.sectionListening"),
      icon: <Headphones className="size-3.5" />,
    },
    {
      id: "writing",
      label: t("tests.sectionWriting"),
      icon: <PenTool className="size-3.5" />,
    },
  ];

  const totalReadingQs = paper.reading.reduce((acc, p) => acc + p.questions.length, 0);
  const totalListeningQs = paper.listening.reduce(
    (acc, c) => acc + c.questions.length,
    0
  );

  const sectionBriefingMeta: Record<
    Exclude<RunnerStep, "grading">,
    {
      num: number;
      title: string;
      countBadge: string;
      summary: string;
      bullets: string[];
      icon: React.ReactNode;
    }
  > = {
    grammar: {
      num: 1,
      title: isRTL ? "القسم الأول: القواعد والمفردات" : "Part 1: Grammar & Vocabulary",
      countBadge: isRTL
        ? `${paper.grammarVocab.length} سؤال اختيار من متعدد`
        : `${paper.grammarVocab.length} Multiple-Choice Questions`,
      summary: isRTL
        ? "يقيس هذا القسم مدى إتقانك لتراكيب الجمل والأزمنة والمفردات في مواقف الحياة اليومية والمهنية."
        : "This section measures your grasp of sentence structures, verb tenses, and vocabulary in everyday and professional contexts.",
      bullets: isRTL
        ? [
            "اقرأ كل جملة بعناية واختر الإجابة الأصح من بين الخيارات الأربعة.",
            "جميع الأسئلة مرتبة بدون إظهار مستوى الصعوبة حتى تجيب بتركيز وهدوء.",
            "يجب الإجابة على جميع أسئلة القسم قبل الانتقال إلى قسم القراءة.",
          ]
        : [
            "Read each sentence carefully and pick the best option out of the four choices.",
            "Questions are presented without difficulty labels so you can focus naturally.",
            "Answer all questions in this part before moving on to Reading.",
          ],
      icon: <CheckCircle2 className="size-6 text-blue-500" />,
    },
    reading: {
      num: 2,
      title: isRTL ? "القسم الثاني: فهم المقروء" : "Part 2: Reading Comprehension",
      countBadge: isRTL
        ? `${paper.reading.length} قطع قراءة · ${totalReadingQs} أسئلة`
        : `${paper.reading.length} Passages · ${totalReadingQs} Questions`,
      summary: isRTL
        ? "يقيس هذا القسم قدرتك على قراءة نصوص إنجليزية قصيرة وفهم الأفكار الرئيسية والتفاصيل واستنتاج المعنى من السياق."
        : "This section tests your ability to read short English texts, grasp main ideas, and infer meaning from context.",
      bullets: isRTL
        ? [
            "اقرأ كل قطعة بهدوء، ثم أجب عن الأسئلة الثلاثة الموجودة أسفلها مباشرة.",
            "يمكنك الرجوع للقطعة في أي وقت أثناء الإجابة للتأكد من التفاصيل.",
            "ركّز على المعنى العام للنص وليس على ترجمة كل كلمة منفردة.",
          ]
        : [
            "Read each short passage carefully, then answer the 3 questions directly below it.",
            "You can re-read the passage at any time while answering.",
            "Focus on overall comprehension and context clues.",
          ],
      icon: <BookOpen className="size-6 text-emerald-500" />,
    },
    listening: {
      num: 3,
      title: isRTL ? "القسم الثالث: الاستماع" : "Part 3: Listening Comprehension",
      countBadge: isRTL
        ? `${paper.listening.length} مقاطع صوتية · ${totalListeningQs} أسئلة`
        : `${paper.listening.length} Audio Clips · ${totalListeningQs} Questions`,
      summary: isRTL
        ? "يقيس هذا القسم قدرتك على فهم الإنجليزية المنطوقة في حوارات من الحياة اليومية بدون نص مكتوب."
        : "This section evaluates how well you understand spoken English in everyday conversations without a transcript.",
      bullets: isRTL
        ? [
            "يمكنك الاستماع إلى كل مقطع صوتي مرتين كحد أقصى — يُفضّل قراءة الأسئلة سريعاً قبل التشغيل.",
            "تابع تغيّر المتحدثين وركّز على سبب الموقف وما اتفقوا عليه. الإيقاف المؤقت لا يخصم محاولة إضافية.",
            "بعد الاستماع، اختر الإجابة الصحيحة للأسئلة الثلاثة الخاصة بكل مقطع.",
          ]
        : [
            "Each audio recording can be played up to 2 times — skim the questions first before pressing Play.",
            "Listen for what changes and what the speakers agree on. Pausing and resuming counts as one play.",
            "Answer all 3 comprehension questions for each audio clip.",
          ],
      icon: <Headphones className="size-6 text-sky-500" />,
    },
    writing: {
      num: 4,
      title: isRTL ? "القسم الرابع والأخير: الكتابة" : "Part 4: Active Writing",
      countBadge: isRTL
        ? `${paper.writing.length} مهام كتابية قصيرة`
        : `${paper.writing.length} Short Writing Tasks`,
      summary: isRTL
        ? "يقيس هذا القسم قدرتك على التعبير الكتابي وتكوين جمل إنجليزية واضحة ومترابطة بأسلوبك الخاص."
        : "This final section evaluates your ability to express ideas clearly and accurately in your own written English.",
      bullets: isRTL
        ? [
            "المهمة الأولى: كتابة رسالة قصيرة ومهذبة في موقف عملي يومي.",
            "المهمة الثانية: كتابة فقرة رأي منظّمة توضح وجهة نظرك مع ذكر السبب.",
            "اكتب 15 كلمة على الأقل في كل مهمة؛ وسيقوم المصحح الذكي بتقييم إجابتك وتصحيح أخطائك بالتفصيل في التقرير النهائي.",
          ]
        : [
            "Task 1: Write a short, polite message for an everyday practical situation.",
            "Task 2: Write a structured opinion paragraph explaining your view with reasons.",
            "Write at least 15 words per task; our AI Examiner will grade your writing and provide detailed corrections in your final report.",
          ],
      icon: <PenTool className="size-6 text-sky-500" />,
    },
  };

  if (step === "grading") {
    return (
      <Card className="border-blue-500/30 bg-card rounded-2xl shadow-md">
        <CardContent className="p-10 flex flex-col items-center justify-center text-center space-y-4">
          <Loader2 className="size-10 text-blue-500 animate-spin" />
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-foreground">
              {t("tests.gradingWait")}
            </h3>
            <p className="text-xs text-muted-foreground">
              {isRTL
                ? "يرجى الانتظار بضع ثوانٍ بينما نقوم بتحليل إجاباتك..."
                : "Please wait a few seconds while we evaluate your responses..."}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const currentBriefing = sectionBriefingMeta[step];

  return (
    <div className="space-y-6 font-outfit max-w-4xl mx-auto">
      {/* Top Progress Bar */}
      <Card className="border-border/60 bg-card rounded-2xl shadow-sm">
        <CardContent className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {stepLabels.map((s, idx) => {
                const isCurrent = s.id === step;
                const isDone = idx < activeStepIndex;
                return (
                  <span
                    key={s.id}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors",
                      isCurrent
                        ? "bg-blue-600 text-white border-blue-600"
                        : isDone
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                        : "bg-muted/50 text-muted-foreground border-border/50"
                    )}
                  >
                    {s.icon}
                    <span>{s.label}</span>
                  </span>
                );
              })}
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                stopSpeaking();
                setActiveClipId(null);
                onCancel();
              }}
              className="text-xs text-muted-foreground hover:text-destructive h-8 cursor-pointer"
            >
              {isRTL ? "خروج من الاختبار" : t("common.cancel")}
            </Button>
          </div>
          <Progress value={progressPercent} className="h-1.5 bg-muted" />
        </CardContent>
      </Card>

      {/* Pre-Section Briefing Screen */}
      {showSectionBriefing ? (
        <Card className="border-blue-500/30 bg-card rounded-2xl shadow-md overflow-hidden">
          <CardContent className="p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-5">
              <div className="flex items-start gap-3.5">
                <div className="size-12 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center shrink-0">
                  {currentBriefing.icon}
                </div>
                <div className="space-y-1">
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                    {isRTL
                      ? `تعليمات القسم ${currentBriefing.num} من 4`
                      : `Section ${currentBriefing.num} of 4 Briefing`}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-foreground">
                    {currentBriefing.title}
                  </h2>
                </div>
              </div>

              <Badge className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 text-xs font-bold px-3 py-1 self-start sm:self-center">
                {currentBriefing.countBadge}
              </Badge>
            </div>

            <p className="text-sm sm:text-base text-foreground/90 leading-relaxed">
              {currentBriefing.summary}
            </p>

            <div className="rounded-xl border border-border/60 bg-muted/25 p-4 sm:p-5 space-y-3">
              <div className="text-xs font-bold text-foreground">
                {isRTL ? "المطلوب منك في هذا القسم:" : "What to do in this section:"}
              </div>
              <ul className="space-y-2">
                {currentBriefing.bullets.map((b, i) => (
                  <li
                    key={i}
                    className="text-xs sm:text-sm text-muted-foreground leading-relaxed flex items-start gap-2.5"
                  >
                    <span className="size-5 rounded-full bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              {step !== "grammar" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleGoBack}
                  className="gap-1.5 text-xs font-semibold h-10 px-4 rounded-xl cursor-pointer"
                >
                  {isRTL ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
                  <span>{t("tests.prevSection")}</span>
                </Button>
              ) : (
                <div />
              )}

              <Button
                type="button"
                onClick={() => {
                  setShowSectionBriefing(false);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="gap-2 text-xs sm:text-sm font-bold h-11 px-6 rounded-xl bg-blue-600 text-white hover:bg-blue-500 shadow-md shadow-blue-600/15 cursor-pointer"
              >
                <span>
                  {isRTL ? "فهمت، ابدأ أسئلة هذا القسم" : "Got it, Start This Section"}
                </span>
                {isRTL ? <ArrowLeft className="size-4" /> : <ArrowRight className="size-4" />}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Section 1: Grammar & Vocabulary */}
          {step === "grammar" && (
            <div className="space-y-4">
              {paper.grammarVocab.map((q, idx) => (
                <Card key={q.id} className="border-border/60 bg-card rounded-2xl">
                  <CardContent className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                        {isRTL
                          ? `سؤال ${idx + 1} من ${paper.grammarVocab.length}`
                          : `Question ${idx + 1} of ${paper.grammarVocab.length}`}
                      </span>
                    </div>
                    <p
                      dir="ltr"
                      className="text-sm sm:text-base font-semibold text-foreground text-left leading-relaxed"
                    >
                      {q.prompt}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" dir="ltr">
                      {q.options.map((opt, optIdx) => {
                        const selected = grammarAnswers[q.id] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() =>
                              setGrammarAnswers((prev) => ({
                                ...prev,
                                [q.id]: optIdx,
                              }))
                            }
                            className={cn(
                              "text-left rounded-xl border px-3.5 py-2.5 text-sm transition-all cursor-pointer",
                              selected
                                ? "bg-blue-600 text-white border-blue-600 font-semibold shadow-sm"
                                : "bg-muted/30 text-foreground border-border/60 hover:bg-muted/70"
                            )}
                          >
                            <span className="font-mono text-xs opacity-75 mr-2">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Section 2: Reading Comprehension */}
          {step === "reading" && (
            <div className="space-y-6">
              {paper.reading.map((passage, pIdx) => (
                <Card
                  key={passage.id}
                  className="border-border/60 bg-card rounded-2xl overflow-hidden"
                >
                  <CardContent className="p-5 sm:p-6 space-y-5">
                    <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-3">
                      <div>
                        <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                          {isRTL
                            ? `قطعة القراءة ${pIdx + 1} من ${paper.reading.length}`
                            : `Passage ${pIdx + 1} of ${paper.reading.length}`}
                        </span>
                        <h3
                          dir="ltr"
                          className="text-base sm:text-lg font-extrabold text-foreground text-left"
                        >
                          {passage.title}
                        </h3>
                      </div>
                    </div>

                    <div
                      dir="ltr"
                      className="rounded-xl bg-muted/30 border border-border/50 p-4 text-sm sm:text-base text-foreground/95 leading-relaxed text-left"
                    >
                      {passage.passage}
                    </div>

                    <div className="space-y-4">
                      {passage.questions.map((q, qIdx) => (
                        <div
                          key={q.id}
                          className="space-y-2.5 pt-2 border-t border-border/40"
                        >
                          <p
                            dir="ltr"
                            className="text-sm font-semibold text-foreground text-left"
                          >
                            {qIdx + 1}. {q.prompt}
                          </p>
                          <div
                            className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                            dir="ltr"
                          >
                            {q.options.map((opt, optIdx) => {
                              const selected = readingAnswers[q.id] === optIdx;
                              return (
                                <button
                                  key={optIdx}
                                  type="button"
                                  onClick={() =>
                                    setReadingAnswers((prev) => ({
                                      ...prev,
                                      [q.id]: optIdx,
                                    }))
                                  }
                                  className={cn(
                                    "text-left rounded-xl border px-3.5 py-2.5 text-sm transition-all cursor-pointer",
                                    selected
                                      ? "bg-blue-600 text-white border-blue-600 font-semibold shadow-sm"
                                      : "bg-muted/30 text-foreground border-border/60 hover:bg-muted/70"
                                  )}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Section 3: Listening */}
          {step === "listening" && (
            <div className="space-y-6">
              {paper.listening.map((clip, cIdx) => (
                <PlacementListeningPlayer
                  key={clip.id}
                  clip={clip}
                  clipIndex={cIdx}
                  totalClips={paper.listening.length}
                  playsUsed={playCounts[clip.id] ?? 0}
                  maxPlays={EXAM_PLAY_LIMIT}
                  isActiveClip={activeClipId === clip.id}
                  onActivateClip={(id) => setActiveClipId(id)}
                  onConsumePlay={(id) =>
                    setPlayCounts((prev) => ({
                      ...prev,
                      [id]: (prev[id] ?? 0) + 1,
                    }))
                  }
                >
                  <div className="space-y-4">
                    {clip.questions.map((q, qIdx) => (
                      <div
                        key={q.id}
                        className="space-y-2.5 pt-2 border-t border-border/40"
                      >
                        <p
                          dir="ltr"
                          className="text-sm font-semibold text-foreground text-left"
                        >
                          {qIdx + 1}. {q.prompt}
                        </p>
                        <div
                          className="grid grid-cols-1 sm:grid-cols-2 gap-2"
                          dir="ltr"
                        >
                          {q.options.map((opt, optIdx) => {
                            const selected =
                              listeningAnswers[q.id] === optIdx;
                            return (
                              <button
                                key={optIdx}
                                type="button"
                                onClick={() =>
                                  setListeningAnswers((prev) => ({
                                    ...prev,
                                    [q.id]: optIdx,
                                  }))
                                }
                                className={cn(
                                  "text-left rounded-xl border px-3.5 py-2.5 text-sm transition-all cursor-pointer",
                                  selected
                                    ? "bg-blue-600 text-white border-blue-600 font-semibold shadow-sm"
                                    : "bg-muted/30 text-foreground border-border/60 hover:bg-muted/70"
                                )}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </PlacementListeningPlayer>
              ))}
            </div>
          )}

          {/* Section 4: Writing */}
          {step === "writing" && (
            <div className="space-y-5">
              {paper.writing.map((task) => {
                const responseText = writingResponses[task.id] || "";
                const words = countWords(responseText);

                return (
                  <Card
                    key={task.id}
                    className="border-border/60 bg-card rounded-2xl"
                  >
                    <CardContent className="p-5 sm:p-6 space-y-3">
                      <div dir="ltr" lang="en" className="space-y-1.5 text-left">
                        <h3 className="text-base font-bold text-foreground text-left">
                          {task.titleEn}
                        </h3>
                        <p className="text-sm text-muted-foreground leading-relaxed text-left">
                          {task.promptEn}
                        </p>
                      </div>
                      <Textarea
                        dir="ltr"
                        lang="en"
                        rows={6}
                        value={responseText}
                        onChange={(e) =>
                          setWritingResponses((prev) => ({
                            ...prev,
                            [task.id]: e.target.value,
                          }))
                        }
                        placeholder="Write your response in English here..."
                        className="text-sm bg-background leading-relaxed text-left"
                      />
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                          {isRTL
                            ? `الحد الأدنى المطلوب: ${task.minWords} كلمة`
                            : `Minimum required: ${task.minWords} words`}
                        </span>
                        <span
                          className={cn(
                            "font-bold tabular-nums",
                            words >= task.minWords
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-amber-600 dark:text-amber-400"
                          )}
                        >
                          {t("tests.wordsCount", { count: words })}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Navigation Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {step !== "grammar" ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleGoBack}
                className="gap-1.5 text-xs font-semibold h-10 px-4 rounded-xl cursor-pointer"
              >
                {isRTL ? (
                  <ArrowRight className="size-4" />
                ) : (
                  <ArrowLeft className="size-4" />
                )}
                <span>{t("tests.prevSection")}</span>
              </Button>
            ) : (
              <div />
            )}

            {step !== "writing" ? (
              <Button
                type="button"
                onClick={handleGoNext}
                className="gap-1.5 text-xs font-bold h-10 px-5 rounded-xl bg-blue-600 text-white hover:bg-blue-500 cursor-pointer"
              >
                <span>{t("tests.nextSection")}</span>
                {isRTL ? (
                  <ArrowLeft className="size-4" />
                ) : (
                  <ArrowRight className="size-4" />
                )}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleSubmitExam}
                className="gap-2 text-xs font-bold h-10 px-6 rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 cursor-pointer"
              >
                <CheckCircle2 className="size-4" />
                <span>{t("tests.submitExam")}</span>
              </Button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
