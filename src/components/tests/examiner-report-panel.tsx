"use client";

import React from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Compass,
  PenTool,
} from "lucide-react";
import type { ComprehensiveExaminerReport } from "@/lib/placement-scoring";
import { useTranslation } from "@/hooks/use-translation";

interface ExaminerReportPanelProps {
  report?: ComprehensiveExaminerReport | null;
}

export function humanizeArabicFeedback(raw: string | undefined | null): string {
  if (!raw) return "";
  let text = raw.trim();

  // Rewrite stiff/harsh literal machine-translated third-person sentences into warm second-person coaching Arabic
  text = text
    .replace(
      /أداء المتعلم ضعيف باستمرار عبر جميع المهارات التي تم تقييمه[ا]?\.?/g,
      "أنت حالياً في مرحلة بناء الأساسيات اللغوية، وتحتاج إلى خطة تدريب يومية متدرجة لتقوية المهارات الأربع خطوة بخطوة."
    )
    .replace(
      /أداء المتعلم ضعيف في جميع المهارات\.?/g,
      "أنت في بداية رحلة التأسيس، والتركيز اليومي البسيط سيرفع مستواك سريعاً في كل المهارات."
    )
    .replace(/أداء المتعلم/g, "أداؤك")
    .replace(/مستوى المتعلم/g, "مستواك")
    .replace(/يُظهر المتعلم/g, "تُظهر")
    .replace(/يظهر المتعلم/g, "تُظهر")
    .replace(/يحتاج المتعلم إلى/g, "تحتاج إلى")
    .replace(/يحتاج المتعلم/g, "تحتاج")
    .replace(/يعاني المتعلم من/g, "تواجه بعض الصعوبة في")
    .replace(/على المتعلم أن/g, "ننصحك بأن")
    .replace(/يجب على المتعلم/g, "يُفضّل أن")
    .replace(/يمكن للمتعلم/g, "يمكنك")
    .replace(/لدى المتعلم/g, "لديك")
    .replace(/للمتعلم/g, "لك")
    .replace(/بالمتعلم/g, "بك")
    .replace(/المتعلم/g, "أنت")
    .replace(/\bCEFR\s*/gi, "");

  return text;
}

export function ExaminerReportPanel({ report }: ExaminerReportPanelProps) {
  const { t, isRTL } = useTranslation();

  if (!report) {
    return null;
  }

  const summary = isRTL
    ? humanizeArabicFeedback(report.overallSummaryAr)
    : report.overallSummaryEn;
  const strengths = isRTL
    ? report.strengthsAr.map((s) => humanizeArabicFeedback(s))
    : report.strengthsEn;
  const weaknesses = isRTL
    ? report.weaknessesAr.map((w) => humanizeArabicFeedback(w))
    : report.weaknessesEn;
  const actionPlan = isRTL
    ? report.actionPlanAr.map((a) => humanizeArabicFeedback(a))
    : report.actionPlanEn;
  const corrections = report.writingCorrections ?? [];

  return (
    <div className="space-y-4">
      {/* Holistic Summary */}
      {summary && (
        <div className="rounded-xl border border-blue-500/20 bg-blue-500/5 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-blue-600 dark:text-blue-400">
            <ClipboardList className="size-4" />
            <span>{t("tests.summaryHeading")}</span>
          </div>
          <p className="text-xs sm:text-sm text-foreground/95 leading-relaxed">
            {summary}
          </p>
        </div>
      )}

      {/* Strengths & Weaknesses Grid */}
      {(strengths.length > 0 || weaknesses.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {strengths.length > 0 && (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-4 shrink-0" />
                <span>{t("tests.strengthsHeading")}</span>
              </div>
              <ul className="space-y-1.5">
                {strengths.map((item, idx) => (
                  <li
                    key={idx}
                    className="text-xs text-foreground/90 leading-relaxed flex items-start gap-2"
                  >
                    <span className="text-emerald-500 font-bold mt-0.5">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {weaknesses.length > 0 && (
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                <AlertTriangle className="size-4 shrink-0" />
                <span>{t("tests.weaknessesHeading")}</span>
              </div>
              <ul className="space-y-1.5">
                {weaknesses.map((item, idx) => (
                  <li
                    key={idx}
                    className="text-xs text-foreground/90 leading-relaxed flex items-start gap-2"
                  >
                    <span className="text-amber-500 font-bold mt-0.5">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Action Plan */}
      {actionPlan.length > 0 && (
        <div className="rounded-xl border border-border/60 bg-muted/20 p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <Compass className="size-4 text-blue-500 shrink-0" />
            <span>{t("tests.actionPlanHeading")}</span>
          </div>
          <ol className="space-y-2">
            {actionPlan.map((step, idx) => (
              <li
                key={idx}
                className="text-xs text-foreground/90 leading-relaxed flex items-start gap-2.5"
              >
                <span className="size-5 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* Writing Corrections (Placement) */}
      {corrections.length > 0 && (
        <div className="rounded-xl border border-border/60 bg-muted/15 p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-foreground">
            <PenTool className="size-4 text-sky-500 shrink-0" />
            <span>{t("tests.correctionsHeading")}</span>
          </div>
          <div className="space-y-2.5">
            {corrections.map((c, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-border/50 bg-background/80 p-3 space-y-1.5"
              >
                <div
                  dir="ltr"
                  className="flex flex-wrap items-center gap-2 text-xs text-left"
                >
                  <span className="line-through text-rose-600 dark:text-rose-400">
                    {c.original}
                  </span>
                  <ArrowRight className="size-3.5 text-muted-foreground shrink-0" />
                  <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                    {c.corrected}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  {isRTL ? humanizeArabicFeedback(c.reasonAr) : c.reasonEn}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
