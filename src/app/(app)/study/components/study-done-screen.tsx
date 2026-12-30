"use client";

import { useRouter } from "next/navigation";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { CheckCircle2, RotateCcw, Clock, Target, Sparkles, Volume2, Clapperboard } from "lucide-react";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { formatSessionDuration } from "@/lib/study-utils";
import type { StudyCard } from "@/hooks/use-study-session";

interface StudyDoneScreenProps {
  cardsCount: number;
  successRate: number;
  sessionElapsedSeconds?: number;
  sessionXpEarned?: number;
  missedCards?: StudyCard[];
  onReviewMissed?: () => void;
  onStudyAgain: () => void;
}

export function StudyDoneScreen({
  cardsCount,
  successRate,
  sessionElapsedSeconds = 0,
  sessionXpEarned = 0,
  missedCards = [],
  onReviewMissed,
  onStudyAgain,
}: StudyDoneScreenProps) {
  const router = useRouter();
  const { t, isRTL } = useTranslation();

  return (
    <div className="max-w-2xl mx-auto space-y-6 pt-6 font-outfit">
      {/* Header & Trophy */}
      <div className="text-center space-y-3">
        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/15 flex items-center justify-center border border-emerald-500/30">
          <CheckCircle2 className="size-8 text-emerald-500" />
        </div>
        <h2 className="text-2xl font-extrabold text-foreground">{t("study.complete")}</h2>
        <p className="text-sm text-muted-foreground">
          {isRTL
            ? `عدد البطاقات التي راجعتها ${cardsCount}، بنسبة دقة ${successRate}%.`
            : `Reviewed ${cardsCount} ${cardsCount === 1 ? "card" : "cards"} with ${successRate}% accuracy.`}
        </p>
      </div>

      {/* Summary KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="border-border/60 bg-card/60">
          <CardContent className="p-4 text-center space-y-1">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold block">
              {t("study.cardsReviewedLabel")}
            </span>
            <span className="text-2xl font-black text-foreground">{cardsCount}</span>
          </CardContent>
        </Card>
        <Card className="border-border/60 bg-card/60">
          <CardContent className="p-4 text-center space-y-1">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center justify-center gap-1">
              <Target className="size-3 text-emerald-500" />
              {t("study.accuracy")}
            </span>
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {successRate}%
            </span>
          </CardContent>
        </Card>
        <Card className="border-border/60 bg-card/60">
          <CardContent className="p-4 text-center space-y-1">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center justify-center gap-1">
              <Clock className="size-3 text-blue-500" />
              {t("study.timeSpent")}
            </span>
            <span className="text-2xl font-black text-foreground">
              {formatSessionDuration(sessionElapsedSeconds)}
            </span>
          </CardContent>
        </Card>
        <Card className="border-border/60 bg-card/60">
          <CardContent className="p-4 text-center space-y-1">
            <span className="text-[11px] uppercase tracking-wider text-muted-foreground font-semibold flex items-center justify-center gap-1">
              <Sparkles className="size-3 text-amber-500" />
              {t("study.xpEarned")}
            </span>
            <span className="text-2xl font-black text-amber-600 dark:text-amber-400">
              +{sessionXpEarned}
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Missed / Hard Words Breakdown */}
      <Card className="border-border/70 bg-card/70">
        <CardContent className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground">
              {t("study.missedWordsTitle")}
            </h3>
            <span className="text-xs font-semibold text-muted-foreground">
              {missedCards.length}
            </span>
          </div>

          {missedCards.length === 0 ? (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium py-2">
              {t("study.noMissedWords")}
            </p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {missedCards.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-border/50 bg-muted/25"
                >
                  <div className="min-w-0 flex-1 text-left" dir="ltr">
                    <div className="font-bold text-sm text-foreground truncate">{c.chunk}</div>
                    <div className="text-xs text-muted-foreground truncate">{c.meaning}</div>
                  </div>
                  <ListenAccentButton
                    text={c.chunk}
                    size="icon"
                    variant="ghost"
                    ariaLabel={t("study.listen")}
                    className="size-8 shrink-0 text-muted-foreground hover:text-foreground cursor-pointer"
                  >
                    <Volume2 className="size-4" />
                  </ListenAccentButton>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex flex-wrap gap-3 justify-center">
        {missedCards.length > 0 && onReviewMissed && (
          <Button
            onClick={onReviewMissed}
            className="bg-amber-600 hover:bg-amber-500 text-white font-semibold cursor-pointer"
          >
            <RotateCcw className="mr-2 size-4" />
            {t("study.reviewMissedBtn", { count: missedCards.length })}
          </Button>
        )}
        <Button
          onClick={onStudyAgain}
          className="bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-semibold cursor-pointer"
        >
          <RotateCcw className="mr-2 size-4" /> {t("study.studyAgain")}
        </Button>
        <Button
          variant="outline"
          onClick={() => router.push("/practice/shadowing")}
          className="cursor-pointer"
        >
          <Clapperboard className="mr-2 size-4" /> {t("study.goToPracticeBtn")}
        </Button>
        <Button
          variant="ghost"
          onClick={() => router.push("/")}
          className="cursor-pointer"
        >
          {t("study.backDashboard")}
        </Button>
      </div>
    </div>
  );
}
