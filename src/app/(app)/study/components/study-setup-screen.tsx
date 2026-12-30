"use client";

import { useRouter } from "next/navigation";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { GraduationCap, Folder, Layers, Hash, Flame, Sparkles } from "lucide-react";
import type { ReviewMethod, StudyMode, StudySessionConfig } from "@/types";

interface CategoryInfo {
  name: string;
  total: number;
  due: number;
}

interface StudySetupScreenProps {
  categories: CategoryInfo[];
  config: StudySessionConfig;
  setConfig: React.Dispatch<React.SetStateAction<StudySessionConfig>>;
  totalCards: number;
  dueCards: number;
  rescueCards?: number;
  isLoading: boolean;
  onStartSession: (modeOverride?: StudyMode) => void;
}

export function StudySetupScreen({
  categories,
  config,
  setConfig,
  totalCards,
  dueCards,
  rescueCards = 0,
  isLoading,
  onStartSession,
}: StudySetupScreenProps) {
  const router = useRouter();
  const { t, isRTL } = useTranslation();

  const selectedCategoryInfo =
    config.category === "All"
      ? { total: totalCards, due: dueCards }
      : categories.find((c) => c.name === config.category) ?? { total: 0, due: 0 };
  const activeReviewMethod: ReviewMethod = config.reviewMethod ?? "flashcard";
  const sessionLimit = config.sessionLimit ?? 20;
  const hasNoDueCards = selectedCategoryInfo.due === 0 && selectedCategoryInfo.total > 0;
  const rawPoolCount = hasNoDueCards ? selectedCategoryInfo.total : selectedCategoryInfo.due;
  const estimatedCount =
    sessionLimit > 0 && rawPoolCount > 0 ? Math.min(rawPoolCount, sessionLimit) : rawPoolCount;

  const reviewMethods: Array<{ value: ReviewMethod; labelKey: string }> = [
    { value: "flashcard", labelKey: "study.methodFlashcard" },
    { value: "dictation", labelKey: "study.methodDictation" },
    { value: "meaning_to_word", labelKey: "study.methodMeaningToWord" },
    { value: "mix", labelKey: "study.methodMix" },
  ];

  return (
    <div className="space-y-6 max-w-4xl mx-auto font-outfit">
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-extrabold font-outfit text-foreground tracking-tight">
          {t("study.title")}
        </h1>
        <p className="text-muted-foreground text-sm font-outfit">
          {isRTL 
            ? "اختر تصنيفاً وقم بتصفية البطاقات لبدء جلسة التعلم الخاصة بك."
            : "Choose a category and filter cards to start your learning session."}
        </p>
      </div>

      <Card className="border border-border/70 bg-card/60 backdrop-blur-md shadow-sm">
        <CardContent className="pt-6 space-y-6">
          
          {/* Category visual grid selection */}
          <div className="space-y-3">
            <Label className="text-xs font-bold text-muted-foreground/80 uppercase tracking-wider">
              {t("study.category")}
            </Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {/* All Categories Card */}
              <button
                type="button"
                onClick={() => setConfig((c) => ({ ...c, category: "All" }))}
                className={`relative flex flex-col justify-between p-4 rounded-xl border transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] ${
                  isRTL ? "text-right" : "text-left"
                } ${
                  config.category === "All"
                    ? "bg-primary/10 border-primary/50 shadow-sm shadow-primary/10 ring-1 ring-primary/30"
                    : "bg-card/40 border-border/60 hover:bg-card/70 hover:border-muted-foreground/30"
                }`}
              >
                <div className="flex items-center justify-between w-full mb-3">
                  <span className="font-bold text-foreground text-sm">
                    {t("study.allCategories")}
                  </span>
                  <Layers className={`size-4 ${config.category === "All" ? "text-blue-600 dark:text-blue-400" : "text-muted-foreground"}`} />
                </div>
                <div className="flex items-center gap-2 mt-auto">
                  {dueCards > 0 ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20 animate-pulse">
                      {isRTL ? `مستحق: ${dueCards}` : `${dueCards} due`}
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      {isRTL ? "مستحق: 0" : "0 due"}
                    </span>
                  )}
                  <span className="text-[10px] font-medium text-muted-foreground/80">
                    {isRTL ? `إجمالي: ${totalCards}` : `${totalCards} total`}
                  </span>
                </div>
              </button>

              {/* Individual Categories Cards */}
              {categories.map((cat) => {
                const isSelected = config.category === cat.name;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => setConfig((c) => ({ ...c, category: cat.name }))}
                    className={`relative flex flex-col justify-between p-4 rounded-xl border transition-all duration-300 hover:scale-[1.02] active:scale-[0.98] ${
                      isRTL ? "text-right" : "text-left"
                    } ${
                      isSelected
                        ? "bg-primary/10 border-primary/50 shadow-sm shadow-primary/10 ring-1 ring-primary/30"
                        : "bg-card/40 border-border/60 hover:bg-card/70 hover:border-muted-foreground/30"
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-3">
                      <span className="font-bold text-foreground text-sm truncate max-w-[85%]">
                        {cat.name}
                      </span>
                      <Folder className={`size-4 ${isSelected ? "text-blue-600 dark:text-blue-400" : "text-muted-foreground"}`} />
                    </div>
                    <div className="flex items-center gap-2 mt-auto">
                      {cat.due > 0 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-500/10 text-amber-500 border border-amber-500/20 animate-pulse">
                          {isRTL ? `مستحق: ${cat.due}` : `${cat.due} due`}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          {isRTL ? "مستحق: 0" : "0 due"}
                        </span>
                      )}
                      <span className="text-[10px] font-medium text-muted-foreground/80">
                        {isRTL ? `إجمالي: ${cat.total}` : `${cat.total} total`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Study Options Wrapper */}
          <div className="space-y-4">
            {/* Unified Review Method Selector */}
            <div className="space-y-2 pt-2">
              <Label className="text-xs font-bold text-muted-foreground/80 uppercase tracking-wider">
                {t("study.reviewMethod")}
              </Label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-1.5 bg-muted/40 border border-border/40 rounded-xl">
                {reviewMethods.map(({ value, labelKey }) => {
                  const isSelected = activeReviewMethod === value;
                  return (
                    <button
                      key={value}
                      type="button"
                      onClick={() =>
                        setConfig((c) => ({ ...c, reviewMethod: value }))
                      }
                      className={`min-h-11 py-2 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 ${
                        isSelected
                          ? "bg-background text-foreground shadow-sm border border-border/50"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {value === "mix" && <Sparkles className="size-3.5 text-blue-500 shrink-0" />}
                      <span>{t(labelKey)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Session Size */}
            <div className="space-y-2 pt-2 max-w-md">
              <Label className="text-xs font-bold text-muted-foreground/80 uppercase tracking-wider flex items-center gap-1.5">
                <Hash className="size-3.5" />
                {t("study.sessionSizeLabel")}
              </Label>
              <div className="grid grid-cols-4 gap-1.5 p-1 bg-muted/40 border border-border/40 rounded-xl">
                {[10, 20, 50, 0].map((size) => {
                  const active = (config.sessionLimit ?? 20) === size;
                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setConfig((c) => ({ ...c, sessionLimit: size }))}
                      className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all duration-200 cursor-pointer ${
                        active
                          ? "bg-background text-foreground shadow-sm border border-border/50"
                          : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {size === 0 ? t("study.limitAll") : size}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Standalone Difficult Cards Rescue & No-Due Safety Notice */}
            {(rescueCards > 0 || hasNoDueCards) && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                {hasNoDueCards && (
                  <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                    {t("study.noDueHint")}
                  </p>
                )}
                {rescueCards > 0 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isLoading}
                    onClick={() => onStartSession("rescue")}
                    className="h-9 rounded-xl border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold gap-1.5 cursor-pointer"
                  >
                    <Flame className="size-3.5 text-amber-500" />
                    <span>{t("study.reviewRescueBtn", { count: rescueCards })}</span>
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border/40">
            <Button
              variant="outline"
              onClick={() => router.push("/")}
              className="w-full sm:w-1/3 min-h-11 border-border/60 bg-card/20 hover:bg-card/40"
            >
              {t("common.cancel")}
            </Button>
            <Button
              onClick={() => onStartSession(hasNoDueCards ? "all" : "due")}
              disabled={isLoading}
              className="w-full sm:w-2/3 min-h-11 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-medium shadow-md shadow-blue-600/20 transition-all duration-300 cursor-pointer"
            >
              <GraduationCap className="mr-2 size-4" />
              {isLoading
                ? t("common.loading")
                : hasNoDueCards
                  ? estimatedCount > 0
                    ? `${t("study.freePracticeBtn")} (${estimatedCount})`
                    : t("study.freePracticeBtn")
                  : estimatedCount > 0
                    ? `${t("study.startSession")} (${estimatedCount})`
                    : t("study.startSession")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
