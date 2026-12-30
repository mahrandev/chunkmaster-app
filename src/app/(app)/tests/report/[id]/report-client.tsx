"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  FileText,
  Loader2,
} from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import {
  resolveActiveCurriculumLevel,
  setActiveLevelClient,
  setUnlockedLevelClient,
} from "@/lib/active-level";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  GradingPendingCard,
  type ResolvedAttemptPayload,
} from "@/components/tests/grading-pending-card";
import {
  PlacementAnswerKey,
  PlacementResultReport,
} from "@/components/tests/placement-result-report";
import { ShareCertificateBar } from "@/components/tests/share-certificate-bar";
import { TrackExamResult } from "@/components/tests/track-exam-result";
import { WeeklyExamResult } from "@/components/tests/weekly-exam-result";

interface TestReportClientProps {
  attemptId: string;
}

export function TestReportClient({ attemptId }: TestReportClientProps) {
  const { t, isRTL } = useTranslation();
  const router = useRouter();

  const [payload, setPayload] = useState<ResolvedAttemptPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const syncLevelFromReport = (resolved: ResolvedAttemptPayload) => {
    if (
      resolved.testType === "PLACEMENT" &&
      resolved.status === "COMPLETED" &&
      resolved.placementResult?.cefrLevel
    ) {
      const nextLevel =
        resolveActiveCurriculumLevel(resolved.placementResult.cefrLevel) ?? "A1";
      setUnlockedLevelClient(nextLevel);
      setActiveLevelClient(nextLevel);
    }
  };

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/tests/attempts/${encodeURIComponent(attemptId)}`,
          { cache: "no-store" }
        );
        if (!active) return;
        if (!res.ok) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        const data = (await res.json()) as ResolvedAttemptPayload;
        if (!active) return;
        syncLevelFromReport(data);
        setPayload(data);
      } catch {
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [attemptId]);

  const formatDate = (isoString: string | null | undefined) => {
    if (!isoString) return "";
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(isRTL ? "ar-EG" : "en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-14 font-outfit">
      {/* Standalone Report Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-9 px-3.5 text-xs font-bold rounded-xl gap-1.5"
        >
          <Link prefetch={false} href="/tests">
            {isRTL ? (
              <ArrowRight className="size-4" />
            ) : (
              <ArrowLeft className="size-4" />
            )}
            <span>
              {isRTL ? "العودة إلى مركز الاختبارات" : "Back to Tests Hub"}
            </span>
          </Link>
        </Button>

        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <FileText className="size-3.5 text-blue-500" />
          <span className="font-semibold text-foreground">
            {isRTL ? "تقرير التقييم التفصيلي" : "Detailed Assessment Report"}
          </span>
          {payload?.createdAt && (
            <>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="size-3.5" />
                {formatDate(payload.createdAt)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Main Content */}
      {loading ? (
        <Card className="border-border/60 bg-card rounded-2xl">
          <CardContent className="p-12 flex flex-col items-center justify-center text-center space-y-3">
            <Loader2 className="size-8 text-blue-500 animate-spin" />
            <p className="text-xs font-semibold text-muted-foreground">
              {isRTL
                ? "جاري تحميل تقرير الاختبار..."
                : "Loading assessment report..."}
            </p>
          </CardContent>
        </Card>
      ) : notFound || !payload ? (
        <Card className="border-border/60 bg-card rounded-2xl">
          <CardContent className="p-10 flex flex-col items-center justify-center text-center space-y-4">
            <AlertCircle className="size-10 text-amber-500" />
            <div className="space-y-1">
              <h2 className="text-base font-bold text-foreground">
                {isRTL
                  ? "لم يتم العثور على هذا التقرير"
                  : "Report Not Found"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {isRTL
                  ? "قد يكون التقرير غير موجود أو يتبع حساباً آخر."
                  : "This report may not exist or belongs to another account."}
              </p>
            </div>
            <Button asChild size="sm" className="rounded-xl text-xs font-bold">
              <Link prefetch={false} href="/tests">
                {isRTL ? "العودة إلى مركز الاختبارات" : "Back to Tests Hub"}
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : payload.status === "GRADING" ? (
        <GradingPendingCard
          attemptId={payload.id}
          title={
            payload.testType === "PLACEMENT"
              ? t("tests.placementTitle")
              : undefined
          }
          onResolved={(resolved) => {
            syncLevelFromReport(resolved);
            setPayload(resolved);
          }}
          onLeave={() => router.push("/tests")}
        />
      ) : payload.testType === "PLACEMENT" && payload.placementResult ? (
        <div className="space-y-5">
          <ShareCertificateBar
            attemptId={payload.id}
            initialShareToken={payload.shareToken ?? null}
            testType="PLACEMENT"
            cefrLevel={payload.placementResult.cefrLevel}
            titleEn="CEFR English Level Assessment"
            titleAr="اختبار تحديد المستوى العام في الإنجليزية (CEFR)"
            overallScore={payload.placementResult.overallScore}
          />
          <PlacementResultReport
            attemptId={payload.id}
            result={payload.placementResult}
            onClose={() => router.push("/tests")}
          />
        </div>
      ) : payload.testType === "WEEKLY_AI_PROGRESS" && payload.weeklyResult ? (
        <WeeklyExamResult
          result={payload.weeklyResult}
          onClose={() => router.push("/tests?tab=weekly-ai")}
        />
      ) : payload.trackResult ? (
        <TrackExamResult
          result={payload.trackResult}
          onClose={() => router.push("/tests")}
          onRetake={(trackKey) =>
            router.push(`/tests?track=${encodeURIComponent(trackKey)}`)
          }
        />
      ) : (
        <div className="space-y-5">
          <Card className="border-border/60 bg-card rounded-2xl">
            <CardContent className="p-10 text-center space-y-4">
              <p className="text-xs text-muted-foreground">
                {t("tests.gradingFailedDesc")}
              </p>
              <Button asChild size="sm" variant="outline" className="rounded-xl text-xs">
                <Link prefetch={false} href="/tests">
                  {isRTL ? "العودة إلى مركز الاختبارات" : "Back to Tests Hub"}
                </Link>
              </Button>
            </CardContent>
          </Card>

          {payload.testType === "PLACEMENT" &&
            payload.questionReviews &&
            payload.questionReviews.length > 0 && (
              <Card className="border-blue-500/25 bg-card shadow-sm rounded-2xl overflow-hidden">
                <CardContent className="p-5 sm:p-7">
                  <PlacementAnswerKey reviews={payload.questionReviews} />
                </CardContent>
              </Card>
            )}
        </div>
      )}
    </div>
  );
}
