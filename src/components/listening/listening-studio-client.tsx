"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  BookmarkPlus,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Captions,
  GraduationCap,
  Headphones,
  Highlighter,
  Loader2,
  Lock,
  NotebookPen,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import type {
  ListeningKeyChunk,
  ListeningSegment,
  ListeningTrack,
} from "@/data/listening-tracks";
import type { ShadowingKeyChunk } from "@/data/shadowing-clips";
import { resolveStaticMediaUrl } from "@/lib/media-cdn";
import { useTranslation } from "@/hooks/use-translation";
import { SpeakingLink } from "@/components/discord/practice";
import { trackEvent } from "@/lib/analytics";
import { normalizeCategory } from "@/lib/category-normalizer";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import { normalizeWordType } from "@/lib/word-type";
import { ArabicHint } from "@/components/shared/arabic-hint";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import {
  accumulateListenedSeconds,
  canCompleteListeningTrack,
  findActiveListeningSegmentIndex,
  formatListeningTime,
  hasAttemptedListeningTrack,
  hasReachedFirstListenThreshold,
  markListeningTrackAttempted,
} from "@/lib/listening-progress";
import {
  extractCueRangeText,
  tokenizeCueWithChunks,
} from "@/lib/shadowing-utils";
import { createNewCardFields } from "@/lib/srs";
import { stopSpeaking } from "@/lib/tts";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { cn } from "@/lib/utils";
import {
  ListeningSpeakerStage,
  getSpeakerAccentByIndex,
  primeAudioAnalyser,
} from "./listening-speaker-stage";
import { GrammarInContextDialog } from "./grammar-in-context-dialog";
import { prepareListeningQuiz } from "@/lib/listening-quiz";
import {
  FocusedCourseExam,
  type CourseExamQuestion,
  type CourseExamResult,
} from "@/components/tests/focused-course-exam";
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

type TranscriptMode = "off" | "en" | "en-ar";

interface TranscriptCardDraft {
  key: string;
  chunk: string;
  ipa: string;
  meaningEn: string;
  meaningAr: string;
  example: string;
  wordType: string;
}

const EMPTY_SAVED_CHUNKS: string[] = [];
const PLAYBACK_RATES = [0.75, 0.85, 1] as const;

export interface ListeningStudioClientProps {
  speakingEnabled?: boolean;
  track: ListeningTrack;
  isGuest: boolean;
  isStaff?: boolean;
  initialCompleted?: boolean;
  initialSavedChunks?: string[];
}

export function ListeningStudioClient({
  track,
  speakingEnabled,
  isGuest,
  isStaff = false,
  initialCompleted = false,
  initialSavedChunks = EMPTY_SAVED_CHUNKS,
}: ListeningStudioClientProps) {
  const { t, isRTL } = useTranslation();
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const prevAudioTimeRef = useRef(0);
  const listenedSecondsRef = useRef(0);
  const maxListenedTimeRef = useRef(
    initialCompleted || isStaff ? track.durationSec : 0
  );
  const hasLoggedPlayRef = useRef(false);

  const [hasCompletedFirstListen, setHasCompletedFirstListen] =
    useState<boolean>(initialCompleted || isStaff);
  const [hasAttemptedExam, setHasAttemptedExam] =
    useState<boolean>(initialCompleted || isStaff);
  const [prevInitialCompleted, setPrevInitialCompleted] =
    useState<boolean>(initialCompleted);
  const [isCompleted, setIsCompleted] = useState<boolean>(initialCompleted);
  const [maxListenedTime, setMaxListenedTime] = useState<number>(
    initialCompleted || isStaff ? track.durationSec : 0
  );
  if (!isGuest && initialCompleted !== prevInitialCompleted) {
    setPrevInitialCompleted(initialCompleted);
    if (initialCompleted) {
      setHasCompletedFirstListen(true);
      setHasAttemptedExam(true);
      setIsCompleted(true);
      setMaxListenedTime(track.durationSec);
    }
  }

  const [savedChunks, setSavedChunks] = useState<string[]>(() =>
    initialSavedChunks.map((c) => c.toLowerCase())
  );
  const [prevSavedProp, setPrevSavedProp] =
    useState<string[]>(initialSavedChunks);
  if (!isGuest && initialSavedChunks !== prevSavedProp) {
    setPrevSavedProp(initialSavedChunks);
    setSavedChunks(initialSavedChunks.map((c) => c.toLowerCase()));
  }

  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [audioDuration, setAudioDuration] = useState(track.durationSec);
  const [listenedSeconds, setListenedSeconds] = useState(0);
  const [transcriptMode, setTranscriptMode] = useState<TranscriptMode>("off");
  const [savingChunk, setSavingChunk] = useState<string | null>(null);
  const [examQuestions, setExamQuestions] = useState<CourseExamQuestion[] | null>(null);
  const [isGrammarOpen, setIsGrammarOpen] = useState(false);
  const [isQuizBannerDismissed, setIsQuizBannerDismissed] = useState(false);
  const [selectingSegmentId, setSelectingSegmentId] = useState<string | null>(
    null
  );
  const [phraseRange, setPhraseRange] = useState<{
    start: number;
    end: number | null;
  } | null>(null);
  const [transcriptDraft, setTranscriptDraft] =
    useState<TranscriptCardDraft | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);

  // Guest Dexie hydration for completion status & saved FSRS chunks
  useEffect(() => {
    if (!isGuest) return;
    let active = true;

    import("@/lib/db/guest-db")
      .then(async ({ getGuestDb }) => {
        const db = getGuestDb();
        if (
          db.guestLessonCompletions &&
          typeof db.guestLessonCompletions.get === "function"
        ) {
          const existing = await db.guestLessonCompletions.get(
            `LISTENING:${track.id}`
          );
          if (
            active &&
            existing &&
            typeof existing.score === "number" &&
            existing.score >= 80
          ) {
            setHasCompletedFirstListen(true);
            setHasAttemptedExam(true);
            setIsCompleted(true);
            maxListenedTimeRef.current = track.durationSec;
            setMaxListenedTime(track.durationSec);
          }
        }

        const chunkNames = Array.from(
          new Set([
            ...track.keyChunks.map((k) => k.chunk),
            ...track.segments.map((s) => s.text.trim()),
          ])
        ).filter(Boolean);
        if (chunkNames.length > 0 && db.guestCards) {
          const rows =
            typeof db.guestCards.where === "function"
              ? await db.guestCards
                  .where("chunk")
                  .anyOfIgnoreCase(chunkNames)
                  .toArray()
              : await db.guestCards.toArray();
          if (active) {
            const matched = rows
              .filter((row) =>
                chunkNames.some(
                  (c) => c.toLowerCase() === row.chunk.toLowerCase()
                )
              )
              .map((row) => row.chunk.toLowerCase());
            if (matched.length > 0) {
              setSavedChunks((prev) =>
                Array.from(new Set([...prev, ...matched]))
              );
            }
          }
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isGuest, track.id, track.keyChunks, track.segments, track.durationSec]);

  useEffect(() => {
    return () => {
      stopSpeaking();
    };
  }, []);

  const savedSet = useMemo(() => new Set(savedChunks), [savedChunks]);
  const effectiveDuration =
    Number.isFinite(audioDuration) && audioDuration > 0
      ? audioDuration
      : track.durationSec;

  useEffect(() => {
    if (!hasAttemptedListeningTrack(track.id)) return;
    const timer = setTimeout(() => {
      setHasAttemptedExam(true);
      setHasCompletedFirstListen(true);
      maxListenedTimeRef.current = Math.max(
        maxListenedTimeRef.current,
        effectiveDuration
      );
      setMaxListenedTime((prev) => Math.max(prev, effectiveDuration));
    }, 0);
    return () => clearTimeout(timer);
  }, [track.id, effectiveDuration]);

  const isStudyUnlocked = isCompleted || hasAttemptedExam || isStaff;
  const firstListenTargetSec = Math.max(1, Math.floor(effectiveDuration * 0.8));
  const listenProgressPercent = hasCompletedFirstListen
    ? 100
    : Math.min(Math.round((listenedSeconds / firstListenTargetSec) * 100), 99);
  const playerPercent =
    effectiveDuration > 0
      ? Math.min(Math.round((currentTime / effectiveDuration) * 100), 100)
      : 0;

  const activeSegmentIndex = useMemo(
    () => findActiveListeningSegmentIndex(track.segments, currentTime),
    [track.segments, currentTime]
  );

  const activeSpeaker = useMemo(() => {
    if (activeSegmentIndex < 0) return null;
    const seg = track.segments[activeSegmentIndex];
    if (!seg) return null;
    return track.speakers.find((s) => s.id === seg.speaker) ?? null;
  }, [activeSegmentIndex, track.segments, track.speakers]);

  const startExam = () => {
    setExamQuestions(prepareListeningQuiz(track.comprehensionQuestions));
  };

  const syncPlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  };

  const togglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      // Prime the Web Audio analyser inside the user gesture (required on iOS Safari)
      primeAudioAnalyser(audio);
      audio.playbackRate = playbackRate;
      void audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  const seekTo = useCallback(
    (targetSeconds: number, playAfterSeek = false) => {
      const audio = audioRef.current;
      if (!audio) return;
      const upper = hasCompletedFirstListen
        ? effectiveDuration
        : Math.min(effectiveDuration, Math.max(0, maxListenedTimeRef.current));
      if (
        !hasCompletedFirstListen &&
        targetSeconds > upper + 0.25 &&
        currentTime >= upper - 0.25
      ) {
        return;
      }
      const clamped = Math.max(0, Math.min(targetSeconds, upper));
      audio.currentTime = clamped;
      prevAudioTimeRef.current = clamped;
      setCurrentTime(clamped);
      if (playAfterSeek) {
        primeAudioAnalyser(audio);
        audio.playbackRate = playbackRate;
        void audio.play().catch(() => {});
      }
    },
    [currentTime, effectiveDuration, hasCompletedFirstListen, playbackRate]
  );

  const handleAudioPlay = () => {
    setIsPlaying(true);
    if (!hasLoggedPlayRef.current) {
      hasLoggedPlayRef.current = true;
      trackEvent("listening_played", {
        trackId: track.id,
        level: track.level,
        isGuest,
      });
    }
  };

  const handleAudioTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.playbackRate !== playbackRate) {
      audio.playbackRate = playbackRate;
    }
    const nextTime = Number.isFinite(audio.currentTime) ? audio.currentTime : 0;
    const prevTime = prevAudioTimeRef.current;
    const dt = nextTime - prevTime;

    const updatedListened = accumulateListenedSeconds(
      listenedSecondsRef.current,
      prevTime,
      nextTime,
      playbackRate
    );

    if (
      dt > 0 &&
      dt <= 2.5 * playbackRate &&
      playbackRate > 0 &&
      playbackRate <= 2 &&
      prevTime <= maxListenedTimeRef.current + 1.0
    ) {
      const nextMax = Math.max(
        maxListenedTimeRef.current,
        Math.min(nextTime, effectiveDuration)
      );
      maxListenedTimeRef.current = nextMax;
      setMaxListenedTime(nextMax);
    }

    prevAudioTimeRef.current = nextTime;
    listenedSecondsRef.current = updatedListened;
    setCurrentTime(nextTime);
    setListenedSeconds(updatedListened);

    if (
      !hasCompletedFirstListen &&
      hasReachedFirstListenThreshold(updatedListened, effectiveDuration, false)
    ) {
      setHasCompletedFirstListen(true);
      setIsQuizBannerDismissed(false);
      maxListenedTimeRef.current = effectiveDuration;
      setMaxListenedTime(effectiveDuration);
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
    if (
      !hasCompletedFirstListen &&
      hasReachedFirstListenThreshold(
        listenedSecondsRef.current,
        effectiveDuration,
        true
      )
    ) {
      setHasCompletedFirstListen(true);
      setIsQuizBannerDismissed(false);
      maxListenedTimeRef.current = effectiveDuration;
      setMaxListenedTime(effectiveDuration);
    }
  };

  const persistListeningCard = async (payload: {
    chunk: string;
    ipa?: string | null;
    meaning: string;
    meaningAr?: string | null;
    example?: string | null;
    wordType?: string | null;
  }): Promise<boolean> => {
    const trimmedChunk = payload.chunk.trim();
    const key = normalizeChunkKey(trimmedChunk);
    const lower = trimmedChunk.toLowerCase();
    if (!trimmedChunk || !payload.meaning.trim()) return false;

    const category = normalizeCategory("Listening Course");

    if (isGuest) {
      const { getGuestDb, generateGuestId } = await import("@/lib/db/guest-db");
      const db = getGuestDb();
      const allCards =
        typeof db.guestCards.toArray === "function"
          ? await db.guestCards.toArray()
          : [];
      const existingMatch = allCards.find(
        (row) => normalizeChunkKey(row.chunk) === key
      );

      if (!existingMatch) {
        const now = new Date().toISOString();
        const baseSrs = createNewCardFields();
        await db.guestCards.add({
          id: generateGuestId(),
          chunk: trimmedChunk,
          ipa: payload.ipa || undefined,
          meaning: payload.meaning,
          meaningAr: payload.meaningAr?.trim() || null,
          example: payload.example || undefined,
          category,
          wordType: normalizeWordType(payload.wordType),
          tense: "N/A",
          conclusions: undefined,
          language: "en-US",
          imageRef: undefined,
          imageUrl: undefined,
          audioUrl: undefined,
          fsrsState: baseSrs.fsrsState,
          stability: baseSrs.stability,
          difficulty: baseSrs.difficulty,
          elapsedDays: baseSrs.elapsedDays,
          scheduledDays: baseSrs.scheduledDays,
          reps: baseSrs.reps,
          lapses: baseSrs.lapses,
          learningSteps: baseSrs.learningSteps,
          due: baseSrs.due.toISOString(),
          lastReview: null,
          createdAt: now,
          updatedAt: now,
        });
        window.dispatchEvent(
          new CustomEvent("chunkmaster-due-changed", { detail: { delta: 1 } })
        );
      }

      setSavedChunks((prev) =>
        prev.includes(lower) ? prev : [...prev, lower]
      );
      toast.success(t("reading.savedLocally"));
      return true;
    }

    const res = await fetch("/api/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chunk: trimmedChunk,
        ipa: payload.ipa || null,
        meaning: payload.meaning,
        meaningAr: payload.meaningAr?.trim() || null,
        example: payload.example || null,
        category,
        wordType: normalizeWordType(payload.wordType),
        tense: "N/A",
        language: "en-US",
      }),
    });

    if (!res.ok) {
      throw new Error(t("cards.saveError"));
    }

    const data = (await res.json().catch(() => ({}))) as {
      alreadyExists?: boolean;
    };

    if (res.status === 201 && !data.alreadyExists) {
      window.dispatchEvent(
        new CustomEvent("chunkmaster-due-changed", { detail: { delta: 1 } })
      );
      toast.success(t("reading.addedSuccess"));
    } else {
      toast.info(t("vocabulary.alreadyInFsrs"));
    }

    setSavedChunks((prev) =>
      prev.includes(lower) ? prev : [...prev, lower]
    );
    return true;
  };

  const handleSaveChunk = async (item: ListeningKeyChunk) => {
    const lower = item.chunk.toLowerCase();
    if (savedSet.has(lower) || savingChunk) return;

    setSavingChunk(lower);
    try {
      await persistListeningCard({
        chunk: item.chunk,
        ipa: item.ipa || null,
        meaning: item.meaningEn,
        meaningAr: item.meaningAr,
        example: item.example || null,
        wordType: item.wordType || "N/A",
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("cards.saveError"));
    } finally {
      setSavingChunk(null);
    }
  };

  const toggleSelectPhraseForSegment = (segId: string) => {
    if (selectingSegmentId === segId) {
      setSelectingSegmentId(null);
      setPhraseRange(null);
      return;
    }
    setSelectingSegmentId(segId);
    setPhraseRange(null);
  };

  const handleSelectPhraseToken = (segId: string, tokenIdx: number) => {
    setSelectingSegmentId(segId);
    setPhraseRange((prev) => {
      if (!prev || selectingSegmentId !== segId || prev.end !== null) {
        return { start: tokenIdx, end: null };
      }
      return { start: prev.start, end: tokenIdx };
    });
  };

  const openFullSentenceDraft = (seg: ListeningSegment) => {
    const sentence = seg.text.trim();
    if (!sentence) return;
    setTranscriptDraft({
      key: `seg:${seg.id}:${sentence.toLowerCase()}`,
      chunk: sentence,
      ipa: "",
      meaningEn: "",
      meaningAr: seg.translationAr,
      example: sentence,
      wordType: "sentence",
    });
  };

  const openTokenDraft = (
    tokenText: string,
    seg: ListeningSegment,
    matchedChunk?: ShadowingKeyChunk
  ) => {
    const cleaned = tokenText.trim();
    if (!cleaned) return;

    if (matchedChunk) {
      setTranscriptDraft({
        key: `chunk:${seg.id}:${matchedChunk.chunk.toLowerCase()}`,
        chunk: matchedChunk.chunk,
        ipa: matchedChunk.ipa ?? "",
        meaningEn: matchedChunk.meaningEn,
        meaningAr: matchedChunk.meaningAr,
        example: seg.text.trim(),
        wordType: matchedChunk.wordType || "phrase",
      });
      return;
    }

    const draftKey = `tok:${seg.id}:${cleaned.toLowerCase()}`;
    setTranscriptDraft({
      key: draftKey,
      chunk: cleaned,
      ipa: "",
      meaningEn: "",
      meaningAr: seg.translationAr,
      example: seg.text.trim(),
      wordType: cleaned.includes(" ") ? "phrase" : "word",
    });

    if (cleaned.length < 2 || typeof fetch !== "function") return;
    void fetch(`/api/dictionary/search?q=${encodeURIComponent(cleaned)}`)
      .then(async (res) => {
        if (!res || !res.ok) return null;
        return (await res.json()) as {
          results?: Array<{
            word: string;
            ipa?: string;
            meaning?: string;
            meaningAr?: string;
            type?: string;
          }>;
        };
      })
      .then((data) => {
        const exact = data?.results?.find(
          (item) => item.word.toLowerCase() === cleaned.toLowerCase()
        );
        if (!exact) return;
        setTranscriptDraft((prev) =>
          prev && prev.key === draftKey
            ? {
                ...prev,
                ipa: prev.ipa || exact.ipa || "",
                meaningEn: prev.meaningEn || exact.meaning || "",
                meaningAr: exact.meaningAr || prev.meaningAr,
                wordType: exact.type || prev.wordType,
              }
            : prev
        );
      })
      .catch(() => {});
  };

  const handleSaveTranscriptDraft = async () => {
    if (!transcriptDraft || savingDraft) return;
    const chunkValue = transcriptDraft.chunk.trim();
    const meaningValue =
      transcriptDraft.meaningEn.trim() ||
      transcriptDraft.example.trim() ||
      chunkValue;
    const meaningArValue = transcriptDraft.meaningAr.trim() || null;

    if (!chunkValue || !meaningValue) {
      toast.error(t("cards.saveError"));
      return;
    }

    setSavingDraft(true);
    try {
      const saved = await persistListeningCard({
        chunk: chunkValue,
        ipa: transcriptDraft.ipa.trim() || null,
        meaning: meaningValue,
        meaningAr: meaningArValue,
        example: transcriptDraft.example.trim() || null,
        wordType: transcriptDraft.wordType || "phrase",
      });
      if (saved) {
        setTranscriptDraft(null);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("cards.saveError"));
    } finally {
      setSavingDraft(false);
    }
  };

  const handleExamComplete = async (
    result: CourseExamResult
  ): Promise<boolean | void> => {
    if (hasCompletedFirstListen) {
      markListeningTrackAttempted(track.id);
      setHasAttemptedExam(true);
    }
    if (!result.passed) {
      return;
    }
    if (!canCompleteListeningTrack(hasCompletedFirstListen, result.score)) {
      return false;
    }

    try {
      if (isGuest) {
        const { getGuestDb } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        const completionsTable = db.guestLessonCompletions;
        if (completionsTable && typeof completionsTable.put === "function") {
          const nowIso = new Date().toISOString();
          const existing =
            typeof completionsTable.get === "function"
              ? await completionsTable.get(`LISTENING:${track.id}`)
              : undefined;
          const preservedScore = Math.max(
            typeof existing?.score === "number" ? existing.score : 0,
            result.score
          );
          await completionsTable.put({
            id: `LISTENING:${track.id}`,
            contentType: "LISTENING",
            contentId: track.id,
            level: track.level,
            score: preservedScore,
            completedAt: existing?.completedAt ?? nowIso,
            updatedAt: nowIso,
          });
        }

        setIsCompleted(true);
        trackEvent("lesson_completed_100", {
          contentType: "LISTENING",
          contentId: track.id,
          level: track.level,
          isGuest: true,
        });
        toast.success(t("listening.completedToast"));
        return true;
      }

      const res = await fetch("/api/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: "LISTENING",
          contentId: track.id,
          score: result.score,
        }),
      });

      if (!res.ok) {
        toast.error(t("common.actionFailed"));
        return false;
      }

      const json = (await res.json().catch(() => ({}))) as {
        xpAwarded?: number;
      };

      setIsCompleted(true);
      trackEvent("lesson_completed_100", {
        contentType: "LISTENING",
        contentId: track.id,
        level: track.level,
        isGuest: false,
      });
      toast.success(
        (json.xpAwarded ?? 0) > 0
          ? `${t("listening.completedToast")} (+${json.xpAwarded} XP)`
          : t("listening.completedToast")
      );
      return true;
    } catch {
      toast.error(t("common.actionFailed"));
      return false;
    }
  };

  return (
    <div
      dir={isRTL ? "rtl" : "ltr"}
      className="max-w-4xl mx-auto space-y-6 pb-28 md:pb-12 font-outfit"
    >
      {/* Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="text-muted-foreground hover:text-foreground text-xs font-semibold gap-1.5 px-0 h-8"
        >
          <Link href={`/listening?level=${track.level}`}>
            <BackArrow className="size-4" />
            <span>{t("listening.backToTracks")}</span>
          </Link>
        </Button>

        <div className="flex items-center gap-2">
          <Badge variant="secondary" className="text-[11px] font-bold">
            {track.level}
          </Badge>
          {isCompleted && (
            <Badge className="bg-emerald-600/90 text-white border-none text-[11px] font-bold gap-1">
              <CheckCircle2 className="size-3.5" />
              <span>100%</span>
            </Badge>
          )}
        </div>
      </div>

      {speakingEnabled && isCompleted && <SpeakingLink lesson />}
      {/* Studio Header — strictly neutral while First-Listen Lock is active */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-2 rounded-full bg-blue-500/10 text-blue-600 dark:text-blue-400 px-3 py-1 text-xs font-bold border border-blue-500/20">
          <Headphones className="size-3.5" />
          <span>
            {track.level} · #{track.orderInLevel}
          </span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
          {isRTL ? track.grammarFocus.topicAr : track.grammarFocus.topicEn}
        </h1>

        <p className="text-sm text-muted-foreground leading-relaxed">
          {isStudyUnlocked
            ? isRTL
              ? `${track.titleAr} — ${track.scenarioAr}`
              : `${track.titleEn} — ${track.scenarioEn}`
            : hasCompletedFirstListen
              ? t("listening.testReadySubtitle")
              : t("listening.neutralSubtitle")}
        </p>
      </div>

      {/* Pen & Paper Guidance Card — Zero typing/dictation inputs */}
      <Card className="border-amber-500/30 bg-amber-500/5 rounded-2xl shadow-sm">
        <CardContent className="p-4 sm:p-5 flex items-start gap-3">
          <div className="size-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
            <NotebookPen className="size-4" />
          </div>
          <div className="space-y-1 min-w-0">
            <h2 className="text-sm font-bold text-foreground">
              {t("listening.penPaperTitle")}
            </h2>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t("listening.penPaperHint")}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Main Audio Player Card */}
      <Card className="border border-border/60 bg-card rounded-2xl shadow-sm overflow-hidden">
        <CardContent className="p-4 sm:p-6 space-y-5 min-w-0">
          <audio
            ref={audioRef}
            src={resolveStaticMediaUrl(track.audioUrl)}
            crossOrigin="anonymous"
            preload="metadata"
            onPlay={handleAudioPlay}
            onPause={() => setIsPlaying(false)}
            onRateChange={() => {
              const audio = audioRef.current;
              if (audio && audio.playbackRate !== playbackRate) {
                audio.playbackRate = playbackRate;
              }
            }}
            onLoadedMetadata={() => {
              const dur = audioRef.current?.duration;
              if (dur && Number.isFinite(dur) && dur > 0) {
                setAudioDuration(dur);
              }
            }}
            onTimeUpdate={handleAudioTimeUpdate}
            onEnded={handleAudioEnded}
          />

          {/* Live Speaker Stage (2–4 speakers + fluid horizon wave) */}
          <ListeningSpeakerStage
            speakers={track.speakers}
            activeSpeaker={activeSpeaker}
            isPlaying={isPlaying}
            audioRef={audioRef}
            isRTL={isRTL}
            speakingNowLabel={t("listening.speakingNow")}
            pausedLabel={t("listening.stagePaused")}
            gapLabel={t("listening.stageGap")}
            timeDisplay={`${formatListeningTime(currentTime)} / ${formatListeningTime(effectiveDuration)}`}
          />

          {/* Clickable Playback Scrubber (tracks genuine playback anti-scrub) */}
          <div className="space-y-1.5">
            <div dir="ltr">
              <button
                type="button"
                aria-label={t("listening.seekAudio")}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  if (rect.width <= 0) return;
                  const ratio = Math.max(
                    0,
                    Math.min(1, (e.clientX - rect.left) / rect.width)
                  );
                  seekTo(ratio * effectiveDuration);
                }}
                className="w-full h-3 rounded-full bg-muted overflow-hidden relative cursor-pointer block text-start"
              >
                <span
                  className="block h-full bg-blue-600 transition-[width] duration-150"
                  style={{ width: `${playerPercent}%` }}
                />
              </button>
            </div>

            <div
              dir={isRTL ? "rtl" : "ltr"}
              className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums"
            >
              <span>
                {hasCompletedFirstListen
                  ? t("listening.firstListenUnlocked")
                  : t("listening.firstListenProgress", {
                      percent: listenProgressPercent,
                    })}
              </span>
              <span dir="ltr">{playbackRate}x</span>
            </div>
          </div>

          {/* Player Controls */}
          <div
            data-testid="listening-player-controls"
            className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-3 min-w-0 max-w-full"
          >
            <div
              data-testid="listening-transport-controls"
              dir="ltr"
              className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0 max-w-full"
            >
              <Button
                type="button"
                dir={isRTL ? "rtl" : "ltr"}
                onClick={togglePlayPause}
                className="h-11 px-4 sm:px-5 rounded-xl bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs gap-2 cursor-pointer shrink-0 flex-1 basis-full sm:flex-none sm:basis-auto"
              >
                {isPlaying ? (
                  <Pause className="size-4 fill-current" />
                ) : (
                  <Play className="size-4 fill-current" />
                )}
                <span>
                  {isPlaying ? t("listening.pause") : t("listening.play")}
                </span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => seekTo(currentTime - 5)}
                className="h-11 px-2.5 sm:px-3 flex-1 sm:flex-none min-w-0 rounded-xl text-xs font-bold gap-1 cursor-pointer"
              >
                <SkipBack className="size-3.5" />
                <span>-5s</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={
                  !hasCompletedFirstListen &&
                  currentTime >= maxListenedTime - 0.25
                }
                onClick={() => seekTo(currentTime + 5)}
                className="h-11 px-2.5 sm:px-3 flex-1 sm:flex-none min-w-0 rounded-xl text-xs font-bold gap-1 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <SkipForward className="size-3.5" />
                <span>+5s</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => seekTo(0, true)}
                aria-label={t("listening.replay")}
                className="h-11 px-2.5 sm:px-3 flex-1 sm:flex-none min-w-0 rounded-xl text-xs font-bold gap-1 cursor-pointer"
              >
                <RotateCcw className="size-3.5" />
                <span className="hidden sm:inline">{t("listening.replay")}</span>
              </Button>

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const targetSeg =
                    activeSegmentIndex >= 0
                      ? track.segments[activeSegmentIndex]
                      : track.segments[0];
                  seekTo(targetSeg?.startSec ?? 0, true);
                }}
                aria-label={t("listening.repeatTurn")}
                className="h-11 px-2.5 sm:px-3 flex-1 sm:flex-none min-w-0 rounded-xl text-xs font-bold gap-1 cursor-pointer"
              >
                <Volume2 className="size-3.5" />
                <span className="hidden sm:inline">{t("listening.repeatTurn")}</span>
              </Button>
            </div>

            {/* Playback Speed Controls */}
            <div
              dir="ltr"
              className="flex items-center justify-center sm:justify-end gap-1.5 min-w-0"
            >
              {PLAYBACK_RATES.map((rate) => {
                const active = playbackRate === rate;
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => syncPlaybackRate(rate)}
                    className={cn(
                      "px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer tabular-nums",
                      active
                        ? "bg-blue-600 text-white border-blue-600"
                        : "bg-transparent text-muted-foreground border-border/60 hover:text-foreground hover:bg-muted/50"
                    )}
                  >
                    {rate}x
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transcript Toggle Bar — EN and EN+AR locked until first listen completes */}
          <div className="pt-3 border-t border-border/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
              <Captions className="size-4 text-blue-500" />
              <span>{t("listening.transcriptLabel")}</span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                variant={transcriptMode === "off" ? "default" : "outline"}
                size="sm"
                onClick={() => setTranscriptMode("off")}
                className={cn(
                  "h-9 rounded-xl text-xs font-bold cursor-pointer",
                  transcriptMode === "off" &&
                    "bg-blue-600 text-white hover:bg-blue-500"
                )}
              >
                {t("listening.modeOff")}
              </Button>

              <Button
                type="button"
                variant={transcriptMode === "en" ? "default" : "outline"}
                size="sm"
                disabled={!isStudyUnlocked}
                onClick={() => setTranscriptMode("en")}
                className={cn(
                  "h-9 rounded-xl text-xs font-bold gap-1.5 cursor-pointer",
                  transcriptMode === "en" &&
                    isStudyUnlocked &&
                    "bg-blue-600 text-white hover:bg-blue-500"
                )}
              >
                {!isStudyUnlocked && (
                  <Lock className="size-3.5" aria-hidden="true" />
                )}
                {t("listening.modeEn")}
              </Button>

              <Button
                type="button"
                variant={transcriptMode === "en-ar" ? "default" : "outline"}
                size="sm"
                disabled={!isStudyUnlocked}
                onClick={() => setTranscriptMode("en-ar")}
                className={cn(
                  "h-9 rounded-xl text-xs font-bold gap-1.5 cursor-pointer",
                  transcriptMode === "en-ar" &&
                    isStudyUnlocked &&
                    "bg-blue-600 text-white hover:bg-blue-500"
                )}
              >
                {!isStudyUnlocked && (
                  <Lock className="size-3.5" aria-hidden="true" />
                )}
                {t("listening.modeEnAr")}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Synced Transcript Dialogue (visible ONLY after unlock & EN/EN+AR selection) */}
      {isStudyUnlocked && transcriptMode !== "off" && (
        <Card className="border border-border/60 bg-card rounded-2xl shadow-sm">
          <CardContent className="p-4 sm:p-5 space-y-2.5">
            <p className="text-[11px] text-muted-foreground pb-1">
              {t("listening.transcriptSaveHint")}
            </p>
            {track.segments.map((seg, idx) => {
              const speakerIdx = track.speakers.findIndex(
                (s) => s.id === seg.speaker
              );
              const speaker = speakerIdx >= 0 ? track.speakers[speakerIdx] : undefined;
              const speakerAccent = getSpeakerAccentByIndex(
                speakerIdx >= 0 ? speakerIdx : 0
              );
              const isActive = idx === activeSegmentIndex;
              const isRowSelecting = selectingSegmentId === seg.id;
              const tokens = tokenizeCueWithChunks(seg.text, track.keyChunks);
              const rowSelectedText =
                isRowSelecting && phraseRange
                  ? extractCueRangeText(
                      tokens,
                      phraseRange.start,
                      phraseRange.end ?? phraseRange.start
                    )
                  : "";
              const isSentenceSaved = savedSet.has(seg.text.trim().toLowerCase());

              return (
                <div
                  key={seg.id}
                  data-testid={`transcript-segment-${seg.id}`}
                  className={cn(
                    "w-full text-start p-3.5 rounded-xl border transition-colors space-y-2",
                    isActive
                      ? "border-blue-500 bg-blue-500/10"
                      : "border-border/50 bg-muted/20 hover:bg-muted/35"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => seekTo(seg.startSec, true)}
                      aria-label={`${t("listening.playLine")} ${speaker?.name ?? seg.speaker} ${formatListeningTime(seg.startSec)}`}
                      className={cn(
                        "inline-flex items-center gap-1.5 text-[11px] font-bold hover:underline cursor-pointer",
                        speakerAccent.textClass
                      )}
                    >
                      <Play className="size-3 fill-current shrink-0" />
                      <span>{speaker?.name ?? seg.speaker}</span>
                      <span className="text-muted-foreground tabular-nums font-normal">
                        {formatListeningTime(seg.startSec)}
                      </span>
                    </button>

                    <div
                      dir={isRTL ? "rtl" : "ltr"}
                      className="flex items-center gap-1.5 flex-wrap"
                    >
                      <button
                        type="button"
                        onClick={() => openFullSentenceDraft(seg)}
                        className={cn(
                          "inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap",
                          isSentenceSaved
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20 text-blue-700 dark:text-blue-300"
                        )}
                      >
                        {isSentenceSaved ? (
                          <Check className="size-3 shrink-0" />
                        ) : (
                          <BookmarkPlus className="size-3 shrink-0" />
                        )}
                        <span>
                          {isSentenceSaved
                            ? t("listening.savedSentence")
                            : t("listening.saveSentence")}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleSelectPhraseForSegment(seg.id)}
                        className={cn(
                          "inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap",
                          isRowSelecting
                            ? "border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "border-border/70 bg-background/80 hover:bg-muted text-foreground"
                        )}
                      >
                        <Highlighter className="size-3 text-emerald-500 shrink-0" />
                        <span>{t("listening.selectPhrase")}</span>
                      </button>

                      <ListenAccentButton
                        asCustomTrigger
                        text={seg.text}
                        ariaLabel={t("listening.listenSentence")}
                        title={t("listening.listenSentence")}
                        className="inline-flex items-center justify-center p-1.5 rounded-lg border border-border/70 bg-background/80 hover:bg-muted text-foreground transition-colors cursor-pointer"
                      >
                        <Volume2 className="size-3 text-blue-500" />
                      </ListenAccentButton>
                    </div>
                  </div>

                  <p
                    dir="ltr"
                    className="text-sm font-semibold text-foreground text-start leading-relaxed"
                  >
                    {tokens.map((tok, tokIdx) => {
                      const isInSelectedRange = Boolean(
                        isRowSelecting &&
                          phraseRange &&
                          tokIdx >=
                            Math.min(
                              phraseRange.start,
                              phraseRange.end ?? phraseRange.start
                            ) &&
                          tokIdx <=
                            Math.max(
                              phraseRange.start,
                              phraseRange.end ?? phraseRange.start
                            )
                      );

                      if (!tok.isWord) {
                        return (
                          <span
                            key={tokIdx}
                            className={cn(
                              isInSelectedRange &&
                                "bg-emerald-500/25 text-emerald-900 dark:text-emerald-100 rounded-none py-0.5"
                            )}
                          >
                            {tok.text}
                          </span>
                        );
                      }

                      const isKeyChunk = Boolean(tok.chunk);
                      const isTokenSaved = savedSet.has(tok.text.toLowerCase());
                      return (
                        <button
                          key={tokIdx}
                          type="button"
                          onClick={() => {
                            if (isRowSelecting) {
                              handleSelectPhraseToken(seg.id, tokIdx);
                            } else {
                              openTokenDraft(tok.text, seg, tok.chunk);
                            }
                          }}
                          className={cn(
                            "rounded px-0.5 py-0.5 transition-colors cursor-pointer inline",
                            isInSelectedRange
                              ? "bg-emerald-500/30 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-500/70"
                              : isKeyChunk
                              ? "bg-blue-500/15 text-blue-700 dark:text-blue-300 underline decoration-blue-500/60 decoration-2 underline-offset-4 hover:bg-blue-500/25"
                              : "hover:bg-blue-500/15 hover:text-blue-700 dark:hover:text-blue-300",
                            isTokenSaved &&
                              !isInSelectedRange &&
                              "ring-1 ring-emerald-500/60"
                          )}
                        >
                          {tok.text}
                        </button>
                      );
                    })}
                  </p>

                  {isRowSelecting && (
                    <div
                      dir={isRTL ? "rtl" : "ltr"}
                      className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-border/40"
                    >
                      {rowSelectedText ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const phrase = rowSelectedText;
                              setSelectingSegmentId(null);
                              setPhraseRange(null);
                              openTokenDraft(phrase, seg);
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition-colors cursor-pointer max-w-[260px]"
                          >
                            <BookmarkPlus className="size-3.5 shrink-0" />
                            <span className="truncate">
                              {t("listening.saveSelectedPhrase")}: &ldquo;
                              {rowSelectedText}&rdquo;
                            </span>
                          </button>
                          <ListenAccentButton
                            asCustomTrigger
                            text={rowSelectedText}
                            ariaLabel={t("reading.tts")}
                            className="inline-flex items-center justify-center p-1.5 rounded-lg border border-border/70 bg-background hover:bg-muted text-foreground transition-colors cursor-pointer"
                          >
                            <Volume2 className="size-3.5 text-blue-500" />
                          </ListenAccentButton>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectingSegmentId(null);
                              setPhraseRange(null);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border/70 bg-background hover:bg-muted text-muted-foreground text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            <X className="size-3.5" />
                            <span>{t("listening.cancelSelection")}</span>
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                            {t("listening.selectPhraseHint")}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectingSegmentId(null);
                              setPhraseRange(null);
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border/70 bg-background hover:bg-muted text-muted-foreground text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            <X className="size-3.5" />
                            <span>{t("listening.cancelSelection")}</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {transcriptMode === "en-ar" && (
                    <p dir="rtl" className="text-xs text-muted-foreground text-start">
                      {seg.translationAr}
                    </p>
                  )}
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}

      {/* Unlocked Study Materials: Check Grammar trigger + Key Chunks */}
      {isStudyUnlocked ? (
        <div className="space-y-6">
          {/* Check Grammar reveal card */}
          <Card
            data-testid="listening-grammar-trigger-card"
            className="relative overflow-hidden border border-blue-500/30 bg-gradient-to-br from-blue-500/10 via-card to-sky-500/10 rounded-2xl shadow-sm"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-14 -end-14 size-40 rounded-full bg-blue-500/15 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -start-10 size-36 rounded-full bg-sky-500/10 blur-2xl"
            />
            <CardContent className="relative p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="size-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                  <GraduationCap className="size-5" />
                </div>
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm sm:text-base font-extrabold text-foreground">
                      {t("listening.grammarTitle")}
                    </h2>
                    <Badge
                      variant="outline"
                      data-testid="listening-grammar-trigger-topic"
                      className="text-[10px] font-bold border-blue-500/30 bg-background/70 text-blue-700 dark:text-blue-300"
                    >
                      {isRTL ? track.shortTopicAr : track.shortTopicEn}
                    </Badge>
                    <Badge
                      variant="secondary"
                      className="text-[10px] font-bold gap-1"
                    >
                      <Sparkles className="size-3" />
                      <span>{t("listening.checkGrammarBadge")}</span>
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {t("listening.checkGrammarHint")}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                data-testid="listening-check-grammar-btn"
                aria-haspopup="dialog"
                onClick={() => setIsGrammarOpen(true)}
                className="w-full sm:w-auto h-10 px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-1.5 shrink-0 cursor-pointer"
              >
                <Sparkles className="size-4" />
                <span>{t("listening.checkGrammar")}</span>
              </Button>
            </CardContent>
          </Card>

          {/* Key Chunks */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-sm font-extrabold text-foreground">
              <Sparkles className="size-4 text-blue-600 dark:text-blue-400" />
              <h2>{t("listening.keyChunksTitle")}</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {track.keyChunks.map((item) => {
                const lower = item.chunk.toLowerCase();
                const isSaved = savedSet.has(lower);
                const isSaving = savingChunk === lower;
                return (
                  <Card
                    key={item.chunk}
                    className="border border-border/60 bg-card rounded-2xl shadow-sm"
                  >
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 space-y-0.5" dir="ltr">
                          <h3 className="text-sm font-extrabold text-foreground text-start">
                            {item.chunk}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5">
                            {item.ipa && (
                              <span className="text-[11px] text-muted-foreground font-mono text-start">
                                {item.ipa}
                              </span>
                            )}
                            <WordTypeBadge
                              wordType={item.wordType}
                              size="xs"
                              locale={isRTL ? "ar" : "en"}
                            />
                          </div>
                        </div>

                        <ListenAccentButton
                          text={item.chunk}
                          variant="outline"
                          size="icon"
                          ariaLabel={t("study.listen")}
                          className="size-8 rounded-lg shrink-0 cursor-pointer"
                        >
                          <Volume2 className="size-4" />
                        </ListenAccentButton>
                      </div>

                      <div className="space-y-1.5">
                        <p dir="ltr" className="text-xs text-foreground text-start">
                          {item.meaningEn}
                        </p>
                        <ArabicHint meaningAr={item.meaningAr} size="sm" />
                        <p
                          dir="ltr"
                          className="text-[11px] italic text-muted-foreground pt-0.5 text-start"
                        >
                          &ldquo;{item.example}&rdquo;
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant={isSaved ? "secondary" : "outline"}
                        size="sm"
                        disabled={isSaved || isSaving}
                        onClick={() => void handleSaveChunk(item)}
                        className="w-full h-9 rounded-xl text-xs font-bold gap-1.5 cursor-pointer"
                      >
                        {isSaved ? (
                          <>
                            <BookmarkCheck className="size-3.5 text-emerald-600" />
                            <span>{t("vocabulary.savedToFsrs")}</span>
                          </>
                        ) : (
                          <>
                            <Bookmark className="size-3.5" />
                            <span>{t("vocabulary.saveToFsrs")}</span>
                          </>
                        )}
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      ) : hasCompletedFirstListen ? (
        <Card
          data-testid="listening-test-ready-card"
          className="border border-blue-500/35 bg-blue-500/5 rounded-2xl shadow-sm"
        >
          <CardContent className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="size-9 rounded-xl bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <BookOpenCheck className="size-4" />
              </div>
              <div className="space-y-1 min-w-0">
                <h2 className="text-sm font-extrabold text-foreground">
                  {t("listening.testReadyTitle")}
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  {t("listening.testReadyDesc")}
                </p>
              </div>
            </div>
            <Button
              type="button"
              onClick={startExam}
              className="w-full sm:w-auto h-10 px-5 rounded-xl bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs shrink-0 cursor-pointer"
            >
              {t("listening.startTest")}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card className="border border-dashed border-border/70 bg-muted/20 rounded-2xl">
          <CardContent className="p-5 flex items-start gap-3">
            <Lock className="size-4 text-muted-foreground shrink-0 mt-0.5" aria-hidden="true" />
            <p className="text-xs text-muted-foreground leading-relaxed">
              {t("listening.lockedMaterialsHint")}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Thumb-Zone Sticky Comprehension Test CTA (dismissible on mobile) */}
      <div
        data-testid="listening-quiz-cta-wrapper"
        data-sticky={!isQuizBannerDismissed ? "true" : "false"}
        className={cn(
          "pt-2",
          !isQuizBannerDismissed
            ? "sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:static z-20"
            : "static"
        )}
      >
        <Card className="border border-blue-500/30 bg-card/95 backdrop-blur-md rounded-2xl shadow-md">
          {!isQuizBannerDismissed ? (
            <CardContent className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-foreground">
                    <BookOpenCheck className="size-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>{t("listening.quizSectionTitle")}</span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {hasCompletedFirstListen
                      ? t("listening.quizReadyDesc")
                      : t("listening.quizLockedDesc")}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setIsQuizBannerDismissed(true)}
                  aria-label={t("listening.dismissQuizBar")}
                  title={t("listening.dismissQuizBar")}
                  className="inline-flex items-center justify-center size-7 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors shrink-0 cursor-pointer"
                >
                  <X className="size-4" />
                </button>
              </div>

              <Button
                type="button"
                disabled={!hasCompletedFirstListen}
                onClick={startExam}
                className="w-full sm:w-auto h-11 px-5 rounded-xl bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs gap-2 shrink-0 cursor-pointer"
              >
                {!hasCompletedFirstListen && (
                  <Lock className="size-3.5" aria-hidden="true" />
                )}
                {t("listening.startTest")}
              </Button>
            </CardContent>
          ) : (
            <CardContent className="p-3.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0 text-xs font-bold text-foreground">
                <BookOpenCheck className="size-4 text-blue-600 dark:text-blue-400 shrink-0" />
                <span className="truncate">{t("listening.quizSectionTitle")}</span>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={!hasCompletedFirstListen}
                onClick={startExam}
                className="h-9 px-4 rounded-xl bg-blue-600 text-white hover:bg-blue-500 font-bold text-xs gap-1.5 shrink-0 cursor-pointer"
              >
                {!hasCompletedFirstListen && (
                  <Lock className="size-3" aria-hidden="true" />
                )}
                {t("listening.startTest")}
              </Button>
            </CardContent>
          )}
        </Card>
      </div>

      {/* Grammar in Context Modal — Rule Spotlight → Formula → How It Works → Dialogue Examples */}
      {isStudyUnlocked && (
        <GrammarInContextDialog
          open={isGrammarOpen}
          onOpenChange={setIsGrammarOpen}
          track={track}
        />
      )}

      {/* Transcript Word / Phrase / Full-Sentence Save Modal */}
      <Dialog
        open={Boolean(transcriptDraft)}
        onOpenChange={(open) => {
          if (!open) setTranscriptDraft(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center justify-between gap-2 pr-6">
              <span>{t("listening.saveModalTitle")}</span>
              {transcriptDraft && (
                <ListenAccentButton
                  text={transcriptDraft.chunk}
                  size="sm"
                  variant="outline"
                  ariaLabel={t("reading.tts")}
                  className="rounded-xl gap-1.5 shrink-0 cursor-pointer"
                >
                  <Volume2 className="size-4 text-blue-500" />
                  {t("reading.tts")}
                </ListenAccentButton>
              )}
            </DialogTitle>
            <DialogDescription>
              {transcriptDraft?.ipa ? (
                <span dir="ltr" className="font-mono text-xs text-blue-500 mr-2">
                  {transcriptDraft.ipa}
                </span>
              ) : null}
              <span>{transcriptDraft?.wordType}</span>
            </DialogDescription>
          </DialogHeader>

          {transcriptDraft && (
            <div className="space-y-3.5 pt-1">
              <div className="space-y-1.5">
                <Label htmlFor="listening-draft-chunk" className="text-xs font-semibold">
                  {t("listening.chunkOrSentenceLabel")}
                </Label>
                <Input
                  id="listening-draft-chunk"
                  dir="ltr"
                  value={transcriptDraft.chunk}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTranscriptDraft((prev) =>
                      prev ? { ...prev, chunk: val } : null
                    );
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="listening-draft-meaning-en"
                  className="text-xs font-semibold"
                >
                  {t("listening.meaningEnLabel")}
                </Label>
                <Input
                  id="listening-draft-meaning-en"
                  dir="ltr"
                  value={transcriptDraft.meaningEn}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTranscriptDraft((prev) =>
                      prev ? { ...prev, meaningEn: val } : null
                    );
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="listening-draft-meaning-ar"
                  className="text-xs font-semibold"
                >
                  {t("listening.meaningArLabel")}
                </Label>
                <Input
                  id="listening-draft-meaning-ar"
                  dir="rtl"
                  value={transcriptDraft.meaningAr}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTranscriptDraft((prev) =>
                      prev ? { ...prev, meaningAr: val } : null
                    );
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="listening-draft-example"
                  className="text-xs font-semibold"
                >
                  {t("listening.exampleLabel")}
                </Label>
                <Input
                  id="listening-draft-example"
                  dir="ltr"
                  value={transcriptDraft.example}
                  onChange={(e) => {
                    const val = e.target.value;
                    setTranscriptDraft((prev) =>
                      prev ? { ...prev, example: val } : null
                    );
                  }}
                />
              </div>

              <Button
                type="button"
                disabled={savingDraft}
                onClick={() => void handleSaveTranscriptDraft()}
                className="w-full h-10 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs gap-1.5 cursor-pointer"
              >
                {savingDraft ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <BookmarkPlus className="size-4" />
                )}
                <span>{t("listening.saveCardCta")}</span>
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Dedicated Full-Focus Test Overlay */}
      {examQuestions && (
        <FocusedCourseExam
          title={isRTL ? track.grammarFocus.topicAr : track.grammarFocus.topicEn}
          questions={examQuestions}
          passingScore={80}
          onComplete={handleExamComplete}
          onRetake={startExam}
          onClose={() => setExamQuestions(null)}
          renderPostResultActions={(result) =>
            result.passed ? (
              <Button
                asChild
                variant="outline"
                className="h-10 rounded-xl text-xs font-bold gap-1.5"
              >
                <Link href={`/listening?level=${track.level}`}>
                  {t("listening.backToTracks")}
                </Link>
              </Button>
            ) : (
              <p className="text-xs font-medium text-blue-700 dark:text-blue-300 leading-relaxed">
                {t("listening.retryUnlockedHint")}
              </p>
            )
          }
        />
      )}
    </div>
  );
}
