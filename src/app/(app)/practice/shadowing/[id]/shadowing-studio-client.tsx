"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Captions,
  Clock,
  EyeOff,
  Highlighter,
  Languages,
  Loader2,
  Lock,
  Pause,
  Play,
  RotateCcw,
  StepBack,
  StepForward,
  Volume2,
  X,
} from "lucide-react";
import {
  SHADOWING_CLIPS,
  type ShadowingClip,
  type ShadowingCue,
  type ShadowingKeyChunk,
  type ShadowingSubtitleMode,
} from "@/data/shadowing-clips";
import {
  accumulateShadowingWatchTime,
  clampClipTime,
  clampFirstWatchSeekTarget,
  computeMaxWatchedTime,
  extractCueRangeText,
  findActiveCueIndex,
  formatClipSeconds,
  isShadowingCompletionEligible,
  tokenizeCueWithChunks,
} from "@/lib/shadowing-utils";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import { isLevelUnlocked } from "@/lib/active-level";
import { trackEvent } from "@/lib/analytics";
import { normalizeWordType } from "@/lib/word-type";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { speak } from "@/lib/tts";
import { useTranslation } from "@/hooks/use-translation";
import { useAuthModal } from "@/components/shared/auth-modal-context";
import { ArabicHint } from "@/components/shared/arabic-hint";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ShadowingPlayer,
  type ShadowingPlayerHandle,
} from "@/components/practice/shadowing-player";

interface ShadowingStudioClientProps {
  clip: ShadowingClip;
  isGuest: boolean;
  isStaff?: boolean;
  initialCompleted?: boolean;
  maxUnlockedLevel?: CurriculumLevel;
}

interface SelectedChunkDraft {
  chunk: string;
  ipa: string;
  meaningAr: string;
  meaningEn: string;
  wordType: string;
  example: string;
  loading: boolean;
  saved: boolean;
  guestAiNotice?: boolean;
}

const PLAYBACK_RATES = [0.75, 0.85, 1] as const;

export function ShadowingStudioClient({
  clip,
  isGuest,
  isStaff = false,
  initialCompleted = false,
  maxUnlockedLevel = "B2",
}: ShadowingStudioClientProps) {
  const { t, isRTL } = useTranslation();
  const { openModal } = useAuthModal();
  const playerRef = useRef<ShadowingPlayerHandle | null>(null);
  const visitedCueSetRef = useRef<Set<string>>(new Set());
  const isPlayingRef = useRef(false);

  const clipStart = clip.source.startSeconds ?? 0;
  const clipEnd =
    clip.source.type === "youtube"
      ? clip.source.endSeconds
      : clip.source.endSeconds ?? clipStart + clip.durationSeconds;
  const totalClipDuration = Math.max(clipEnd - clipStart, 1);

  const prevPlaybackTimeRef = useRef<number>(clipStart);
  const watchedSecondsRef = useRef<number>(0);
  const maxWatchedTimeRef = useRef<number>(
    initialCompleted || isStaff ? clipEnd : clipStart
  );
  const lastLockToastAtRef = useRef<number>(0);

  const [subtitleMode, setSubtitleMode] = useState<ShadowingSubtitleMode>("off");
  const [isScriptOpen, setIsScriptOpen] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState<number>(clipStart);
  const [watchedSeconds, setWatchedSeconds] = useState<number>(0);
  const [maxWatchedTime, setMaxWatchedTime] = useState<number>(
    initialCompleted || isStaff ? clipEnd : clipStart
  );
  const [hasCompletedFirstWatch, setHasCompletedFirstWatch] =
    useState<boolean>(initialCompleted || isStaff);
  const [savingCard, setSavingCard] = useState(false);
  const [selectedDraft, setSelectedDraft] = useState<SelectedChunkDraft | null>(null);
  const [savedChunks, setSavedChunks] = useState<Set<string>>(() => new Set());
  const [isSelectingPhrase, setIsSelectingPhrase] = useState(false);
  const [phraseRange, setPhraseRange] = useState<{
    cueId: string;
    start: number;
    end: number | null;
  } | null>(null);
  const [isCompleted, setIsCompleted] = useState(initialCompleted);
  const [prevInitialCompleted, setPrevInitialCompleted] = useState(initialCompleted);
  if (initialCompleted !== prevInitialCompleted) {
    setPrevInitialCompleted(initialCompleted);
    setIsCompleted(initialCompleted);
    if (initialCompleted) {
      setHasCompletedFirstWatch(true);
      setMaxWatchedTime(clipEnd);
    }
  }
  const [markingComplete, setMarkingComplete] = useState(false);
  const [clipEnded, setClipEnded] = useState(false);
  const [visitedCueCount, setVisitedCueCount] = useState(0);

  const isFirstWatchLocked = !hasCompletedFirstWatch;

  useEffect(() => {
    if (hasCompletedFirstWatch) {
      maxWatchedTimeRef.current = clipEnd;
    }
  }, [hasCompletedFirstWatch, clipEnd]);

  const notifyFirstWatchSeekLock = useCallback(() => {
    const nowMs = Date.now();
    if (nowMs - lastLockToastAtRef.current < 2500) return;
    lastLockToastAtRef.current = nowMs;
    const message = t("practice.shadowing.firstWatchLockToast");
    const toastApi = toast as unknown as {
      info?: (msg: string) => void;
    };
    if (typeof toastApi.info === "function") {
      toastApi.info(message);
    } else if (typeof toast === "function") {
      toast(message);
    }
  }, [t]);

  useEffect(() => {
    if (!isGuest) return;
    let active = true;
    import("@/lib/db/guest-db")
      .then(async ({ getGuestDb }) => {
        const db = getGuestDb();
        const maybeTable = db.guestLessonCompletions;
        if (!maybeTable || typeof maybeTable.get !== "function") return;
        const found = await maybeTable.get(`SHADOWING:${clip.id}`);
        if (active && found) {
          setIsCompleted(true);
          setHasCompletedFirstWatch(true);
          maxWatchedTimeRef.current = clipEnd;
          setMaxWatchedTime(clipEnd);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isGuest, clip.id, clipEnd]);

  const handlePlayerTimeUpdate = useCallback(
    (time: number) => {
      setCurrentTime(time);
      const prevTime = prevPlaybackTimeRef.current;

      if (isPlayingRef.current) {
        const nextWatched = accumulateShadowingWatchTime(
          watchedSecondsRef.current,
          prevTime,
          time,
          playbackRate
        );
        watchedSecondsRef.current = nextWatched;
        setWatchedSeconds(nextWatched);

        const nextMax = computeMaxWatchedTime(
          maxWatchedTimeRef.current,
          prevTime,
          time,
          clipStart,
          clipEnd,
          playbackRate
        );
        maxWatchedTimeRef.current = nextMax;
        setMaxWatchedTime(nextMax);

        if (hasCompletedFirstWatch || time <= nextMax + 0.5) {
          const idx = findActiveCueIndex(clip.cues, time);
          if (idx >= 0) {
            const cueId = clip.cues[idx].id;
            if (!visitedCueSetRef.current.has(cueId)) {
              visitedCueSetRef.current.add(cueId);
              setVisitedCueCount(visitedCueSetRef.current.size);
            }
          }
        }

        if (
          !hasCompletedFirstWatch &&
          nextWatched >= totalClipDuration * 0.95
        ) {
          setHasCompletedFirstWatch(true);
          maxWatchedTimeRef.current = clipEnd;
          setMaxWatchedTime(clipEnd);
        }
      }

      prevPlaybackTimeRef.current = time;
    },
    [
      clip.cues,
      clipStart,
      clipEnd,
      playbackRate,
      hasCompletedFirstWatch,
      totalClipDuration,
    ]
  );

  const handlePlayStateChange = useCallback((playing: boolean) => {
    isPlayingRef.current = playing;
    setIsPlaying(playing);
    if (playing) {
      setIsSelectingPhrase(false);
      setPhraseRange(null);
    }
  }, []);

  const handleClipEnded = useCallback(() => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    setClipEnded(true);
    const eligibleNow = isShadowingCompletionEligible(
      visitedCueSetRef.current.size,
      clip.cues.length,
      true,
      watchedSecondsRef.current,
      totalClipDuration
    );
    if (eligibleNow) {
      setHasCompletedFirstWatch(true);
      maxWatchedTimeRef.current = clipEnd;
      setMaxWatchedTime(clipEnd);
    }
  }, [clip.cues.length, clipEnd, totalClipDuration]);

  const completionEligible = isShadowingCompletionEligible(
    visitedCueCount,
    clip.cues.length,
    clipEnded,
    watchedSeconds,
    totalClipDuration
  );

  const handleMarkCompleted = async () => {
    if (isCompleted || !completionEligible || markingComplete) return;
    setMarkingComplete(true);

    try {
      if (isGuest) {
        const { getGuestDb } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        const nowIso = new Date().toISOString();
        await db.guestLessonCompletions.put({
          id: `SHADOWING:${clip.id}`,
          contentType: "SHADOWING",
          contentId: clip.id,
          level: clip.difficulty,
          score: null,
          completedAt: nowIso,
          updatedAt: nowIso,
        });
        setIsCompleted(true);
        trackEvent("lesson_completed_100", {
          contentType: "SHADOWING",
          contentId: clip.id,
          level: clip.difficulty,
          isGuest: true,
        });
        toast.success(t("practice.shadowing.completedToast"));
        return;
      }

      const res = await fetch("/api/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: "SHADOWING",
          contentId: clip.id,
        }),
      });
      if (!res.ok) {
        throw new Error("Failed to save completion");
      }
      const json = (await res.json().catch(() => ({}))) as { xpAwarded?: number };
      setIsCompleted(true);
      trackEvent("lesson_completed_100", {
        contentType: "SHADOWING",
        contentId: clip.id,
        level: clip.difficulty,
        isGuest: false,
      });
      toast.success(
        (json.xpAwarded ?? 0) > 0
          ? `${t("practice.shadowing.completedToast")} (+${json.xpAwarded} XP)`
          : t("practice.shadowing.completedToast")
      );
    } catch {
      toast.error(t("common.actionFailed"));
    } finally {
      setMarkingComplete(false);
    }
  };

  const activeCueIndex = useMemo(
    () => findActiveCueIndex(clip.cues, currentTime),
    [clip.cues, currentTime]
  );
  const activeCue: ShadowingCue | null =
    activeCueIndex >= 0 ? clip.cues[activeCueIndex] : null;
  const isCurrentCueSaved = Boolean(
    activeCue && savedChunks.has(activeCue.en.trim().toLowerCase())
  );

  const activeTokens = useMemo(() => {
    if (!activeCue || subtitleMode === "off") return [];
    return tokenizeCueWithChunks(activeCue.en, activeCue.keyChunks);
  }, [activeCue, subtitleMode]);

  const activeRange =
    subtitleMode !== "off" && activeCue && phraseRange?.cueId === activeCue.id
      ? phraseRange
      : null;

  const selectedRangeText = useMemo(() => {
    if (!activeCue || !activeRange) return "";
    return extractCueRangeText(
      activeTokens,
      activeRange.start,
      activeRange.end ?? activeRange.start
    );
  }, [activeCue, activeRange, activeTokens]);

  const recommendedClips = useMemo(() => {
    const others = SHADOWING_CLIPS.filter(
      (c) => c.id !== clip.id && isLevelUnlocked(c.difficulty, maxUnlockedLevel)
    );
    const sameLevel = others.filter((c) => c.difficulty === clip.difficulty);
    const otherLevels = others.filter((c) => c.difficulty !== clip.difficulty);
    return [...sameLevel, ...otherLevels].slice(0, 6);
  }, [clip.id, clip.difficulty, maxUnlockedLevel]);

  const relativeElapsed = clampClipTime(currentTime, clipStart, clipEnd) - clipStart;
  const progressPercent = Math.min(
    Math.max((relativeElapsed / totalClipDuration) * 100, 0),
    100
  );
  const maxWatchedPercent = isFirstWatchLocked
    ? Math.min(
        Math.max(
          ((clampClipTime(maxWatchedTime, clipStart, clipEnd) - clipStart) /
            totalClipDuration) *
            100,
          0
        ),
        100
      )
    : 100;
  const isForwardSeekDisabled =
    isFirstWatchLocked && currentTime >= maxWatchedTime - 0.25;

  const handleSelectRate = useCallback((rate: number) => {
    setPlaybackRate(rate);
    playerRef.current?.setPlaybackRate(rate);
  }, []);

  const cycleSubtitleMode = useCallback(() => {
    setSubtitleMode((prev) =>
      prev === "off" ? "en" : prev === "en" ? "en_ar" : "off"
    );
  }, []);

  // Keyboard shortcuts (`Space`, `R`, `S`, `ArrowLeft`, `ArrowRight`)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }

      if (selectedDraft) return;

      if (e.code === "Space") {
        e.preventDefault();
        playerRef.current?.togglePlay();
      } else if (e.key === "r" || e.key === "R") {
        e.preventDefault();
        playerRef.current?.replayClip();
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        cycleSubtitleMode();
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const delta =
          e.key === "ArrowLeft" ? (isRTL ? 3 : -3) : (isRTL ? -3 : 3);
        if (
          isFirstWatchLocked &&
          delta > 0 &&
          currentTime >= maxWatchedTime - 0.25
        ) {
          notifyFirstWatchSeekLock();
          return;
        }
        playerRef.current?.seekBy(delta);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    cycleSubtitleMode,
    isRTL,
    selectedDraft,
    isFirstWatchLocked,
    currentTime,
    maxWatchedTime,
    notifyFirstWatchSeekLock,
  ]);

  const handleSelectPhraseToken = (idx: number, cue: ShadowingCue) => {
    playerRef.current?.pause();
    setPhraseRange((prev) => {
      if (!prev || prev.cueId !== cue.id || prev.end !== null) {
        return { cueId: cue.id, start: idx, end: null };
      }
      return { cueId: cue.id, start: prev.start, end: idx };
    });
  };

  const handleOpenFullCue = (cue: ShadowingCue) => {
    playerRef.current?.pause();
    const chunkText = cue.en.trim();
    if (!chunkText) return;

    setSelectedDraft({
      chunk: chunkText,
      ipa: "",
      meaningAr: cue.ar,
      meaningEn: "",
      wordType: "Phrase",
      example: cue.en,
      loading: false,
      saved: savedChunks.has(chunkText.toLowerCase()),
      guestAiNotice: false,
    });
  };

  const handleOpenToken = async (
    tokenText: string,
    cue: ShadowingCue,
    preBundled?: ShadowingKeyChunk
  ) => {
    // Pause playback gently while inspecting a word/chunk so the learner doesn't miss the clip
    playerRef.current?.pause();
    const cleaned = tokenText.trim();
    if (!cleaned) return;

    const alreadySaved = savedChunks.has(cleaned.toLowerCase());

    if (preBundled) {
      setSelectedDraft({
        chunk: preBundled.chunk,
        ipa: preBundled.ipa || "",
        meaningAr: preBundled.meaningAr,
        meaningEn: preBundled.meaningEn,
        wordType: preBundled.wordType || "Phrase",
        example: preBundled.example || cue.en,
        loading: false,
        saved: alreadySaved,
        guestAiNotice: false,
      });
      return;
    }

    if (isGuest) {
      // Never call /api/ai/translate in Guest mode (endpoint requires auth and returns 401)
      setSelectedDraft({
        chunk: cleaned,
        ipa: "",
        meaningAr: cue.ar,
        meaningEn: "",
        wordType: cleaned.includes(" ") ? "Phrase" : "Word",
        example: cue.en,
        loading: false,
        saved: alreadySaved,
        guestAiNotice: true,
      });
      return;
    }

    setSelectedDraft({
      chunk: cleaned,
      ipa: "",
      meaningAr: "",
      meaningEn: "",
      wordType: cleaned.includes(" ") ? "Phrase" : "Word",
      example: cue.en,
      loading: true,
      saved: alreadySaved,
      guestAiNotice: false,
    });

    try {
      const res = await fetch("/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chunk: cleaned }),
      });

      if (res.status === 401) {
        setSelectedDraft((prev) =>
          prev
            ? {
                ...prev,
                meaningAr: cue.ar,
                loading: false,
                guestAiNotice: true,
              }
            : null
        );
        return;
      }

      if (!res.ok) {
        throw new Error("Translation lookup failed");
      }

      const data = (await res.json()) as {
        translationAr?: string;
        meaning?: string;
        ipa?: string | null;
        wordType?: string;
        example?: string;
      };

      setSelectedDraft((prev) =>
        prev
          ? {
              ...prev,
              ipa: data.ipa || "",
              meaningAr: data.translationAr || cue.ar,
              meaningEn: data.meaning || "",
              wordType: data.wordType || (cleaned.includes(" ") ? "Phrase" : "Word"),
              example: data.example || cue.en,
              loading: false,
            }
          : null
      );
    } catch {
      setSelectedDraft((prev) =>
        prev
          ? {
              ...prev,
              meaningAr: cue.ar,
              loading: false,
            }
          : null
      );
    }
  };

  const handleSaveDraftCard = async () => {
    if (!selectedDraft) return;
    const chunkValue = selectedDraft.chunk.trim();
    const meaningEnValue = selectedDraft.meaningEn.trim();
    const meaningArValue = selectedDraft.meaningAr.trim() || null;

    if (!chunkValue || !meaningEnValue) {
      toast.error(
        isRTL
          ? "يرجى إدخال الكلمة والمعنى بالإنجليزية قبل الحفظ"
          : "Please enter the word and English meaning before saving."
      );
      return;
    }

    setSavingCard(true);
    try {
      if (isGuest) {
        const { getGuestDb, generateGuestId } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        const existing = await db.guestCards
          .where("chunk")
          .equalsIgnoreCase(chunkValue)
          .first();
        const nowIso = new Date().toISOString();

        if (existing) {
          await db.guestCards.update(existing.id, {
            meaning: meaningEnValue,
            meaningAr: meaningArValue,
            example: selectedDraft.example.trim() || existing.example || null,
            ipa: selectedDraft.ipa.trim() || existing.ipa || null,
            wordType: normalizeWordType(selectedDraft.wordType || existing.wordType),
            updatedAt: nowIso,
          });
        } else {
          await db.guestCards.add({
            id: generateGuestId(),
            chunk: chunkValue,
            ipa: selectedDraft.ipa.trim() || null,
            meaning: meaningEnValue,
            meaningAr: meaningArValue,
            example: selectedDraft.example.trim() || null,
            category: "Daily Conversation",
            wordType: normalizeWordType(selectedDraft.wordType),
            tense: "N/A",
            conclusions: null,
            language: "en-US",
            fsrsState: 0,
            stability: 0,
            difficulty: 0,
            elapsedDays: 0,
            scheduledDays: 0,
            reps: 0,
            lapses: 0,
            learningSteps: 0,
            due: nowIso,
            lastReview: null,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
        toast.success(t("reading.savedLocally"));
      } else {
        const res = await fetch("/api/cards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chunk: chunkValue,
            ipa: selectedDraft.ipa.trim() || null,
            meaning: meaningEnValue,
            meaningAr: meaningArValue,
            example: selectedDraft.example.trim() || null,
            category: "Daily Conversation",
            wordType: normalizeWordType(selectedDraft.wordType),
            tense: "N/A",
            language: "en-US",
          }),
        });
        if (!res.ok) {
          throw new Error("Failed to save card");
        }
        toast.success(t("reading.addedSuccess"));
      }

      setSavedChunks((prev) => {
        const next = new Set(prev);
        next.add(chunkValue.toLowerCase());
        return next;
      });
      setSelectedDraft((prev) => (prev ? { ...prev, saved: true } : null));
    } catch {
      toast.error(isRTL ? "تعذّر حفظ البطاقة" : "Could not save flashcard.");
    } finally {
      setSavingCard(false);
    }
  };

  const handleSeekBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const effectiveRatio = isRTL ? 1 - ratio : ratio;
    const target = clipStart + effectiveRatio * totalClipDuration;
    if (isFirstWatchLocked && target > maxWatchedTime + 0.25) {
      notifyFirstWatchSeekLock();
      return;
    }
    const safeTarget = clampFirstWatchSeekTarget(
      target,
      clipStart,
      clipEnd,
      maxWatchedTime,
      !isFirstWatchLocked
    );
    playerRef.current?.seekTo(safeTarget);
  };

  return (
    <div className="max-w-4xl w-full min-w-0 overflow-x-clip mx-auto pb-24 md:pb-14 space-y-4 sm:space-y-5 font-outfit">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button
          asChild
          variant="ghost"
          className="text-muted-foreground hover:text-foreground text-xs font-semibold gap-1.5 px-0"
        >
          <Link prefetch={false} href="/practice/shadowing">
            {isRTL ? <ArrowRight className="size-4" /> : <ArrowLeft className="size-4" />}
            {t("practice.shadowing.backToClips")}
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          {isCompleted && (
            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-bold gap-1">
              <CheckCircle2 className="size-3" />
              <span>100% ✓</span>
            </Badge>
          )}
          <Badge variant="outline" className="text-[11px] font-bold">
            {clip.difficulty}
          </Badge>
          <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 text-[11px] font-bold">
            {clip.durationSeconds}s
          </Badge>
        </div>
      </div>

      {/* Clip Title */}
      <div className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-500">
          {clip.showTitle}
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
          {isRTL ? clip.titleAr : clip.titleEn}
        </h1>
      </div>

      {/* ─── Compact Centered Cinema Studio (Toggle + 3-Box Stack) ─── */}
      <div className="max-w-xl w-full mx-auto space-y-2.5">
        {/* ─── Subtitle Mode Segmented Toggle (3 Modes) ─── */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label={t("practice.shadowing.subtitleModeLabel")}
            className="grid grid-cols-3 w-full min-w-0 sm:inline-flex sm:w-auto bg-muted/50 p-1 rounded-xl border border-border/60 gap-1 self-start"
          >
            <button
              type="button"
              onClick={() => setSubtitleMode("off")}
              className={cn(
                "min-w-0 px-1.5 sm:px-3.5 py-2 rounded-lg text-[11px] sm:text-xs font-bold leading-tight text-center transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer",
                subtitleMode === "off"
                  ? "bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <EyeOff className="size-3.5 hidden sm:block shrink-0" />
              {t("practice.shadowing.modeOff")}
            </button>
            <button
              type="button"
              onClick={() => setSubtitleMode("en")}
              className={cn(
                "min-w-0 px-1.5 sm:px-3.5 py-2 rounded-lg text-[11px] sm:text-xs font-bold leading-tight text-center transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer",
                subtitleMode === "en"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Captions className="size-3.5 hidden sm:block shrink-0" />
              {t("practice.shadowing.modeEn")}
            </button>
            <button
              type="button"
              onClick={() => setSubtitleMode("en_ar")}
              className={cn(
                "min-w-0 px-1.5 sm:px-3.5 py-2 rounded-lg text-[11px] sm:text-xs font-bold leading-tight text-center transition-all inline-flex items-center justify-center gap-1.5 cursor-pointer",
                subtitleMode === "en_ar"
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Languages className="size-3.5 hidden sm:block shrink-0" />
              {t("practice.shadowing.modeEnAr")}
            </button>
          </div>

          <p className="text-[11px] text-muted-foreground">
            {t("practice.shadowing.clickWordHint")}
          </p>
        </div>

        {/* ─── 3-Box Cinema Stack (Video + EN Box + AR Box) ─── */}
        <div
          data-testid="shadowing-cinema-stack"
          className="rounded-2xl bg-zinc-950 border border-zinc-800 p-2.5 sm:p-3 space-y-2 shadow-2xl"
        >
          {/* Box 1: Clean 16:9 Video Frame */}
          <ShadowingPlayer
            ref={playerRef}
            source={clip.source}
            posterUrl={clip.thumbnailUrl}
            maxSeekableSeconds={isFirstWatchLocked ? maxWatchedTime : undefined}
            onTimeUpdate={handlePlayerTimeUpdate}
            onPlayStateChange={handlePlayStateChange}
            onClipEnded={handleClipEnded}
          />

          {/* Box 2: Dedicated English Subtitle Box */}
          <div
            dir="ltr"
            lang="en"
            className="min-h-[112px] sm:min-h-[118px] rounded-xl border border-white/25 bg-black/90 px-3 sm:px-4 py-2.5 flex flex-col items-center justify-between gap-1.5 text-center transition-colors"
          >
            {subtitleMode === "off" ? (
              <div className="flex-1 w-full flex items-center justify-center">
                <span className="text-xs text-zinc-500 font-medium select-none">
                  {t("practice.shadowing.listeningHint")}
                </span>
              </div>
            ) : (
              <>
                <div className="min-h-[48px] sm:min-h-[54px] w-full flex items-center justify-center">
                  {activeCue ? (
                    <div className="flex flex-col items-center gap-0.5 w-full">
                      {activeCue.speaker && (
                        <span
                          data-testid="active-cue-speaker"
                          className="text-[10px] font-bold uppercase tracking-wider text-blue-300/85 leading-none select-none"
                        >
                          {activeCue.speaker}
                        </span>
                      )}
                      <p className="text-base sm:text-lg font-bold text-white leading-relaxed">
                      {activeTokens.map((tok, idx) => {
                        const isInSelectedRange = Boolean(
                          isSelectingPhrase &&
                            activeRange &&
                            idx >= Math.min(activeRange.start, activeRange.end ?? activeRange.start) &&
                            idx <= Math.max(activeRange.start, activeRange.end ?? activeRange.start)
                        );
                        if (!tok.isWord) {
                          return (
                            <span
                              key={idx}
                              className={cn(
                                isInSelectedRange &&
                                  "bg-emerald-500/35 text-emerald-100 rounded-none py-0.5"
                              )}
                            >
                              {tok.text}
                            </span>
                          );
                        }
                        const isKeyChunk = Boolean(tok.chunk);
                        const isSaved = savedChunks.has(tok.text.toLowerCase());
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              if (isSelectingPhrase) {
                                handleSelectPhraseToken(idx, activeCue);
                              } else {
                                void handleOpenToken(tok.text, activeCue, tok.chunk);
                              }
                            }}
                            className={cn(
                              "rounded px-1 py-0.5 transition-colors cursor-pointer inline",
                              isInSelectedRange
                                ? "bg-emerald-500/40 text-emerald-100 ring-1 ring-emerald-400/70"
                                : isKeyChunk
                                ? "bg-blue-500/25 text-blue-200 underline decoration-blue-400/70 decoration-2 underline-offset-4 hover:bg-blue-500/40"
                                : "hover:bg-white/15 hover:text-blue-200",
                              isSaved && !isInSelectedRange && "ring-1 ring-emerald-400/60"
                            )}
                          >
                            {tok.text}
                          </button>
                        );
                      })}
                      </p>
                    </div>
                  ) : (
                    <span
                      className="text-xs text-zinc-600 select-none"
                      aria-hidden="true"
                    >
                      ···
                    </span>
                  )}
                </div>

                {/* Compact Phrase / Full-Sentence Capture Bar — stays mounted across silent gaps */}
                <div
                  dir={isRTL ? "rtl" : "ltr"}
                  data-testid="shadowing-capture-bar"
                  className="min-h-[34px] w-full flex flex-wrap items-center justify-center gap-1.5 pt-1.5 border-t border-white/10"
                >
                  {isSelectingPhrase && activeCue ? (
                    selectedRangeText ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const phrase = selectedRangeText;
                            setIsSelectingPhrase(false);
                            setPhraseRange(null);
                            void handleOpenToken(phrase, activeCue);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors cursor-pointer max-w-[260px]"
                        >
                          <BookmarkPlus className="size-3.5 shrink-0" />
                          <span className="truncate">
                            {t("practice.shadowing.saveSelectedPhrase")}: &ldquo;{selectedRangeText}&rdquo;
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => speak(selectedRangeText)}
                          aria-label={t("reading.tts")}
                          title={t("reading.tts")}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          <Volume2 className="size-3.5 text-blue-400" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSelectingPhrase(false);
                            setPhraseRange(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          <X className="size-3.5" />
                          {t("practice.shadowing.cancelSelection")}
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="text-[11px] text-emerald-300 font-medium px-2">
                          {t("practice.shadowing.selectPhraseHint")}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setIsSelectingPhrase(false);
                            setPhraseRange(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-[11px] font-semibold transition-colors cursor-pointer"
                        >
                          <X className="size-3.5" />
                          {t("practice.shadowing.cancelSelection")}
                        </button>
                      </>
                    )
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={!activeCue}
                        onClick={() => {
                          if (!activeCue) return;
                          handleOpenFullCue(activeCue);
                        }}
                        className={cn(
                          "inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg border text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none",
                          isCurrentCueSaved
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                            : "border-blue-500/40 bg-blue-600/20 hover:bg-blue-600/35 text-blue-200"
                        )}
                      >
                        {isCurrentCueSaved ? (
                          <Check className="size-3.5 shrink-0" />
                        ) : (
                          <BookmarkPlus className="size-3.5 shrink-0" />
                        )}
                        {t("practice.shadowing.saveFullSentence")}
                      </button>
                      <button
                        type="button"
                        disabled={!activeCue}
                        onClick={() => {
                          if (!activeCue) return;
                          playerRef.current?.pause();
                          setIsSelectingPhrase(true);
                          setPhraseRange(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none"
                      >
                        <Highlighter className="size-3.5 text-emerald-400 shrink-0" />
                        {t("practice.shadowing.selectPhrase")}
                      </button>
                      <button
                        type="button"
                        disabled={!activeCue}
                        onClick={() => {
                          if (!activeCue) return;
                          speak(activeCue.en);
                        }}
                        aria-label={t("practice.shadowing.listenLine")}
                        title={t("practice.shadowing.listenLine")}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none"
                      >
                        <Volume2 className="size-3.5 text-blue-400" />
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          {/* Box 3: Dedicated Arabic Subtitle Box */}
          <div
            dir="rtl"
            lang="ar"
            className="min-h-[50px] sm:min-h-[56px] rounded-xl border border-white/20 bg-black/90 px-3 sm:px-4 py-2 flex items-center justify-center text-center transition-colors"
          >
            {subtitleMode === "en_ar" ? (
              activeCue ? (
                <p className="text-sm sm:text-base font-medium text-zinc-200 leading-relaxed">
                  {activeCue.ar}
                </p>
              ) : (
                <span className="text-xs text-zinc-600 select-none">···</span>
              )
            ) : (
              <span className="text-xs text-zinc-600 font-medium select-none">
                {subtitleMode === "en"
                  ? t("practice.shadowing.arabicHiddenHint")
                  : ""}
              </span>
            )}
          </div>

          {/* ─── Smooth Playback Controls Bar ─── */}
          <div className="pt-1.5 space-y-2">
            {/* Progress Bar scoped to 30s window */}
            <div className="space-y-1">
              <div className="flex items-center gap-3 text-[11px] font-mono text-zinc-400">
                <span className="w-9 text-right tabular-nums">
                  {formatClipSeconds(relativeElapsed)}
                </span>
                <div
                  onClick={handleSeekBarClick}
                  role="slider"
                  aria-label="Clip progress"
                  aria-valuemin={0}
                  aria-valuemax={totalClipDuration}
                  aria-valuenow={Math.round(relativeElapsed)}
                  tabIndex={0}
                  className="relative flex-1 h-2 bg-zinc-800 rounded-full overflow-hidden cursor-pointer group"
                >
                  {isFirstWatchLocked && maxWatchedPercent > 0 && (
                    <div
                      className="absolute inset-y-0 left-0 bg-blue-500/25 rounded-full"
                      style={{ width: `${maxWatchedPercent}%` }}
                    />
                  )}
                  <div
                    className="relative h-full bg-blue-500 transition-[width] duration-75 rounded-full"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <span className="w-9 tabular-nums">
                  {formatClipSeconds(totalClipDuration)}
                </span>
              </div>

              {isFirstWatchLocked && (
                <div className="flex items-center gap-1.5 text-[11px] text-amber-300/90 px-1">
                  <Lock className="size-3 shrink-0" />
                  <span>{t("practice.shadowing.firstWatchLockHint")}</span>
                </div>
              )}
            </div>

            {/* Buttons Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5" dir="ltr">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => playerRef.current?.togglePlay()}
                  className="h-9 px-3.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl gap-1.5 cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="size-4" />
                      {t("practice.shadowing.pause")}
                    </>
                  ) : (
                    <>
                      <Play className="size-4" />
                      {t("practice.shadowing.play")}
                    </>
                  )}
                </Button>

                <button
                  type="button"
                  onClick={() => playerRef.current?.seekBy(-3)}
                  className="inline-flex items-center justify-center h-9 px-2.5 text-xs font-semibold border border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 hover:text-white rounded-xl gap-1 cursor-pointer transition-colors"
                  title="-3s"
                >
                  <StepBack className="size-3.5" />
                  <span>-3s</span>
                </button>

                <button
                  type="button"
                  disabled={isForwardSeekDisabled}
                  onClick={() => {
                    if (isForwardSeekDisabled) {
                      notifyFirstWatchSeekLock();
                      return;
                    }
                    playerRef.current?.seekBy(3);
                  }}
                  className={cn(
                    "inline-flex items-center justify-center h-9 px-2.5 text-xs font-semibold border rounded-xl gap-1 transition-colors",
                    isForwardSeekDisabled
                      ? "border-zinc-800 bg-zinc-900/50 text-zinc-500 cursor-not-allowed opacity-60"
                      : "border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 hover:text-white cursor-pointer"
                  )}
                  title={
                    isForwardSeekDisabled
                      ? t("practice.shadowing.firstWatchLockHint")
                      : "+3s"
                  }
                >
                  {isForwardSeekDisabled && <Lock className="size-3" />}
                  <span>+3s</span>
                  <StepForward className="size-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => playerRef.current?.replayClip()}
                  className="inline-flex items-center justify-center h-9 px-2.5 text-xs font-semibold border border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800 hover:text-white rounded-xl gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="size-3.5" />
                  <span className="hidden sm:inline">{t("practice.shadowing.replay")}</span>
                </button>
              </div>

              {/* Speed Switcher */}
              <div className="flex items-center gap-1 bg-zinc-900 p-1 rounded-xl border border-zinc-800">
                {PLAYBACK_RATES.map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => handleSelectRate(rate)}
                    className={cn(
                      "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer",
                      playbackRate === rate
                        ? "bg-blue-600 text-white"
                        : "text-zinc-400 hover:text-white"
                    )}
                  >
                    {rate === 1 ? "1.0x" : `${rate}x`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ─── Scene 100% Completion Gate ─── */}
      <Card
        className={cn(
          "rounded-2xl border shadow-sm",
          isCompleted
            ? "border-emerald-500/30 bg-emerald-500/5"
            : "border-border/60 bg-card"
        )}
      >
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="text-xs font-bold text-foreground flex items-center gap-1.5">
              <CheckCircle2
                className={cn(
                  "size-4 shrink-0",
                  isCompleted
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-muted-foreground"
                )}
              />
              <span>
                {isCompleted
                  ? t("practice.shadowing.completedBadge")
                  : t("practice.shadowing.completionProgress", {
                      covered: visitedCueCount,
                      total: clip.cues.length,
                    })}
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground">
              {t("practice.shadowing.completionHint")}
            </p>
          </div>

          {isCompleted ? (
            <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-xs font-bold py-1.5 px-3 gap-1.5 self-start sm:self-center shrink-0">
              <Check className="size-3.5" />
              <span>100% ✓</span>
            </Badge>
          ) : (
            <Button
              type="button"
              size="sm"
              disabled={!completionEligible || markingComplete}
              onClick={() => void handleMarkCompleted()}
              className="h-9 rounded-xl bg-emerald-600 text-white hover:bg-emerald-500 font-bold text-xs gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
            >
              {markingComplete ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="size-3.5" />
              )}
              <span>{t("practice.shadowing.markCompleted")}</span>
            </Button>
          )}
        </CardContent>
      </Card>

      {/* ─── Scene Script Panel ─── */}
      <Card className="border-border/60 bg-card rounded-2xl">
        <CardContent className="p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-foreground">
                {t("practice.shadowing.scriptTitle")}
              </h2>
              {isScriptOpen && subtitleMode !== "off" && (
                <p className="text-[11px] text-muted-foreground">
                  {t("practice.shadowing.scriptHint")}
                </p>
              )}
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              aria-expanded={isScriptOpen}
              onClick={() => setIsScriptOpen((prev) => !prev)}
              className="h-8 px-3 rounded-xl text-xs font-semibold gap-1.5 cursor-pointer"
            >
              <span>
                {isScriptOpen
                  ? t("practice.shadowing.hideScript")
                  : `${t("practice.shadowing.showScript")} (${clip.cues.length})`}
              </span>
              {isScriptOpen ? (
                <ChevronUp className="size-3.5" />
              ) : (
                <ChevronDown className="size-3.5" />
              )}
            </Button>
          </div>

          {!isScriptOpen ? null : subtitleMode === "off" ? (
            <div className="rounded-xl border border-dashed border-border/70 bg-muted/20 p-6 text-center space-y-3">
              <EyeOff className="size-6 text-muted-foreground mx-auto" />
              <p className="text-xs text-muted-foreground max-w-md mx-auto">
                {t("practice.shadowing.scriptHiddenDesc")}
              </p>
              <div className="flex items-center justify-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSubtitleMode("en")}
                  className="text-xs rounded-xl cursor-pointer"
                >
                  {t("practice.shadowing.modeEn")}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setSubtitleMode("en_ar")}
                  className="text-xs rounded-xl bg-blue-600 text-white hover:bg-blue-500 cursor-pointer"
                >
                  {t("practice.shadowing.modeEnAr")}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {clip.cues.map((cue, index) => {
                const isActive = index === activeCueIndex;
                const isCueSaved = savedChunks.has(cue.en.trim().toLowerCase());
                const isCueLocked =
                  isFirstWatchLocked && cue.start > maxWatchedTime + 0.25;
                return (
                  <div
                    key={cue.id}
                    className={cn(
                      "w-full rounded-xl border p-3 transition-all flex items-start justify-between gap-3",
                      isActive
                        ? "border-blue-500/60 bg-blue-500/10 shadow-sm"
                        : isCueLocked
                        ? "border-border/40 bg-muted/10 opacity-70"
                        : "border-border/50 bg-muted/20 hover:bg-muted/60"
                    )}
                  >
                    <button
                      type="button"
                      disabled={isCueLocked}
                      title={
                        isCueLocked
                          ? t("practice.shadowing.lockedCueHint")
                          : undefined
                      }
                      onClick={() => {
                        if (isCueLocked) {
                          notifyFirstWatchSeekLock();
                          return;
                        }
                        playerRef.current?.seekTo(Math.max(clipStart, cue.start - 0.15));
                        playerRef.current?.play();
                      }}
                      className={cn(
                        "flex-1 min-w-0 text-start flex flex-col gap-1",
                        isCueLocked ? "cursor-not-allowed" : "cursor-pointer"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                        <span className="font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                          {cue.speaker || `Line ${index + 1}`}
                        </span>
                        <span className="font-mono tabular-nums inline-flex items-center gap-1">
                          {isCueLocked && <Lock className="size-3" />}
                          {formatClipSeconds(cue.start - clipStart)}
                        </span>
                      </div>
                      <p dir="ltr" className="text-sm font-semibold text-foreground text-start">
                        {cue.en}
                      </p>
                      {subtitleMode === "en_ar" && (
                        <p dir="rtl" className="text-xs text-muted-foreground text-start">
                          {cue.ar}
                        </p>
                      )}
                    </button>

                    <div className="shrink-0 flex items-center gap-1 pt-0.5">
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={t("practice.shadowing.listenLine")}
                        title={t("practice.shadowing.listenLine")}
                        onClick={() => speak(cue.en)}
                        className="size-8 rounded-lg text-muted-foreground hover:text-blue-500 cursor-pointer"
                      >
                        <Volume2 className="size-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        aria-label={t("practice.shadowing.saveFullSentence")}
                        title={t("practice.shadowing.saveFullSentence")}
                        onClick={() => handleOpenFullCue(cue)}
                        className={cn(
                          "size-8 rounded-lg cursor-pointer",
                          isCueSaved
                            ? "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10"
                            : "text-muted-foreground hover:text-blue-500"
                        )}
                      >
                        {isCueSaved ? (
                          <Check className="size-4" />
                        ) : (
                          <BookmarkPlus className="size-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ─── Next / More Clips Strip ─── */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-foreground">
            {t("practice.shadowing.moreClipsTitle")}
          </h2>
          <Link
            prefetch={false}
            href={`/practice/shadowing?level=${maxUnlockedLevel}`}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
          >
            {t("reading.all")} (
            {
              SHADOWING_CLIPS.filter((c) =>
                isLevelUnlocked(c.difficulty, maxUnlockedLevel)
              ).length
            }
            )
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {recommendedClips.map((other) => (
            <Link
              key={other.id}
              prefetch={false}
              href={`/practice/shadowing/${encodeURIComponent(other.id)}`}
              className="rounded-xl border border-border/60 bg-card hover:border-blue-500/40 hover:bg-muted/40 transition-colors overflow-hidden group min-w-0"
            >
              <div className="relative aspect-video bg-zinc-950 overflow-hidden">
                <Image
                  src={other.thumbnailUrl}
                  alt={isRTL ? other.titleAr : other.titleEn}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, 33vw"
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                  unoptimized
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15" />
                <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between text-[10px] font-bold text-white">
                  <span className="px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-sm">
                    {other.difficulty}
                  </span>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/60 backdrop-blur-sm">
                    <Clock className="size-2.5" />
                    {other.durationSeconds}s
                  </span>
                </div>
              </div>
              <div className="p-2.5 space-y-0.5">
                <p className="text-xs font-bold text-foreground truncate">
                  {isRTL ? other.titleAr : other.titleEn}
                </p>
                <p className="text-[10px] text-muted-foreground truncate">
                  {other.showTitle}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ─── Click-to-Save Chunk / Word Modal ─── */}
      <Dialog
        open={Boolean(selectedDraft)}
        onOpenChange={(open) => {
          if (!open) setSelectedDraft(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2 pr-6">
              <span dir="ltr" className="font-extrabold text-xl text-foreground">
                {selectedDraft?.chunk}
              </span>
              {selectedDraft && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => speak(selectedDraft.chunk)}
                  className="rounded-xl gap-1.5 shrink-0 cursor-pointer"
                >
                  <Volume2 className="size-4 text-blue-500" />
                  {t("reading.tts")}
                </Button>
              )}
            </DialogTitle>
            <DialogDescription asChild>
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                {selectedDraft?.ipa ? (
                  <span dir="ltr" className="font-mono text-xs text-blue-500">
                    {selectedDraft.ipa}
                  </span>
                ) : null}
                <WordTypeBadge
                  wordType={selectedDraft?.wordType}
                  size="sm"
                  locale={isRTL ? "ar" : "en"}
                />
              </div>
            </DialogDescription>
          </DialogHeader>

          {selectedDraft?.loading ? (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-muted-foreground">
              <Loader2 className="size-6 animate-spin text-blue-500" />
              <span className="text-xs">
                {isRTL ? "جاري جلب الترجمة..." : "Looking up translation..."}
              </span>
            </div>
          ) : (
            selectedDraft && (
              <div className="space-y-4 pt-1">
                {selectedDraft.guestAiNotice && (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 flex items-start gap-2.5 text-xs">
                    <Lock className="size-4 text-amber-500 shrink-0 mt-0.5" />
                    <div className="flex-1 space-y-2">
                      <p className="text-foreground/90 leading-relaxed">
                        {t("auth.shadowingAiGuestNotice")}
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedDraft(null);
                          openModal(t("auth.shadowingAiGuestNotice"));
                        }}
                        className="h-7 px-3 text-[11px] font-bold rounded-lg border-amber-500/40 hover:bg-amber-500/20 cursor-pointer"
                      >
                        {t("auth.signInWithEmailCta")}
                      </Button>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="shadowing-chunk" className="text-xs font-semibold">
                    {t("practice.shadowing.chunkLabel")}
                  </Label>
                  <Input
                    id="shadowing-chunk"
                    dir="ltr"
                    value={selectedDraft.chunk}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSelectedDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              chunk: val,
                              saved: savedChunks.has(val.trim().toLowerCase()),
                            }
                          : null
                      );
                    }}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="shadowing-meaning-en" className="text-xs font-semibold">
                    {isRTL ? "المعنى بالإنجليزية" : "English Meaning"}
                  </Label>
                  <Input
                    id="shadowing-meaning-en"
                    dir="ltr"
                    value={selectedDraft.meaningEn}
                    placeholder={
                      isRTL
                        ? "اكتب المعنى المختصر بالإنجليزية..."
                        : "Short English meaning..."
                    }
                    onChange={(e) =>
                      setSelectedDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              meaningEn: e.target.value,
                              saved: false,
                            }
                          : null
                      )
                    }
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="shadowing-meaning-ar" className="text-xs font-semibold">
                    {isRTL ? "المعنى بالعربية" : "Arabic Meaning"}
                  </Label>
                  <ArabicHint
                    meaningAr={selectedDraft.meaningAr}
                    showToggleWhenEmpty
                    className="w-full items-center"
                  >
                    <Input
                      id="shadowing-meaning-ar"
                      dir="rtl"
                      lang="ar"
                      value={selectedDraft.meaningAr}
                      placeholder={
                        isRTL ? "المعنى بالعربية (اختياري)" : "Arabic meaning (optional)"
                      }
                      onChange={(e) =>
                        setSelectedDraft((prev) =>
                          prev
                            ? {
                                ...prev,
                                meaningAr: e.target.value,
                                saved: false,
                              }
                            : null
                        )
                      }
                    />
                  </ArabicHint>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="shadowing-example" className="text-xs font-semibold">
                    {isRTL ? "جملة السياق" : "Context Sentence"}
                  </Label>
                  <Input
                    id="shadowing-example"
                    dir="ltr"
                    value={selectedDraft.example}
                    onChange={(e) =>
                      setSelectedDraft((prev) =>
                        prev ? { ...prev, example: e.target.value, saved: false } : null
                      )
                    }
                  />
                </div>

                <Button
                  type="button"
                  disabled={savingCard || selectedDraft.saved}
                  onClick={handleSaveDraftCard}
                  className={cn(
                    "w-full font-bold rounded-xl py-5 gap-2 cursor-pointer",
                    selectedDraft.saved
                      ? "bg-emerald-600 hover:bg-emerald-600 text-white"
                      : "bg-blue-600 hover:bg-blue-500 text-white"
                  )}
                >
                  {savingCard ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : selectedDraft.saved ? (
                    <Check className="size-4" />
                  ) : (
                    <BookmarkPlus className="size-4" />
                  )}
                  {selectedDraft.saved
                    ? t("practice.shadowing.savedToDeck")
                    : t("practice.shadowing.saveToDeck")}
                </Button>
              </div>
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
