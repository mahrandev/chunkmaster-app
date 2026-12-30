"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Headphones,
  Loader2,
  PenTool,
} from "lucide-react";
import { toast } from "sonner";
import type { ClientTrackExamPaper } from "@/lib/track-exam-engine";
import type { TrackExamMeta } from "@/lib/track-exam-loader";
import { stopSpeaking } from "@/lib/tts";
import { ExamSpeechButton } from "./exam-speech-button";
import { useTranslation } from "@/hooks/use-translation";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { TrackCooldownStatus } from "@/lib/track-exam-engine";

type TrackRunnerStep = "context" | "definition" | "listening" | "sentences" | "grading";

interface TrackExamRunnerProps {
  track: TrackExamMeta;
  seed: string;
  signature: string;
  paper: ClientTrackExamPaper;
  onSubmitted: (payload: {
    attemptId: string;
    trackKey: string;
    trackTitle: string;
    cooldown: TrackCooldownStatus;
  }) => void;
  onCancel: () => void;
}

export function TrackExamRunner({
  track,
  seed,
  signature,
  paper,
  onSubmitted,
  onCancel,
}: TrackExamRunnerProps) {
  const { t, isRTL } = useTranslation();

  const [step, setStep] = useState<TrackRunnerStep>("context");
  const [showSectionBriefing, setShowSectionBriefing] = useState(true);
  const [contextAnswers, setContextAnswers] = useState<Record<string, number>>({});
  const [definitionAnswers, setDefinitionAnswers] = useState<Record<string, number>>({});
  const [listeningAnswers, setListeningAnswers] = useState<Record<string, string>>({});
  const [sentenceResponses, setSentenceResponses] = useState<Record<string, string>>({});

  const [playCounts, setPlayCounts] = useState<Record<string, number>>({});
  const countPlay = (key: string) =>
    setPlayCounts(prev => ({ ...prev, [key]: (prev[key] ?? 0) + 1 }));

  const sectionOrder: TrackRunnerStep[] = [
    "context",
    "definition",
    "listening",
    "sentences",
  ];
  const activeIdx = Math.max(0, sectionOrder.indexOf(step));
  const progressPercent =
    step === "grading" ? 100 : Math.round(((activeIdx + 1) / 4) * 100);

  const countWords = (text: string) =>
    text
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

  const handleNext = () => {
    stopSpeaking();

    if (step === "context") {
      if (paper.contextQuestions.some((q) => typeof contextAnswers[q.id] !== "number")) {
        toast.error(t("tests.answerAllPrompt"));
        return;
      }
      setStep("definition");
      setShowSectionBriefing(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (step === "definition") {
      if (paper.definitionQuestions.some((q) => typeof definitionAnswers[q.id] !== "number")) {
        toast.error(t("tests.answerAllPrompt"));
        return;
      }
      setStep("listening");
      setShowSectionBriefing(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (step === "listening") {
      if (paper.listeningItems.some((item) => !(listeningAnswers[item.id] || "").trim())) {
        toast.error(t("tests.track.fillAllListening"));
        return;
      }
      setStep("sentences");
      setShowSectionBriefing(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleBack = () => {
    stopSpeaking();
    setShowSectionBriefing(false);
    if (step === "definition") setStep("context");
    else if (step === "listening") setStep("definition");
    else if (step === "sentences") setStep("listening");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async () => {
    stopSpeaking();

    if (paper.sentenceTasks.some((task) => countWords(sentenceResponses[task.id] || "") < 4)) {
      toast.error(t("tests.track.sentenceMinWords"));
      return;
    }

    setStep("grading");
    try {
      const res = await fetch("/api/tests/track/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trackKey: track.trackKey,
          seed,
          signature,
          contextAnswers,
          definitionAnswers,
          listeningAnswers,
          sentenceResponses,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data.error || t("common.actionFailed"));
        setStep("sentences");
        return;
      }

      onSubmitted({
        attemptId: data.attemptId,
        trackKey: track.trackKey,
        trackTitle: isRTL ? track.titleAr : track.titleEn,
        cooldown: data.cooldown,
      });
    } catch {
      toast.error(t("common.actionFailed"));
      setStep("sentences");
    }
  };

  const stepChips: { id: TrackRunnerStep; label: string; icon: React.ReactNode }[] = [
    { id: "context", label: t("tests.track.sectionContext"), icon: <BookOpen className="size-3.5" /> },
    { id: "definition", label: t("tests.track.sectionDefinition"), icon: <Award className="size-3.5" /> },
    { id: "listening", label: t("tests.track.sectionListening"), icon: <Headphones className="size-3.5" /> },
    { id: "sentences", label: t("tests.track.sectionSentences"), icon: <PenTool className="size-3.5" /> },
  ];

  const sectionBriefingMeta: Record<
    Exclude<TrackRunnerStep, "grading">,
    {
      num: number;
      title: string;
      countBadge: string;
      summary: string;
      bullets: string[];
      icon: React.ReactNode;
    }
  > = {
    context: {
      num: 1,
      title: isRTL
        ? "القسم الأول: إكمال الجمل في السياق"
        : "Part 1: Context Cloze",
      countBadge: isRTL
        ? `${paper.contextQuestions.length} أسئلة اختيار من متعدد`
        : `${paper.contextQuestions.length} Multiple-Choice Questions`,
      summary: isRTL
        ? "يقيس هذا القسم قدرتك على اختيار الكلمة المناسبة من مفردات الكتاب أو المسار لملء الفراغ داخل جملة سياقية."
        : "This part tests whether you can pick the right vocabulary word to complete a natural context sentence.",
      bullets: isRTL
        ? [
            "اقرأ الجملة الإنجليزية كاملة ولاحظ الكلمات المحيطة بالفراغ.",
            "اختر الكلمة أو التعبير الأصح من بين الخيارات الأربعة.",
          ]
        : [
            "Read the full sentence and pay attention to context clues around the blank.",
            "Choose the most accurate word or phrase from the 4 options.",
          ],
      icon: <BookOpen className="size-6 text-blue-500" />,
    },
    definition: {
      num: 2,
      title: isRTL ? "القسم الثاني: مطابقة المعنى" : "Part 2: Meaning Match",
      countBadge: isRTL
        ? `${paper.definitionQuestions.length} أسئلة اختيار من متعدد`
        : `${paper.definitionQuestions.length} Multiple-Choice Questions`,
      summary: isRTL
        ? "يقيس هذا القسم مدى معرفتك بالمعنى الدقيق لكل كلمة أو مصطلح من هذا المسار."
        : "This part checks your understanding of the exact definition of each target word.",
      bullets: isRTL
        ? [
            "ستظهر لك الكلمة الإنجليزية ونطقها الصوتي.",
            "اختر التعريف الصحيح الذي يطابق معنى الكلمة من الخيارات الأربعة.",
          ]
        : [
            "Read the target word and its phonetic transcription.",
            "Select the definition that best matches its meaning.",
          ],
      icon: <Award className="size-6 text-emerald-500" />,
    },
    listening: {
      num: 3,
      title: isRTL
        ? "القسم الثالث: الاستماع والإملاء"
        : "Part 3: Listening & Spelling",
      countBadge: isRTL
        ? `${paper.listeningItems.length} كلمات صوتية`
        : `${paper.listeningItems.length} Audio Dictation Items`,
      summary: isRTL
        ? "يقيس هذا القسم قدرتك على تمييز الكلمة سمعياً وكتابتها بالإملاء الصحيح."
        : "This part evaluates your ability to recognize the spoken word and spell it accurately.",
      bullets: isRTL
        ? [
            "اضغط على «سماع الكلمة» أو «سماع جملة في السياق» (مرتان لكل زر).",
            "استعن بالجملة التوضيحية التي أُخفيت منها الكلمة، ثم اكتب الكلمة بالإنجليزية في الحقل.",
          ]
        : [
            "Press 'Listen to Word' or 'Listen in Sentence' (up to 2 plays each).",
            "Use the masked example sentence as a clue and type the exact English word or phrase.",
          ],
      icon: <Headphones className="size-6 text-sky-500" />,
    },
    sentences: {
      num: 4,
      title: isRTL
        ? "القسم الرابع والأخير: توظيف الكلمات في جمل"
        : "Part 4: Active Sentence Writing",
      countBadge: isRTL
        ? `${paper.sentenceTasks.length} جمل من تعبيرك`
        : `${paper.sentenceTasks.length} Sentence Prompts`,
      summary: isRTL
        ? "يقيس هذا القسم قدرتك على استخدام الكلمات عملياً في جمل إنجليزية صحيحة من إنشائك."
        : "This final part tests your ability to actively use the target vocabulary in your own original sentences.",
      bullets: isRTL
        ? [
            "اكتب جملة إنجليزية واضحة ومكتملة المعنى (4 كلمات على الأقل) توظّف فيها الكلمة المطلوبة.",
            "بعد تسليم الامتحان، سيقوم المصحح الذكي بمراجعة جملك وإعطائك تقييماً شاملاً ونموذجاً محسّناً لكل جملة.",
          ]
        : [
            "Write a complete, natural English sentence (at least 4 words) using the target word.",
            "After submission, the AI Examiner will grade your sentences and provide model improvements in your report.",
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
              {isRTL ? track.titleAr : track.titleEn}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const currentBriefing = sectionBriefingMeta[step];

  return (
    <div className="space-y-6 font-outfit max-w-4xl mx-auto">
      {/* Header & Progress */}
      <Card className="border-border/60 bg-card rounded-2xl shadow-sm">
        <CardContent className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-blue-600 dark:text-blue-400">
                {isRTL ? track.titleAr : track.titleEn}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                {stepChips.map((chip, idx) => {
                  const isCurrent = chip.id === step;
                  const isDone = idx < activeIdx;
                  return (
                    <span
                      key={chip.id}
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors",
                        isCurrent
                          ? "bg-blue-600 text-white border-blue-600"
                          : isDone
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30"
                          : "bg-muted/50 text-muted-foreground border-border/50"
                      )}
                    >
                      {chip.icon}
                      <span>{chip.label}</span>
                    </span>
                  );
                })}
              </div>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                stopSpeaking();
                onCancel();
              }}
              className="text-xs text-muted-foreground hover:text-destructive h-8 cursor-pointer"
            >
              {isRTL ? "خروج من الامتحان" : t("common.cancel")}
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

            <div className="flex items-center justify-between gap-3 pt-2">
              {step !== "context" ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleBack}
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
          {/* Step 1: Context Cloze */}
          {step === "context" && (
            <div className="space-y-4">
              {paper.contextQuestions.map((q, idx) => (
                <Card key={q.id} className="border-border/60 bg-card rounded-2xl">
                  <CardContent className="p-4 sm:p-5 space-y-3">
                    <div className="text-xs font-bold text-blue-600 dark:text-blue-400">
                      {isRTL
                        ? `جملة السياق ${idx + 1} من ${paper.contextQuestions.length}`
                        : `Context Cloze ${idx + 1} of ${paper.contextQuestions.length}`}
                    </div>
                    <p
                      dir="ltr"
                      className="text-sm sm:text-base font-semibold text-foreground text-left leading-relaxed"
                    >
                      {q.prompt}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" dir="ltr">
                      {q.options.map((opt, optIdx) => {
                        const selected = contextAnswers[q.id] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() =>
                              setContextAnswers((prev) => ({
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
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Step 2: Meaning Match */}
          {step === "definition" && (
            <div className="space-y-4">
              {paper.definitionQuestions.map((q, idx) => (
                <Card key={q.id} className="border-border/60 bg-card rounded-2xl">
                  <CardContent className="p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                        {isRTL
                          ? `مطابقة المعنى ${idx + 1} من ${paper.definitionQuestions.length}`
                          : `Meaning Match ${idx + 1} of ${paper.definitionQuestions.length}`}
                      </span>
                    </div>
                    <div
                      dir="ltr"
                      className="flex flex-wrap items-center gap-2 text-left"
                    >
                      <span className="text-lg font-extrabold text-foreground">
                        {q.word}
                      </span>
                      {q.ipa && (
                        <span className="font-mono text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-md">
                          [{q.ipa}]
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2" dir="ltr">
                      {q.options.map((opt, optIdx) => {
                        const selected = definitionAnswers[q.id] === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() =>
                              setDefinitionAnswers((prev) => ({
                                ...prev,
                                [q.id]: optIdx,
                              }))
                            }
                            className={cn(
                              "text-left rounded-xl border px-3.5 py-2.5 text-sm transition-all cursor-pointer leading-relaxed",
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
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Step 3: Listening & Spelling */}
          {step === "listening" && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/25 px-4 py-2.5 text-xs">
                <span className="text-muted-foreground font-medium">
                  {isRTL
                    ? "استمع للكلمة واكتبها بالإملاء الصحيح:"
                    : "Listen carefully and type the word or phrase:"}
                </span>
              </div>

              {paper.listeningItems.map((item, idx) => {
                const wordKey = `${item.id}:word`;
                const exKey = `${item.id}:example`;
                return (
                  <Card
                    key={item.id}
                    className="border-border/60 bg-card rounded-2xl"
                  >
                    <CardContent className="p-4 sm:p-5 space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
                          {isRTL
                            ? `إملاء صوتي ${idx + 1} من ${paper.listeningItems.length}`
                            : `Listening Item ${idx + 1} of ${paper.listeningItems.length}`}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <ExamSpeechButton
                          label={t("tests.track.listenWord")}
                          text={item.audioText}
                          seed={seed}
                          index={idx}
                          plays={playCounts[wordKey] ?? 0}
                          onStart={() => countPlay(wordKey)}
                        />
                        {item.exampleAudioText && (
                          <ExamSpeechButton
                            secondary
                            label={t("tests.track.listenSentence")}
                            text={item.exampleAudioText}
                            seed={seed}
                            index={idx}
                            plays={playCounts[exKey] ?? 0}
                            onStart={() => countPlay(exKey)}
                          />
                        )}
                      </div>

                      <p
                        dir="ltr"
                        className="text-xs text-muted-foreground bg-muted/30 border border-border/40 rounded-lg px-3 py-2 text-left"
                      >
                        {item.maskedExample}
                      </p>

                      <Input
                        dir="ltr"
                        type="text"
                        value={listeningAnswers[item.id] || ""}
                        onChange={(e) =>
                          setListeningAnswers((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        placeholder={t("tests.track.typeWordPlaceholder")}
                        className="h-10 text-sm bg-background text-left"
                      />
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}

          {/* Step 4: Sentence Writing */}
          {step === "sentences" && (
            <div className="space-y-4">
              {paper.sentenceTasks.map((task, idx) => {
                const val = sentenceResponses[task.id] || "";
                const words = countWords(val);
                return (
                  <Card
                    key={task.id}
                    className="border-border/60 bg-card rounded-2xl"
                  >
                    <CardContent className="p-4 sm:p-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
                          {isRTL
                            ? `كتابة جملة ${idx + 1} من ${paper.sentenceTasks.length}`
                            : `Sentence Prompt ${idx + 1} of ${paper.sentenceTasks.length}`}
                        </span>
                      </div>

                      <p className="text-xs text-muted-foreground">
                        {t("tests.track.writeSentencePrompt")}
                      </p>

                      <div
                        dir="ltr"
                        lang="en"
                        className="rounded-xl bg-muted/30 border border-border/50 p-3 space-y-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-extrabold text-blue-600 dark:text-blue-400">
                            {task.word}
                          </span>
                          {task.ipa && (
                            <span className="font-mono text-xs text-muted-foreground">
                              [{task.ipa}]
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {task.meaning}
                        </p>
                      </div>

                      <Textarea
                        dir="ltr"
                        lang="en"
                        rows={3}
                        value={val}
                        onChange={(e) =>
                          setSentenceResponses((prev) => ({
                            ...prev,
                            [task.id]: e.target.value,
                          }))
                        }
                        placeholder="Type a complete sentence using this word..."
                        className="text-sm bg-background text-left resize-none"
                      />
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                          {isRTL ? "الحد الأدنى: 4 كلمات" : "Minimum: 4 words"}
                        </span>
                        <span
                          className={cn(
                            "font-bold tabular-nums",
                            words >= 4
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
          <div className="flex items-center justify-between gap-3 pt-2">
            {step !== "context" ? (
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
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

            {step !== "sentences" ? (
              <Button
                type="button"
                onClick={handleNext}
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
                onClick={handleSubmit}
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
