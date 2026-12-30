"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Clock, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import type { PlacementQuestionReview } from "@/lib/placement-scoring";
import type { PlacementResultData } from "./placement-result-report";
import type { TrackExamResultData } from "./track-exam-result";
import type { WeeklyExamResultData } from "@/lib/weekly-exam-types";

export interface ResolvedAttemptPayload {
  id: string;
  testType:
    | "PLACEMENT"
    | "JOURNEY_BOOK"
    | "SPECIALIZED_TRACK"
    | "WEEKLY_AI_PROGRESS";
  trackKey: string | null;
  status: "GRADING" | "COMPLETED" | "FAILED";
  shareToken?: string | null;
  createdAt: string;
  cooldown?: {
    canTakeTest: boolean;
    lastAttemptAt: string | null;
    nextAvailableAt: string | null;
    daysRemaining: number;
    hoursRemaining: number;
  };
  placementResult?: PlacementResultData;
  questionReviews?: PlacementQuestionReview[];
  trackResult?: TrackExamResultData;
  weeklyResult?: WeeklyExamResultData;
}

interface GradingPendingCardProps {
  attemptId: string;
  title?: string;
  onResolved: (payload: ResolvedAttemptPayload) => void;
  onLeave: () => void;
}

export function GradingPendingCard({
  attemptId,
  title,
  onResolved,
  onLeave,
}: GradingPendingCardProps) {
  const { t } = useTranslation();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const MAX_POLLS = 24;
    let pollCount = 0;

    const getDelayMs = (attempt: number) => {
      if (attempt <= 3) return 2500;
      if (attempt <= 8) return 4000;
      return 6000;
    };

    const scheduleNext = () => {
      if (!active || pollCount >= MAX_POLLS) return;
      timeoutId = setTimeout(() => {
        if (!active) return;
        if (typeof document !== "undefined" && document.hidden) {
          scheduleNext();
          return;
        }
        void pollOnce();
      }, getDelayMs(pollCount));
    };

    const pollOnce = async () => {
      pollCount += 1;
      try {
        const res = await fetch(`/api/tests/attempts/${encodeURIComponent(attemptId)}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok) {
          scheduleNext();
          return;
        }
        const data = (await res.json()) as ResolvedAttemptPayload;
        if (!active) return;

        if (data.status === "COMPLETED") {
          onResolved(data);
          return;
        }
        if (data.status === "FAILED") {
          setFailed(true);
          onResolved(data);
          return;
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return;
        }
      }
      scheduleNext();
    };

    void pollOnce();

    return () => {
      active = false;
      controller.abort();
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [attemptId, onResolved]);

  return (
    <Card className="border-blue-500/30 bg-card rounded-2xl shadow-md font-outfit">
      <CardContent className="p-8 sm:p-10 flex flex-col items-center text-center space-y-5 max-w-xl mx-auto">
        {failed ? (
          <div className="size-12 rounded-2xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
            <AlertCircle className="size-6" />
          </div>
        ) : (
          <div className="size-12 rounded-2xl bg-blue-500/15 text-blue-500 flex items-center justify-center">
            <Loader2 className="size-6 animate-spin" />
          </div>
        )}

        <div className="space-y-2">
          {title && (
            <div className="text-xs font-bold text-blue-600 dark:text-blue-400">
              {title}
            </div>
          )}
          <h3 className="text-lg sm:text-xl font-extrabold text-foreground">
            {failed ? t("common.error") : t("tests.gradingBgTitle")}
          </h3>
          <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
            {failed ? t("tests.gradingFailedDesc") : t("tests.gradingBgDesc")}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          onClick={onLeave}
          className="h-10 px-5 text-xs font-semibold gap-2 rounded-xl cursor-pointer"
        >
          <Clock className="size-3.5" />
          <span>{t("tests.gradingBgLeaveBtn")}</span>
        </Button>
      </CardContent>
    </Card>
  );
}
