"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Zap } from "lucide-react";
import { toast } from "sonner";
import {
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENT_CATEGORY_ORDER,
  ACHIEVEMENT_TIER_LABELS,
  ACHIEVEMENT_TIER_ORDER,
  getAchievementDef,
  type AchievementCategory,
  type AchievementTier,
} from "@/data/achievements-catalog";
import { AchievementBadge } from "@/components/shared/achievement-badge";
import { FilterBar, type FilterGroup } from "@/components/shared/filter-bar";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { WeeklyChallengesSnapshot } from "@/lib/weekly-challenges";
import type { LevelHubAchievement } from "./level-hub-client";

export interface AchievementsPanelProps {
  achievements: LevelHubAchievement[];
  weeklyChallenges?: WeeklyChallengesSnapshot;
  isRTL: boolean;
  emptyLabel: string;
}

type CategoryFilter = "all" | AchievementCategory;
type StatusFilter = "all" | "unlocked" | "locked";

const INITIAL_VISIBLE = 9;

const TIER_PILL_STYLES: Record<AchievementTier, string> = {
  bronze:
    "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  silver:
    "border-slate-400/40 bg-slate-500/10 text-slate-700 dark:text-slate-300",
  gold:
    "border-yellow-500/40 bg-yellow-500/15 text-yellow-800 dark:text-yellow-300",
  diamond:
    "border-cyan-500/40 bg-blue-500/10 text-blue-700 dark:text-cyan-300",
};

const SECRET_PILL_STYLE =
  "border-sky-500/40 bg-sky-500/15 text-sky-700 dark:text-sky-300";

interface EnrichedAchievement {
  ach: LevelHubAchievement;
  category: AchievementCategory;
  tier: AchievementTier;
  tierRank: number;
  isSecret: boolean;
}

export function AchievementsPanel({
  achievements,
  weeklyChallenges,
  isRTL,
  emptyLabel,
}: AchievementsPanelProps) {
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [showAll, setShowAll] = useState(false);
  const [claimedIds, setClaimedIds] = useState<Set<string>>(() => new Set());
  const [claimingId, setClaimingId] = useState<string | null>(null);

  const enriched = useMemo<EnrichedAchievement[]>(
    () =>
      achievements.map((ach) => {
        const def = getAchievementDef(ach.key);
        const cat: AchievementCategory = def?.category ?? "mastery";
        const tier: AchievementTier = def?.tier ?? "bronze";
        return {
          ach,
          category: cat,
          tier,
          tierRank: ACHIEVEMENT_TIER_ORDER.indexOf(tier),
          isSecret: Boolean(def?.secret),
        };
      }),
    [achievements]
  );

  const unlockedCount = useMemo(
    () => achievements.reduce((acc, a) => acc + (a.isUnlocked ? 1 : 0), 0),
    [achievements]
  );
  const totalCount = achievements.length;
  const pct = totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  const categoryCounts = useMemo(() => {
    const counts = new Map<AchievementCategory, { unlocked: number; total: number }>();
    for (const item of enriched) {
      const current = counts.get(item.category) ?? { unlocked: 0, total: 0 };
      current.total += 1;
      if (item.ach.isUnlocked) current.unlocked += 1;
      counts.set(item.category, current);
    }
    return ACHIEVEMENT_CATEGORY_ORDER.filter((cat) => counts.has(cat)).map((cat) => ({
      category: cat,
      ...counts.get(cat)!,
    }));
  }, [enriched]);

  const filtered = useMemo(() => {
    return enriched
      .filter((item) => {
        if (category !== "all" && item.category !== category) return false;
        if (statusFilter === "unlocked" && !item.ach.isUnlocked) return false;
        if (statusFilter === "locked" && item.ach.isUnlocked) return false;
        return true;
      })
      .sort((a, b) => {
        const unlockDiff = Number(b.ach.isUnlocked) - Number(a.ach.isUnlocked);
        if (unlockDiff !== 0) return unlockDiff;
        if (a.tierRank !== b.tierRank) return a.tierRank - b.tierRank;
        return a.ach.targetValue - b.ach.targetValue;
      });
  }, [enriched, category, statusFilter]);

  const filterGroups = useMemo<FilterGroup[]>(
    () => [
      {
        id: "status",
        label: isRTL ? "الحالة" : "Status",
        value: statusFilter,
        defaultValue: "all",
        onChange: (value) => {
          setStatusFilter(value as StatusFilter);
          setShowAll(false);
        },
        options: [
          { value: "all", label: isRTL ? "الكل" : "All", count: totalCount },
          {
            value: "unlocked",
            label: isRTL ? "المفتوحة" : "Unlocked",
            count: unlockedCount,
          },
          {
            value: "locked",
            label: isRTL ? "المقفولة" : "Locked",
            count: totalCount - unlockedCount,
          },
        ],
      },
      {
        id: "category",
        label: isRTL ? "التصنيف" : "Category",
        value: category,
        defaultValue: "all",
        onChange: (value) => {
          setCategory(value as CategoryFilter);
          setShowAll(false);
        },
        options: [
          { value: "all", label: isRTL ? "الكل" : "All", count: totalCount },
          ...categoryCounts.map(({ category: cat, total }) => ({
            value: cat,
            label: isRTL
              ? ACHIEVEMENT_CATEGORY_LABELS[cat].ar
              : ACHIEVEMENT_CATEGORY_LABELS[cat].en,
            count: total,
          })),
        ],
      },
    ],
    [isRTL, statusFilter, totalCount, unlockedCount, category, categoryCounts]
  );

  const handleClaim = async (challengeId: string, fallbackXp: number) => {
    if (claimingId) return;
    setClaimingId(challengeId);
    try {
      const res = await fetch("/api/challenges/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId }),
      });
      const data = (await res.json().catch(() => null)) as
        | { success?: boolean; xpAwarded?: number; alreadyClaimed?: boolean; error?: string }
        | null;

      if (!res.ok || !data?.success) {
        toast.error(
          data?.error ||
            (isRTL ? "تعذّر استلام المكافأة الآن." : "Could not claim reward right now.")
        );
        return;
      }

      setClaimedIds((prev) => {
        const next = new Set(prev);
        next.add(challengeId);
        return next;
      });

      if (!data.alreadyClaimed) {
        const awarded = data.xpAwarded && data.xpAwarded > 0 ? data.xpAwarded : fallbackXp;
        toast.success(
          isRTL ? `تم استلام +${awarded} XP!` : `Claimed +${awarded} XP!`
        );
      }
    } catch {
      toast.error(
        isRTL ? "حدث خطأ في الاتصال. حاول مرة أخرى." : "Network error. Please try again."
      );
    } finally {
      setClaimingId(null);
    }
  };

  if (achievements.length === 0) {
    return (
      <Card className="border border-border/60 bg-card rounded-2xl">
        <CardContent className="p-6 text-center text-xs text-muted-foreground">
          {emptyLabel}
        </CardContent>
      </Card>
    );
  }

  const visible = showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE);
  const hasMore = filtered.length > INITIAL_VISIBLE;

  const weeklyItems = weeklyChallenges?.items ?? [];
  const weeklyCompletedCount = weeklyItems.filter((item) => item.completed).length;

  return (
    <Card className="border border-border/60 bg-card rounded-2xl">
      <CardContent className="p-4 space-y-3">
        {/* Compact Weekly Challenges */}
        {weeklyChallenges && weeklyItems.length > 0 && (
          <section
            aria-label={isRTL ? "تحديات الأسبوع" : "Weekly Challenges"}
            className="border-b border-border/50 pb-3 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Zap className="size-3.5 text-amber-500 shrink-0 fill-amber-500/20" aria-hidden="true" />
                <span className="text-xs font-bold text-foreground">
                  {isRTL ? "تحديات الأسبوع" : "Weekly Challenges"}
                </span>
                <span className="rounded-full border border-border/60 bg-muted/40 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground tabular-nums">
                  {isRTL
                    ? `متبقي ${weeklyChallenges.daysRemaining} أيام`
                    : `${weeklyChallenges.daysRemaining}d left`}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                {weeklyCompletedCount}/{weeklyItems.length}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              {weeklyItems.map((item) => {
                const isClaimed = item.claimed || claimedIds.has(item.id);
                const isClaiming = claimingId === item.id;
                const clamped = Math.min(item.current, item.target);
                const itemPct = item.target > 0 ? Math.round((clamped / item.target) * 100) : 0;
                const title = isRTL ? item.titleAr : item.titleEn;

                return (
                  <div
                    key={item.id}
                    className={cn(
                      "flex flex-col justify-between gap-2 rounded-xl border px-3 py-2.5 min-w-0",
                      item.completed
                        ? "border-amber-500/35 bg-amber-500/5"
                        : "border-border/50 bg-muted/20"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <span className="text-xs font-semibold text-foreground truncate">
                        {title}
                      </span>
                      <span className="shrink-0 rounded-full border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                        +{item.xpReward} XP
                      </span>
                    </div>

                    {isClaimed ? (
                      <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="size-3.5 shrink-0" aria-hidden="true" />
                        <span>{isRTL ? "تم الاستلام" : "Claimed"}</span>
                      </div>
                    ) : item.completed ? (
                      <button
                        type="button"
                        disabled={isClaiming}
                        onClick={() => handleClaim(item.id, item.xpReward)}
                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 px-2.5 py-1 text-[11px] font-bold text-slate-950 transition-colors cursor-pointer"
                      >
                        <Zap className="size-3 shrink-0 fill-current" aria-hidden="true" />
                        <span>
                          {isClaiming
                            ? isRTL
                              ? "جارٍ الاستلام..."
                              : "Claiming..."
                            : isRTL
                              ? `استلم +${item.xpReward} XP`
                              : `Claim +${item.xpReward} XP`}
                        </span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Progress value={itemPct} className="h-1.5 flex-1" />
                        <span className="text-[10px] font-semibold text-muted-foreground tabular-nums shrink-0">
                          {clamped}/{item.target}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        <FilterBar
          groups={filterGroups}
          resultsCount={filtered.length}
          dialogTitle={isRTL ? "تصفية الإنجازات" : "Filter Achievements"}
          onResetAll={() => {
            setCategory("all");
            setStatusFilter("all");
            setShowAll(false);
          }}
          trailing={
            <div className="flex items-center gap-2.5 w-full sm:w-auto justify-between sm:justify-end">
              <span className="text-xs font-bold text-foreground whitespace-nowrap tabular-nums">
                {unlockedCount} / {totalCount}{" "}
                <span className="font-medium text-muted-foreground">
                  {isRTL ? "مفتوح" : "unlocked"}
                </span>
              </span>
              <Progress
                value={pct}
                className="h-1.5 flex-1 sm:flex-none sm:w-28"
              />
              <span className="text-[11px] font-semibold text-muted-foreground tabular-nums">
                {pct}%
              </span>
            </div>
          }
        />

        {/* Unified compact horizontal grid */}
        {visible.length === 0 ? (
          <p className="py-4 text-center text-xs text-muted-foreground">
            {isRTL
              ? "لا توجد إنجازات في هذا التصنيف بعد."
              : "No achievements match this filter yet."}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {visible.map(({ ach, tier, isSecret }) => {
              const def = getAchievementDef(ach.key);
              const isSecretLocked = isSecret && !ach.isUnlocked;
              const achName = isSecretLocked
                ? "???"
                : isRTL
                  ? ach.nameAr
                  : ach.nameEn;
              const achDesc = isSecretLocked
                ? (isRTL ? def?.hintAr : def?.hintEn) ??
                  (isRTL ? "إنجاز سري مخفي..." : "Hidden secret achievement...")
                : isRTL
                  ? ach.descriptionAr
                  : ach.descriptionEn;
              const tierLabel = isRTL
                ? ACHIEVEMENT_TIER_LABELS[tier].ar
                : ACHIEVEMENT_TIER_LABELS[tier].en;
              const showProgress =
                !ach.isUnlocked &&
                !isSecretLocked &&
                typeof ach.currentValue === "number" &&
                ach.targetValue > 0;
              const clampedValue = showProgress
                ? Math.min(Math.max(0, ach.currentValue!), ach.targetValue)
                : 0;
              const progressPct = showProgress
                ? Math.round((clampedValue / ach.targetValue) * 100)
                : 0;

              return (
                <div
                  key={ach.id}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border px-3 py-2 text-start transition-colors min-w-0",
                    ach.isUnlocked
                      ? "border-border/70 bg-muted/25 hover:bg-muted/40"
                      : isSecretLocked
                        ? "border-sky-500/25 bg-sky-500/5"
                        : "border-border/40 bg-muted/10 opacity-85"
                  )}
                >
                  <AchievementBadge
                    achievementKey={ach.key}
                    fallbackIcon={ach.icon}
                    unlocked={ach.isUnlocked}
                    secret={isSecret}
                    size="sm"
                    className="size-10 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className={cn(
                          "text-xs font-bold truncate",
                          ach.isUnlocked
                            ? "text-foreground"
                            : isSecretLocked
                              ? "text-sky-700 dark:text-sky-300"
                              : "text-muted-foreground"
                        )}
                      >
                        {achName}
                      </span>
                      {isSecretLocked ? (
                        <span
                          className={cn(
                            "shrink-0 text-[9px] font-semibold px-1.5 py-0.5 rounded-full border leading-none",
                            SECRET_PILL_STYLE
                          )}
                        >
                          {isRTL ? "سري" : "Secret"}
                        </span>
                      ) : (
                        <>
                          <span
                            className={cn(
                              "shrink-0 text-[9px] font-semibold px-1.5 py-0.5 rounded-full border leading-none",
                              ach.isUnlocked
                                ? TIER_PILL_STYLES[tier]
                                : "border-border/50 bg-muted/40 text-muted-foreground/80"
                            )}
                          >
                            {tierLabel}
                          </span>
                          {isSecret && ach.isUnlocked && (
                            <span
                              className={cn(
                                "shrink-0 text-[9px] font-semibold px-1.5 py-0.5 rounded-full border leading-none",
                                SECRET_PILL_STYLE
                              )}
                            >
                              {isRTL ? "سري" : "Secret"}
                            </span>
                          )}
                        </>
                      )}
                    </div>
                    <p
                      title={achDesc}
                      className="text-[11px] text-muted-foreground truncate mt-0.5"
                    >
                      {achDesc}
                    </p>
                    {showProgress && (
                      <div className="mt-1.5 flex items-center gap-2">
                        <Progress value={progressPct} className="h-1 flex-1" />
                        <span className="text-[10px] font-semibold text-muted-foreground tabular-nums shrink-0">
                          {clampedValue}/{ach.targetValue}
                        </span>
                      </div>
                    )}
                  </div>
                  {ach.isUnlocked && (
                    <CheckCircle2
                      className="size-3.5 text-emerald-500 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Show all / Show less toggle */}
        {hasMore && (
          <div className="flex justify-center pt-0.5">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-full border border-border/60 bg-muted/30 px-3 py-1 text-[11px] font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground cursor-pointer"
            >
              {showAll ? (
                <>
                  <span>{isRTL ? "عرض أقل" : "Show less"}</span>
                  <ChevronUp className="size-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  <span>
                    {isRTL
                      ? `عرض الكل (${filtered.length})`
                      : `Show all (${filtered.length})`}
                  </span>
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
