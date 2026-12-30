"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  BookOpen,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  History,
  Info,
  Loader2,
  Lock,
  MicOff,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import type { ClientPlacementTestPaper } from "@/data/placement-types";
import type {
  ComprehensiveExaminerReport,
  PlacementCooldownStatus,
} from "@/lib/placement-scoring";
import type {
  ClientTrackExamPaper,
  TrackCooldownStatus,
} from "@/lib/track-exam-engine";
import type { TrackExamMeta } from "@/lib/track-exam-loader";
import { useTranslation } from "@/hooks/use-translation";
import { trackEvent } from "@/lib/analytics";
import {
  getActiveLevelClient,
  isLevelUnlocked,
  resolveActiveCurriculumLevel,
  setActiveLevelClient,
  setUnlockedLevelClient,
} from "@/lib/active-level";
import { normalizeLegacyLevel } from "@/lib/legacy-level";
import { GUEST_PLACEMENT_STORAGE_KEY } from "@/lib/share-utils";
import { ShareButton } from "@/components/shared/share-button";
import { useAuthModal } from "@/components/shared/auth-modal-context";
import {
  CEFR_STYLES,
  CefrBadge,
  getLevelStageLabel,
} from "@/components/shared/cefr-badge";
import { PlacementTestRunner } from "@/components/tests/placement-test-runner";
import {
  PlacementResultReport,
  type PlacementResultData,
} from "@/components/tests/placement-result-report";
import { TrackExamRunner } from "@/components/tests/track-exam-runner";
import { WeeklyExamRunner } from "@/components/tests/weekly-exam-runner";
import {
  formatCooldownParts,
  type ActiveWeeklyExamSessionPayload,
  type WeeklyExamAttemptSummary,
  type WeeklyExamStatusPayload,
} from "@/lib/weekly-exam-types";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface TrackAttemptSummary {
  latestAttemptId: string;
  latestCompletedAttemptId: string | null;
  latestStatus: "GRADING" | "COMPLETED" | "FAILED";
  bestScore: number;
  passed: boolean;
  attemptsCount: number;
  lastAttemptAt: string;
  cooldown: TrackCooldownStatus;
}

export interface SerializedTestAttempt {
  id: string;
  status: "GRADING" | "COMPLETED" | "FAILED";
  cefrLevel: string | null;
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
  writingFeedback?: {
    strengthEn?: string;
    strengthAr?: string;
    improveEn?: string;
    improveAr?: string;
    usedFallback?: boolean;
  } | null;
  examinerReport?: ComprehensiveExaminerReport | null;
  xpAwarded: number;
  createdAt: string;
}

interface ActiveTrackExamSession {
  track: TrackExamMeta;
  seed: string;
  signature: string;
  paper: ClientTrackExamPaper;
}

export type TestsHubTab = "weekly-ai" | "placement" | "books" | "specialized";

interface StoredGuestPlacement {
  placementResult: PlacementResultData;
  guestClaimToken: string;
  savedAt: string;
}

const GUEST_RESULT_TTL_MS = 24 * 60 * 60 * 1000;

interface TestsClientProps {
  isGuest: boolean;
  initialCefrLevel: string | null;
  initialCefrUpdatedAt: string | null;
  initialCooldown: PlacementCooldownStatus;
  initialAttempts: SerializedTestAttempt[];
  trackMetas: TrackExamMeta[];
  initialTrackSummaries: Record<string, TrackAttemptSummary>;
  initialSelectedTrack?: string | null;
  initialTab?: TestsHubTab | null;
  initialWeeklyStatus?: WeeklyExamStatusPayload | null;
  initialWeeklyAttempts?: WeeklyExamAttemptSummary[];
  serverNowIso?: string;
}

export function TestsClient({
  isGuest,
  initialCefrLevel,
  initialCooldown,
  initialAttempts,
  trackMetas,
  initialTrackSummaries,
  initialSelectedTrack = null,
  initialTab = null,
  initialWeeklyStatus = null,
  initialWeeklyAttempts = [],
  serverNowIso,
}: TestsClientProps) {
  const { t, isRTL } = useTranslation();
  const { openModal } = useAuthModal();
  const router = useRouter();

  const essentialBooks = trackMetas.filter((m) => m.testType === "JOURNEY_BOOK");
  const specializedTracks = trackMetas.filter(
    (m) => m.testType === "SPECIALIZED_TRACK"
  );

  const trackTab: TestsHubTab | null = initialSelectedTrack
    ? essentialBooks.some((b) => b.trackKey === initialSelectedTrack)
      ? "books"
      : specializedTracks.some((s) => s.trackKey === initialSelectedTrack)
      ? "specialized"
      : null
    : null;

  const defaultTab: TestsHubTab =
    initialTab ?? trackTab ?? (!isGuest ? "weekly-ai" : "placement");

  const [activeTab, setActiveTab] = useState<TestsHubTab>(defaultTab);
  const [cefrLevel] = useState<string | null>(initialCefrLevel);
  const [cooldown, setCooldown] = useState<PlacementCooldownStatus>(initialCooldown);
  const [attempts] = useState<SerializedTestAttempt[]>(initialAttempts);
  const [trackSummaries, setTrackSummaries] =
    useState<Record<string, TrackAttemptSummary>>(initialTrackSummaries);
  const [weeklyStatus, setWeeklyStatus] =
    useState<WeeklyExamStatusPayload | null>(initialWeeklyStatus);
  const [weeklyAttempts] = useState<WeeklyExamAttemptSummary[]>(
    initialWeeklyAttempts
  );

  // Active exam runners (rendered inside distraction-free Full-Focus Overlay)
  const [activePaper, setActivePaper] = useState<ClientPlacementTestPaper | null>(
    null
  );
  const [isLoadingPaper, setIsLoadingPaper] = useState(false);

  const [activeTrackExam, setActiveTrackExam] =
    useState<ActiveTrackExamSession | null>(null);
  const [loadingTrackKey, setLoadingTrackKey] = useState<string | null>(null);

  const [activeWeeklyExam, setActiveWeeklyExam] =
    useState<ActiveWeeklyExamSessionPayload | null>(null);
  const [isLoadingWeekly, setIsLoadingWeekly] = useState(false);
  const [guestPlacement, setGuestPlacement] =
    useState<StoredGuestPlacement | null>(null);

  const isOverlayActive = Boolean(
    activeWeeklyExam || activePaper || activeTrackExam
  );

  useEffect(() => {
    if (!isOverlayActive) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOverlayActive]);

  useEffect(() => {
    if (isGuest || !initialCefrLevel) return;
    const resolved = resolveActiveCurriculumLevel(initialCefrLevel);
    if (!resolved) return;
    setUnlockedLevelClient(resolved);
    const currentActive = getActiveLevelClient();
    if (!currentActive || !isLevelUnlocked(currentActive, resolved)) {
      setActiveLevelClient(resolved);
    }
  }, [isGuest, initialCefrLevel]);

  useEffect(() => {
    if (!isGuest) return;
    const timer = setTimeout(() => {
      try {
        const raw = window.localStorage.getItem(GUEST_PLACEMENT_STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw) as Partial<StoredGuestPlacement> | null;
        if (
          !parsed ||
          !parsed.placementResult ||
          typeof parsed.guestClaimToken !== "string" ||
          typeof parsed.savedAt !== "string"
        ) {
          window.localStorage.removeItem(GUEST_PLACEMENT_STORAGE_KEY);
          return;
        }
        const ageMs = Date.now() - new Date(parsed.savedAt).getTime();
        if (!Number.isFinite(ageMs) || ageMs > GUEST_RESULT_TTL_MS) {
          window.localStorage.removeItem(GUEST_PLACEMENT_STORAGE_KEY);
          return;
        }
        setGuestPlacement({
          placementResult: parsed.placementResult,
          guestClaimToken: parsed.guestClaimToken,
          savedAt: parsed.savedAt,
        });
        const placedLevel =
          resolveActiveCurriculumLevel(parsed.placementResult.cefrLevel) ?? "A1";
        setUnlockedLevelClient(placedLevel);
        const currentActive = getActiveLevelClient();
        if (!currentActive || !isLevelUnlocked(currentActive, placedLevel)) {
          setActiveLevelClient(placedLevel);
        }
      } catch {
        // Ignore storage errors
      }
    }, 0);

    return () => clearTimeout(timer);
  }, [isGuest]);

  useEffect(() => {
    const handleClaimed = (event: Event) => {
      const custom = event as CustomEvent<{ attemptId?: string }>;
      setGuestPlacement(null);
      if (custom.detail?.attemptId) {
        router.push(`/tests/report/${encodeURIComponent(custom.detail.attemptId)}`);
      } else {
        router.refresh();
      }
    };

    window.addEventListener("chunkmaster-placement-claimed", handleClaimed);
    return () => {
      window.removeEventListener("chunkmaster-placement-claimed", handleClaimed);
    };
  }, [router]);

  const formatDate = (isoString: string | null | undefined) => {
    if (!isoString) return "";
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(isRTL ? "ar-EG" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  const handleStartPlacement = async () => {
    setIsLoadingPaper(true);
    try {
      const res = await fetch("/api/tests/placement?start=1");
      const data = await res.json().catch(() => ({}));

      if (res.status === 429 && data.cooldown) {
        setCooldown(data.cooldown);
        toast.error(t("tests.cooldownLockedBanner"));
        return;
      }

      if (!res.ok || !data.paper) {
        toast.error(data.error || t("common.actionFailed"));
        return;
      }

      setActiveTrackExam(null);
      setActiveWeeklyExam(null);
      setActivePaper(data.paper);
      trackEvent("placement_test_started", { mode: isGuest ? "guest" : "auth" });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setIsLoadingPaper(false);
    }
  };

  const handleStartTrackExam = async (trackKey: string) => {
    if (isGuest) {
      openModal(t("tests.track.guestGateDesc"));
      return;
    }

    setLoadingTrackKey(trackKey);
    try {
      const res = await fetch(
        `/api/tests/track?trackKey=${encodeURIComponent(trackKey)}`
      );
      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        openModal(t("tests.track.guestGateDesc"));
        return;
      }

      if (res.status === 429 && data.cooldown) {
        setTrackSummaries((prev) =>
          prev[trackKey]
            ? {
                ...prev,
                [trackKey]: { ...prev[trackKey], cooldown: data.cooldown },
              }
            : prev
        );
        toast.error(
          t("tests.retakeUnlocksIn", {
            days: data.cooldown.daysRemaining,
            date: formatDate(data.cooldown.nextAvailableAt),
          })
        );
        return;
      }

      if (!res.ok || !data.paper) {
        toast.error(data.error || t("common.actionFailed"));
        return;
      }

      setActivePaper(null);
      setActiveWeeklyExam(null);
      setActiveTrackExam({
        track: data.track,
        seed: data.seed,
        signature: data.signature,
        paper: data.paper,
      });
      trackEvent("track_exam_started", { trackKey });
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setLoadingTrackKey(null);
    }
  };

  const handleStartOrResumeWeeklyExam = async () => {
    if (isGuest) {
      openModal(t("tests.weekly.guestGateDesc"));
      return;
    }

    if (weeklyStatus?.activeSession) {
      setActivePaper(null);
      setActiveTrackExam(null);
      setActiveWeeklyExam(weeklyStatus.activeSession);
      return;
    }

    setIsLoadingWeekly(true);
    try {
      const res = await fetch("/api/tests/weekly-ai/generate", {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        openModal(t("tests.weekly.guestGateDesc"));
        return;
      }

      if (res.status === 429 && data.cooldown) {
        setWeeklyStatus((prev) =>
          prev
            ? {
                ...prev,
                cooldown: data.cooldown,
                lastAttemptId: data.lastAttemptId ?? prev.lastAttemptId,
                activeSession: null,
              }
            : prev
        );
        toast.error(t("tests.weekly.cooldownTitle"));
        return;
      }

      if (res.status === 400 && data.error === "NO_COMPLETED_ITEMS") {
        toast.error(t("tests.weekly.noCompletedDesc"));
        return;
      }

      if (res.status === 409 && data.error === "GENERATION_IN_PROGRESS") {
        toast.info(t("tests.weekly.generatingLabel"));
        return;
      }

      if (!res.ok || !data.sessionId || !data.paper) {
        toast.error(data.error || t("common.actionFailed"));
        return;
      }

      const nextSession: ActiveWeeklyExamSessionPayload = {
        sessionId: data.sessionId,
        cefrLevel: data.cefrLevel || "A1",
        groundedScope: data.groundedScope || {},
        expiresAt: data.expiresAt,
        paper: data.paper,
      };
      setWeeklyStatus((prev) =>
        prev ? { ...prev, activeSession: nextSession } : prev
      );
      setActivePaper(null);
      setActiveTrackExam(null);
      setActiveWeeklyExam(nextSession);

      if (!data.resumed) {
        trackEvent("weekly_ai_exam_generated", {
          cefrLevel: nextSession.cefrLevel,
        });
      }
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setIsLoadingWeekly(false);
    }
  };

  // Distraction-Free Full-Focus Exam Overlay View
  if (activeWeeklyExam) {
    return (
      <div className="fixed inset-0 z-50 bg-background overflow-y-auto px-4 py-6 sm:px-6 font-outfit">
        <div className="max-w-4xl mx-auto pb-14">
          <WeeklyExamRunner
            sessionId={activeWeeklyExam.sessionId}
            cefrLevel={String(activeWeeklyExam.cefrLevel)}
            paper={activeWeeklyExam.paper}
            onCancel={() => setActiveWeeklyExam(null)}
            onSubmitted={({ attemptId }) => {
              setActiveWeeklyExam(null);
              router.push(`/tests/report/${encodeURIComponent(attemptId)}`);
            }}
          />
        </div>
      </div>
    );
  }

  if (activePaper) {
    return (
      <div className="fixed inset-0 z-50 bg-background overflow-y-auto px-4 py-6 sm:px-6 font-outfit">
        <div className="max-w-4xl mx-auto pb-14">
          <PlacementTestRunner
            paper={activePaper}
            onCancel={() => setActivePaper(null)}
            onSubmitted={(payload) => {
              if (payload.isGuest) {
                trackEvent("placement_test_completed", {
                  mode: "guest",
                  cefrLevel: payload.placementResult.cefrLevel,
                });
                const placedLevel =
                  resolveActiveCurriculumLevel(
                    payload.placementResult.cefrLevel
                  ) ?? "A1";
                setUnlockedLevelClient(placedLevel);
                setActiveLevelClient(placedLevel);
                const stored: StoredGuestPlacement = {
                  placementResult: payload.placementResult,
                  guestClaimToken: payload.guestClaimToken,
                  savedAt: new Date().toISOString(),
                };
                try {
                  window.localStorage.setItem(
                    GUEST_PLACEMENT_STORAGE_KEY,
                    JSON.stringify(stored)
                  );
                } catch {
                  // Ignore storage errors
                }
                setGuestPlacement(stored);
                setActivePaper(null);
                setActiveTab("placement");
                window.scrollTo({ top: 0, behavior: "smooth" });
                return;
              }

              trackEvent("placement_test_completed");
              setActivePaper(null);
              setCooldown(payload.cooldown);
              router.push(`/tests/report/${encodeURIComponent(payload.attemptId)}`);
            }}
          />
        </div>
      </div>
    );
  }

  if (activeTrackExam) {
    return (
      <div className="fixed inset-0 z-50 bg-background overflow-y-auto px-4 py-6 sm:px-6 font-outfit">
        <div className="max-w-4xl mx-auto pb-14">
          <TrackExamRunner
            track={activeTrackExam.track}
            seed={activeTrackExam.seed}
            signature={activeTrackExam.signature}
            paper={activeTrackExam.paper}
            onCancel={() => setActiveTrackExam(null)}
            onSubmitted={({ attemptId }) => {
              trackEvent("track_exam_completed", {
                trackKey: activeTrackExam.track.trackKey,
              });
              setActiveTrackExam(null);
              router.push(`/tests/report/${encodeURIComponent(attemptId)}`);
            }}
          />
        </div>
      </div>
    );
  }

  const latestPlacementAttempt = attempts[0] ?? null;
  const completedPlacementAttempt =
    attempts.find((a) => a.status === "COMPLETED") ?? null;
  const effectiveCefrLevel =
    cefrLevel ??
    (isGuest ? guestPlacement?.placementResult.cefrLevel ?? null : null);
  const normalizedLevel = effectiveCefrLevel
    ? normalizeLegacyLevel(effectiveCefrLevel).toUpperCase()
    : null;
  const levelStage = getLevelStageLabel(normalizedLevel, isRTL);
  const levelStyle = normalizedLevel
    ? CEFR_STYLES[normalizedLevel] || CEFR_STYLES.B1
    : "";

  const weeklyCooldownParts =
    weeklyStatus &&
    !weeklyStatus.activeSession &&
    !weeklyStatus.cooldown.canTakeTest
      ? formatCooldownParts(
          weeklyStatus.cooldown.nextAvailableAt,
          serverNowIso ? new Date(serverNowIso) : undefined
        )
      : null;

  const tabs: {
    id: TestsHubTab;
    label: string;
    countLabel: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "weekly-ai",
      label: t("tests.weekly.tabLabel"),
      countLabel: t("tests.weekly.countLabel"),
      icon: <Sparkles className="size-4" />,
    },
    {
      id: "placement",
      label: isRTL ? "الاختبار العام للمستوى" : "General Level Test",
      countLabel: isRTL ? "35 سؤالاً" : "35 Items",
      icon: <Award className="size-4" />,
    },
    {
      id: "books",
      label: isRTL ? "امتحانات الكتب الستة" : "6 Essential Books",
      countLabel: isRTL ? "6 كتب" : "6 Books",
      icon: <BookOpen className="size-4" />,
    },
    {
      id: "specialized",
      label: isRTL ? "المسارات المتخصصة" : "Specialized Tracks",
      countLabel: isRTL ? "8 مسارات" : "8 Tracks",
      icon: <Briefcase className="size-4" />,
    },
  ];

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-12 font-outfit">
      {/* Page Header + Prominent Level Showcase Card */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 px-3 py-1 text-xs font-bold border border-blue-500/20">
              <ClipboardCheck className="size-3.5" />
              <span>{t("tests.badge")}</span>
            </div>
            <ShareButton
              path="/tests?utm_source=friend_challenge&utm_medium=referral"
              label={isRTL ? "تحدّي صديقك" : "Challenge a Friend"}
              title="ChunkMaster Free CEFR English Placement Test"
              text={
                isRTL
                  ? "اختبر مستواك الحقيقي في الإنجليزية (CEFR A1–B2) قراءة واستماع وكتابة بالذكاء الاصطناعي مجاناً في 10 دقائق على ChunkMaster:"
                  : "Test your real English CEFR level (A1–B2) across Grammar, Reading, Listening & AI Writing free in 10 minutes on ChunkMaster:"
              }
              eventContext="tests_hub"
              className="h-7 px-3 rounded-full text-xs font-bold gap-1.5"
            />
          </div>
          <h1 className="text-3xl font-extrabold text-foreground tracking-tight sm:text-4xl">
            {t("tests.title")}
          </h1>
          <p className="text-muted-foreground text-sm max-w-2xl leading-relaxed">
            {t("tests.subtitle")}
          </p>
        </div>

        {/* Prominent Level Showcase Box */}
        <Card className="border-blue-500/30 bg-gradient-to-br from-blue-500/10 via-card to-emerald-500/10 rounded-2xl shrink-0 shadow-sm">
          <CardContent className="px-5 py-4 flex items-center gap-4">
            {normalizedLevel ? (
              <div
                className={cn(
                  "size-16 rounded-2xl border-2 flex flex-col items-center justify-center shrink-0 shadow-sm",
                  levelStyle
                )}
              >
                <span className="text-[9px] font-bold uppercase tracking-wider opacity-80">
                  {isRTL ? "مستواك" : "Level"}
                </span>
                <span
                  dir="ltr"
                  className="text-2xl font-black tracking-tight leading-none mt-0.5"
                >
                  {normalizedLevel}
                </span>
              </div>
            ) : (
              <div className="size-14 rounded-2xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Award className="size-7" />
              </div>
            )}

            <div className="space-y-1">
              <div className="text-xs font-semibold text-muted-foreground">
                {t("tests.yourCurrentLevel")}
              </div>
              {normalizedLevel ? (
                <>
                  <div className="text-base sm:text-lg font-black text-foreground">
                    {isRTL
                      ? `المستوى ${normalizedLevel}`
                      : `Level ${normalizedLevel}`}
                  </div>
                  {levelStage && (
                    <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      {levelStage}
                    </div>
                  )}
                  {isGuest && guestPlacement && (
                    <div className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      {isRTL
                        ? "نتيجة مؤقتة — سجّل لحفظها"
                        : "Unsaved guest result — Sign in to save"}
                    </div>
                  )}
                </>
              ) : (
                <div className="text-sm font-bold text-foreground">
                  {t("tests.notTestedYet")}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Segmented 4-Tab Switcher */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 p-1.5 rounded-2xl bg-muted/50 border border-border/60">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "flex items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs sm:text-sm font-bold transition-all cursor-pointer",
                active
                  ? "bg-blue-600 text-white shadow-md shadow-blue-600/20"
                  : "text-muted-foreground hover:text-foreground hover:bg-background/60"
              )}
            >
              <span className="flex items-center gap-2 truncate">
                {tab.icon}
                <span className="truncate">{tab.label}</span>
              </span>
              <span
                className={cn(
                  "px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0",
                  active
                    ? "bg-white/20 text-white"
                    : "bg-muted text-muted-foreground"
                )}
              >
                {tab.countLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 0: Personalized Weekly AI Exam */}
      {activeTab === "weekly-ai" && (
        <div className="space-y-6">
          <Card className="border-sky-500/30 bg-card shadow-sm rounded-2xl overflow-hidden">
            <CardContent className="p-5 sm:p-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl sm:text-2xl font-extrabold text-foreground flex items-center gap-2">
                      <Sparkles className="size-5 text-sky-500" />
                      <span>{t("tests.weekly.title")}</span>
                    </h2>
                    {weeklyStatus?.cefrLevel && (
                      <Badge variant="outline" className="text-xs font-bold">
                        {weeklyStatus.cefrLevel}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {t("tests.weekly.subtitle")}
                  </p>
                </div>

                {!isGuest && weeklyStatus && (
                  <Badge className="bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/25 text-xs font-bold shrink-0">
                    {t("tests.weekly.groundedItemsCount", {
                      count: weeklyStatus.completedCount,
                    })}
                  </Badge>
                )}
              </div>

              {isGuest ? (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-sm font-bold text-foreground">
                      <Lock className="size-4 text-amber-500" />
                      <span>{t("auth.accountRequiredBadge")}</span>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {t("tests.weekly.guestGateDesc")}
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => openModal(t("tests.weekly.guestGateDesc"))}
                    className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold h-11 px-5 rounded-xl shrink-0 cursor-pointer"
                  >
                    {t("common.signIn")}
                  </Button>
                </div>
              ) : weeklyStatus?.activeSession ? (
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-foreground">
                      {t("tests.weekly.activeWindowBadge")}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {t("hub.weeklyAiReady", {
                        count: weeklyStatus.completedCount,
                      })}
                    </p>
                  </div>
                  <Button
                    type="button"
                    onClick={() => void handleStartOrResumeWeeklyExam()}
                    className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold gap-2 shrink-0 cursor-pointer"
                  >
                    <Play className="size-4 fill-current" />
                    <span>{t("tests.weekly.resumeBtn")}</span>
                  </Button>
                </div>
              ) : weeklyCooldownParts ? (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <CalendarClock className="size-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-foreground">
                        {t("tests.weekly.cooldownTitle")}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {t("hub.weeklyAiCooldown", {
                          days: weeklyCooldownParts.days,
                          hours: weeklyCooldownParts.hours,
                        })}
                      </p>
                    </div>
                  </div>
                  {weeklyStatus?.lastAttemptId && (
                    <Button
                      asChild
                      className="h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold gap-1.5 shrink-0"
                    >
                      <Link
                        prefetch={false}
                        href={`/tests/report/${encodeURIComponent(
                          weeklyStatus.lastAttemptId
                        )}`}
                      >
                        <FileText className="size-3.5" />
                        <span>{t("tests.viewLastReport")}</span>
                      </Link>
                    </Button>
                  )}
                </div>
              ) : !weeklyStatus?.eligible ? (
                <div className="rounded-2xl border border-border/70 bg-muted/25 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-foreground">
                      {t("tests.weekly.noCompletedTitle")}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {t("tests.weekly.noCompletedDesc")}
                    </p>
                  </div>
                  <Button
                    asChild
                    className="h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold shrink-0"
                  >
                    <Link prefetch={false} href="/">{t("tests.weekly.goToHubBtn")}</Link>
                  </Button>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <Button
                    type="button"
                    disabled={isLoadingWeekly}
                    onClick={() => void handleStartOrResumeWeeklyExam()}
                    className="h-11 px-6 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold gap-2 cursor-pointer shadow-md"
                  >
                    {isLoadingWeekly ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Sparkles className="size-4" />
                    )}
                    <span>
                      {isLoadingWeekly
                        ? t("tests.weekly.generatingLabel")
                        : t("tests.weekly.generateBtn")}
                    </span>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {!isGuest && weeklyAttempts.length > 0 && (
            <Card className="border-border/60 bg-card rounded-2xl">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <History className="size-4 text-sky-500" />
                  <span>{t("tests.weekly.recentReportsTitle")}</span>
                </div>
                <div className="divide-y divide-border/50">
                  {weeklyAttempts.map((item) => (
                    <div
                      key={item.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <Badge variant="outline" className="text-[11px] font-bold">
                          {item.cefrLevel || "A1"}
                        </Badge>
                        <span className="font-bold text-foreground tabular-nums">
                          {item.overallScore}%
                        </span>
                        <span className="text-muted-foreground">
                          {formatDate(item.createdAt)}
                        </span>
                      </div>
                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs font-semibold text-blue-600 dark:text-blue-400 gap-1.5"
                      >
                        <Link prefetch={false} href={`/tests/report/${encodeURIComponent(item.id)}`}>
                          <FileText className="size-3.5" />
                          <span>{t("tests.viewSavedReport")}</span>
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* TAB 1: General Level Placement Test */}
      {activeTab === "placement" && (
        <div className="space-y-6">
          <Card className="border-blue-500/25 bg-card shadow-sm rounded-2xl overflow-hidden">
            <CardContent className="p-5 sm:p-7 space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl sm:text-2xl font-extrabold text-foreground">
                      {t("tests.placementTitle")}
                    </h2>
                    {isGuest && (
                      <Badge className="border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold gap-1">
                        <Sparkles className="size-3" />
                        {isRTL
                          ? "مجاني بدون تسجيل"
                          : "Free · No Sign-In Required"}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {t("tests.placementDesc")}
                  </p>
                </div>
              </div>

              {/* Two Clear Briefing Pillars */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl border border-border/60 bg-muted/25 p-4 flex items-start gap-3">
                  <div className="size-9 rounded-lg bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <MicOff className="size-4.5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-foreground">
                      {t("tests.noSpeakingTitle")}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {t("tests.noSpeakingDesc")}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border/60 bg-muted/25 p-4 flex items-start gap-3">
                  <div className="size-9 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                    <CalendarClock className="size-4.5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-foreground">
                      {t(isGuest ? "tests.guestRetakeTitle" : "tests.cooldownTitle")}
                    </h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {t(isGuest ? "tests.guestRetakeDesc" : "tests.cooldownDesc")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Section Preview Chips (35 total items) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                <div className="px-3.5 py-2.5 rounded-xl bg-blue-500/10 text-blue-700 dark:text-blue-300 font-semibold border border-blue-500/20 flex items-center justify-between">
                  <span>1. {t("tests.sectionGrammar")}</span>
                  <span className="font-bold">
                    {isRTL ? "15 سؤالاً" : "15 Qs"}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-semibold border border-emerald-500/20 flex items-center justify-between">
                  <span>2. {t("tests.sectionReading")}</span>
                  <span className="font-bold">
                    {isRTL ? "9 أسئلة" : "9 Qs"}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 rounded-xl bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold border border-sky-500/20 flex items-center justify-between">
                  <span>3. {t("tests.sectionListening")}</span>
                  <span className="font-bold">
                    {isRTL ? "9 أسئلة" : "9 Qs"}
                  </span>
                </div>
                <div className="px-3.5 py-2.5 rounded-xl bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold border border-sky-500/20 flex items-center justify-between">
                  <span>4. {t("tests.sectionWriting")}</span>
                  <span className="font-bold">
                    {isRTL ? "مهمتان" : "2 Tasks"}
                  </span>
                </div>
              </div>

              {/* Action Area */}
              {isGuest ? (
                guestPlacement ? (
                  <div className="space-y-6 pt-1">
                    <div className="rounded-2xl border border-blue-500/35 bg-gradient-to-br from-blue-500/15 via-card to-emerald-500/15 p-5 sm:p-6 shadow-sm space-y-4">
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                          <div className="size-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-blue-600/25">
                            <ShieldCheck className="size-5" />
                          </div>
                          <div className="space-y-1.5">
                            <h3 className="text-base sm:text-lg font-black text-foreground leading-snug">
                              {isRTL
                                ? `رائع! مستواك هو ${guestPlacement.placementResult.cefrLevel} (${guestPlacement.placementResult.overallScore}%) — احفظ نتيجتك الآن!`
                                : `Awesome! Your level is ${guestPlacement.placementResult.cefrLevel} (${guestPlacement.placementResult.overallScore}%) — Save your result now!`}
                            </h3>
                            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed max-w-2xl">
                              {isRTL
                                ? "سجّل دخولك مجاناً في ثوانٍ لحفظ هذا التقرير والمستوى في حسابك للأبد، والحصول على +50 XP، وإصدار شهادة رسمية قابلة للمشاركة على LinkedIn وWhatsApp."
                                : "Sign in free in seconds to save this report & CEFR badge to your profile permanently, claim +50 XP, and unlock your shareable certificate for LinkedIn & WhatsApp."}
                            </p>
                          </div>
                        </div>

                        <div className="flex min-w-0 flex-wrap items-center gap-2.5 lg:max-w-sm">
                          <Button
                            type="button"
                            onClick={() => {
                              trackEvent("guest_cta_clicked", {
                                source: "post_placement_result",
                                cefrLevel:
                                  guestPlacement.placementResult.cefrLevel,
                              });
                              openModal(
                                isRTL
                                  ? "سجّل دخولك الآن لحفظ نتيجة اختبار تحديد المستوى (+50 XP) وإصدار شهادتك الرسمية تلقائياً."
                                  : "Sign in now to automatically save your placement test result (+50 XP) and unlock your shareable certificate."
                              );
                            }}
                            className="w-full max-w-full min-h-11 h-auto whitespace-normal bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs px-3 py-2 rounded-xl gap-2 shadow-md shadow-blue-600/20 cursor-pointer sm:w-auto"
                          >
                            <Sparkles className="size-4" />
                            <span>
                              {isRTL
                                ? "سجّل دخولك لحفظ النتيجة والشهادة"
                                : "Sign In to Save Result & Certificate"}
                            </span>
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleStartPlacement}
                            disabled={isLoadingPaper}
                            className="h-11 px-4 text-xs font-semibold rounded-xl gap-1.5 cursor-pointer"
                          >
                            {isLoadingPaper ? (
                              <Loader2 className="size-3.5 animate-spin" />
                            ) : (
                              <RotateCcw className="size-3.5" />
                            )}
                            <span>
                              {isRTL ? "إعادة الاختبار" : "Retake Test"}
                            </span>
                          </Button>
                        </div>
                      </div>
                    </div>

                    <PlacementResultReport
                      result={guestPlacement.placementResult}
                      onUnlockWithGoogle={() =>
                        openModal(
                          isRTL
                            ? "سجّل دخول مجاناً بحساب Google لتصحيح الكتابة بالذكاء الاصطناعي وعرض التقرير الكامل والشهادة الرسمية (+50 XP)."
                            : "Sign in free with Google to grade your writing with AI and unlock your full bilingual report & official certificate (+50 XP)."
                        )
                      }
                    />
                  </div>
                ) : (
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        type="button"
                        onClick={handleStartPlacement}
                        disabled={isLoadingPaper}
                        className="bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs h-11 px-6 rounded-xl gap-2 shadow-md shadow-blue-600/15 cursor-pointer"
                      >
                        {isLoadingPaper ? (
                          <Loader2 className="size-4 animate-spin" />
                        ) : (
                          <Play className="size-4 fill-current" />
                        )}
                        <span>{t("tests.startPlacement")}</span>
                      </Button>

                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => openModal(t("tests.guestGateDesc"))}
                        className="h-11 px-4 text-xs font-semibold text-muted-foreground hover:text-foreground rounded-xl cursor-pointer"
                      >
                        {isRTL ? "لديك حساب؟ سجّل دخولك" : "Already have an account? Sign in"}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground leading-relaxed">
                      {isRTL
                        ? "يمكنك أداء الاختبار الآن مجاناً بدون تسجيل، وبعد ظهور نتيجتك وتقريرك الكامل يمكنك تسجيل الدخول لحفظ مستواك وإصدار شهادتك."
                        : "Take the full assessment free right now without signing in — after seeing your CEFR score and examiner report, sign in anytime to save your progress and certificate."}
                    </p>
                  </div>
                )
              ) : latestPlacementAttempt?.status === "GRADING" ? (
                <div className="rounded-xl border border-blue-500/30 bg-blue-500/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Loader2 className="size-5 text-blue-500 animate-spin shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-foreground">
                        {t("tests.gradingBgTitle")}
                      </h4>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {t("tests.gradingBgDesc")}
                      </p>
                    </div>
                  </div>
                  <Button
                    asChild
                    className="bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs h-10 px-5 rounded-xl shrink-0"
                  >
                    <Link
                      prefetch={false}
                      href={`/tests/report/${encodeURIComponent(
                        latestPlacementAttempt.id
                      )}`}
                    >
                      {t("tests.viewGradingProgress")}
                    </Link>
                  </Button>
                </div>
              ) : !cooldown.canTakeTest ? (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Info className="size-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <h4 className="text-sm font-bold text-foreground">
                        {t("tests.cooldownLockedBanner")}
                      </h4>
                      <p className="text-xs text-muted-foreground">
                        {t("tests.cooldownRemainingDays", {
                          days: cooldown.daysRemaining,
                          date: formatDate(cooldown.nextAvailableAt),
                        })}
                      </p>
                    </div>
                  </div>

                  {completedPlacementAttempt && (
                    <Button
                      asChild
                      className="h-10 px-5 text-xs font-bold bg-blue-600 text-white hover:bg-blue-500 rounded-xl shrink-0 gap-1.5"
                    >
                      <Link
                        prefetch={false}
                        href={`/tests/report/${encodeURIComponent(
                          completedPlacementAttempt.id
                        )}`}
                      >
                        <FileText className="size-3.5" />
                        <span>{t("tests.viewLastReport")}</span>
                      </Link>
                    </Button>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <Button
                    type="button"
                    onClick={handleStartPlacement}
                    disabled={isLoadingPaper}
                    className="bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs h-11 px-6 rounded-xl gap-2 shadow-md shadow-blue-600/15 cursor-pointer"
                  >
                    {isLoadingPaper ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Play className="size-4 fill-current" />
                    )}
                    <span>{t("tests.startPlacement")}</span>
                  </Button>

                  {completedPlacementAttempt && (
                    <Button
                      asChild
                      variant="outline"
                      className="h-11 text-xs font-semibold rounded-xl gap-1.5"
                    >
                      <Link
                        prefetch={false}
                        href={`/tests/report/${encodeURIComponent(
                          completedPlacementAttempt.id
                        )}`}
                      >
                        <FileText className="size-3.5" />
                        <span>{t("tests.viewLastReport")}</span>
                      </Link>
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Past Placement History */}
          {attempts.length > 0 && (
            <Card className="border-border/60 bg-card rounded-2xl">
              <CardContent className="p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-bold text-foreground">
                  <History className="size-4 text-blue-500" />
                  <span>{t("tests.pastAttemptsTitle")}</span>
                </div>
                <div className="divide-y divide-border/50">
                  {attempts.map((attempt) => (
                    <div
                      key={attempt.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        {attempt.status === "GRADING" ? (
                          <Badge className="bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/30 gap-1 text-[10px]">
                            <Loader2 className="size-3 animate-spin" />
                            {t("tests.gradingInProgressBadge")}
                          </Badge>
                        ) : (
                          <>
                            <CefrBadge level={attempt.cefrLevel} size="sm" />
                            <span className="font-bold text-foreground tabular-nums">
                              {attempt.overallScore}%
                            </span>
                          </>
                        )}
                        <span className="text-muted-foreground">
                          {formatDate(attempt.createdAt)}
                        </span>
                      </div>

                      <Button
                        asChild
                        variant="ghost"
                        size="sm"
                        className="h-8 text-xs font-semibold text-blue-600 dark:text-blue-400 gap-1.5"
                      >
                        <Link
                          prefetch={false}
                          href={`/tests/report/${encodeURIComponent(attempt.id)}`}
                        >
                          <FileText className="size-3.5" />
                          <span>
                            {attempt.status === "GRADING"
                              ? t("tests.viewGradingProgress")
                              : t("tests.viewLastReport")}
                          </span>
                        </Link>
                      </Button>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* TAB 2: 6 Essential Books (3,600 Words) */}
      {activeTab === "books" && (
        <div className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-5">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-extrabold text-foreground flex items-center gap-2">
                <BookOpen className="size-5 text-blue-500" />
                <span>{t("tests.essentialBooksHeading")}</span>
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t("tests.journeyExamsSubtitle")}
              </p>
            </div>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 flex items-start gap-2.5 max-w-md shrink-0">
              <CalendarClock className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-[11px] leading-relaxed">
                <span className="font-bold text-foreground block">
                  {t("tests.trackCooldownTitle")}
                </span>
                <span className="text-muted-foreground">
                  {t("tests.trackCooldownDesc")}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {essentialBooks.map((book) => {
              const summary = trackSummaries[book.trackKey];
              const isHighlighted = initialSelectedTrack === book.trackKey;
              const isLoading = loadingTrackKey === book.trackKey;
              const isGrading = summary?.latestStatus === "GRADING";
              const onCooldown = Boolean(summary && !summary.cooldown.canTakeTest);
              const reportId =
                summary?.latestCompletedAttemptId || summary?.latestAttemptId;

              return (
                <Card
                  key={book.trackKey}
                  className={cn(
                    "border-border/60 bg-card rounded-2xl transition-all hover:border-blue-500/40",
                    isHighlighted && "ring-2 ring-blue-500 border-blue-500"
                  )}
                >
                  <CardContent className="p-5 space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <h3 className="text-base font-bold text-foreground truncate">
                          {isRTL ? book.titleAr : book.titleEn}
                        </h3>
                        <p className="text-xs text-muted-foreground truncate">
                          {isRTL ? book.subtitleAr : book.subtitleEn}
                        </p>
                      </div>
                      {isGrading ? (
                        <Badge className="bg-blue-500/15 text-blue-600 dark:text-blue-300 border border-blue-500/30 text-[10px] font-bold gap-1 shrink-0">
                          <Loader2 className="size-3 animate-spin" />
                          {t("tests.gradingInProgressBadge")}
                        </Badge>
                      ) : summary?.passed ? (
                        <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-bold gap-1 shrink-0">
                          <CheckCircle2 className="size-3" />
                          {t("tests.track.passedBadge")}
                        </Badge>
                      ) : isGuest ? (
                        <Badge className="border border-amber-400/50 bg-amber-500/20 text-amber-700 dark:text-amber-200 text-[10px] font-bold gap-1 shrink-0">
                          <Lock className="size-3" />
                          {t("auth.accountRequiredBadge")}
                        </Badge>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between text-xs text-muted-foreground border-t border-border/40 pt-3">
                      <span>
                        {book.totalWords}{" "}
                        {isRTL ? "كلمة · 16 سؤالاً" : "words · 16 Qs"}
                      </span>
                      {summary && summary.bestScore > 0 && (
                        <span className="font-bold text-foreground tabular-nums">
                          {t("tests.track.bestScore", {
                            score: summary.bestScore,
                          })}
                        </span>
                      )}
                    </div>

                    {isGrading && summary ? (
                      <Button
                        asChild
                        size="sm"
                        className="w-full h-9 text-xs font-bold bg-blue-600 text-white hover:bg-blue-500 rounded-xl gap-1.5"
                      >
                        <Link
                          prefetch={false}
                          href={`/tests/report/${encodeURIComponent(
                            summary.latestAttemptId
                          )}`}
                        >
                          <Loader2 className="size-3.5 animate-spin" />
                          <span>{t("tests.viewGradingProgress")}</span>
                        </Link>
                      </Button>
                    ) : onCooldown && summary && reportId ? (
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                          <CalendarClock className="size-3.5 shrink-0" />
                          <span>
                            {t("tests.trackCooldownDays", {
                              days: summary.cooldown.daysRemaining,
                              date: formatDate(summary.cooldown.nextAvailableAt),
                            })}
                          </span>
                        </div>
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="w-full h-9 text-xs font-bold rounded-xl gap-1.5"
                        >
                          <Link
                            prefetch={false}
                            href={`/tests/report/${encodeURIComponent(reportId)}`}
                          >
                            <FileText className="size-3.5" />
                            <span>{t("tests.viewSavedReport")}</span>
                          </Link>
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={Boolean(loadingTrackKey)}
                          onClick={() => void handleStartTrackExam(book.trackKey)}
                          className="flex-1 h-9 text-xs font-bold bg-blue-600 text-white hover:bg-blue-500 rounded-xl gap-1.5 cursor-pointer"
                        >
                          {isLoading ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Play className="size-3.5 fill-current" />
                          )}
                          <span>
                            {summary
                              ? t("tests.track.retakeExam")
                              : t("tests.track.startExam")}
                          </span>
                        </Button>
                        {summary?.latestCompletedAttemptId && (
                          <Button
                            asChild
                            size="icon"
                            variant="outline"
                            title={t("tests.viewSavedReport")}
                            className="size-9 rounded-xl shrink-0"
                          >
                            <Link
                              prefetch={false}
                              href={`/tests/report/${encodeURIComponent(
                                summary.latestCompletedAttemptId
                              )}`}
                            >
                              <FileText className="size-3.5" />
                            </Link>
                          </Button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: 8 Specialized Career Tracks */}
      {activeTab === "specialized" && (
        <div className="space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-2xl border border-border/60 bg-card p-5">
            <div className="space-y-1">
              <h2 className="text-lg sm:text-xl font-extrabold text-foreground flex items-center gap-2">
                <Briefcase className="size-5 text-cyan-500" />
                <span>{t("tests.specializedTracksHeading")}</span>
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                {t("tests.journeyExamsSubtitle")}
              </p>
            </div>
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 flex items-start gap-2.5 max-w-md shrink-0">
              <CalendarClock className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-[11px] leading-relaxed">
                <span className="font-bold text-foreground block">
                  {t("tests.trackCooldownTitle")}
                </span>
                <span className="text-muted-foreground">
                  {t("tests.trackCooldownDesc")}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {specializedTracks.map((track) => {
              const summary = trackSummaries[track.trackKey];
              const isHighlighted = initialSelectedTrack === track.trackKey;
              const isLoading = loadingTrackKey === track.trackKey;
              const isGrading = summary?.latestStatus === "GRADING";
              const onCooldown = Boolean(summary && !summary.cooldown.canTakeTest);
              const reportId =
                summary?.latestCompletedAttemptId || summary?.latestAttemptId;

              return (
                <Card
                  key={track.trackKey}
                  className={cn(
                    "border-border/60 bg-card rounded-2xl transition-all hover:border-cyan-500/40",
                    isHighlighted && "ring-2 ring-cyan-500 border-cyan-500"
                  )}
                >
                  <CardContent className="p-4 flex flex-col justify-between h-full space-y-3.5">
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-bold text-foreground leading-snug">
                          {isRTL ? track.titleAr : track.titleEn}
                        </h3>
                        {isGrading ? (
                          <Loader2 className="size-3.5 text-blue-500 animate-spin shrink-0 mt-0.5" />
                        ) : summary?.passed ? (
                          <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[10px] font-bold shrink-0">
                            {t("tests.track.passedBadge")}
                          </Badge>
                        ) : isGuest ? (
                          <Lock className="size-3.5 text-amber-500 shrink-0 mt-0.5" />
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                        <span>
                          {track.totalWords}{" "}
                          {isRTL ? "كلمة · 16 سؤالاً" : "chunks · 16 Qs"}
                        </span>
                        {summary && summary.bestScore > 0 && (
                          <span className="font-bold text-foreground tabular-nums">
                            {summary.bestScore}%
                          </span>
                        )}
                      </div>
                    </div>

                    {isGrading && summary ? (
                      <Button
                        asChild
                        size="sm"
                        className="w-full h-8 text-xs font-bold bg-blue-600 text-white hover:bg-blue-500 rounded-xl gap-1.5"
                      >
                        <Link
                          prefetch={false}
                          href={`/tests/report/${encodeURIComponent(
                            summary.latestAttemptId
                          )}`}
                        >
                          <Loader2 className="size-3 animate-spin" />
                          <span>{t("tests.gradingInProgressBadge")}</span>
                        </Link>
                      </Button>
                    ) : onCooldown && summary && reportId ? (
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 flex items-center gap-1">
                          <CalendarClock className="size-3 shrink-0" />
                          <span className="truncate">
                            {t("tests.trackCooldownDays", {
                              days: summary.cooldown.daysRemaining,
                              date: formatDate(summary.cooldown.nextAvailableAt),
                            })}
                          </span>
                        </div>
                        <Button
                          asChild
                          size="sm"
                          variant="outline"
                          className="w-full h-8 text-xs font-bold rounded-xl gap-1"
                        >
                          <Link
                            prefetch={false}
                            href={`/tests/report/${encodeURIComponent(reportId)}`}
                          >
                            <FileText className="size-3" />
                            <span>{t("tests.viewSavedReport")}</span>
                          </Link>
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant={summary ? "outline" : "default"}
                          disabled={Boolean(loadingTrackKey)}
                          onClick={() => void handleStartTrackExam(track.trackKey)}
                          className={cn(
                            "flex-1 h-8 text-xs font-bold rounded-xl gap-1.5 cursor-pointer",
                            !summary &&
                              "bg-blue-600 text-white hover:bg-blue-500"
                          )}
                        >
                          {isLoading ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Play className="size-3 fill-current" />
                          )}
                          <span>
                            {summary
                              ? t("tests.track.retakeExam")
                              : t("tests.track.startExam")}
                          </span>
                        </Button>
                        {summary?.latestCompletedAttemptId && (
                          <Button
                            asChild
                            size="icon"
                            variant="outline"
                            title={t("tests.viewSavedReport")}
                            className="size-8 rounded-xl shrink-0"
                          >
                            <Link
                              prefetch={false}
                              href={`/tests/report/${encodeURIComponent(
                                summary.latestCompletedAttemptId
                              )}`}
                            >
                              <FileText className="size-3.5" />
                            </Link>
                          </Button>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
