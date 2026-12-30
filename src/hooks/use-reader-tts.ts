import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  findReadingChapterAudio,
  resolveReadingAudioUrl,
} from "@/data/reading-audio-manifest";
import {
  buildChapterTtsSegments,
  getTtsSpeed,
  getTtsVoiceGender,
  pauseSpeaking,
  resumeSpeaking,
  seekSpeakingBy,
  setTtsVoiceGender,
  speak,
  stopSpeaking,
  type TtsVoiceGender,
} from "@/lib/tts";
import {
  getTtsAccent,
  setTtsAccent,
  type TtsAccent,
} from "@/lib/tts-accent";

export type ReaderTtsStatus = "idle" | "loading" | "playing" | "paused";

interface UseReaderTtsOptions {
  itemId: string;
  chapterIndex: number;
  paragraphs: readonly { index: number; text: string }[];
}

export interface UseReaderTtsReturn {
  status: ReaderTtsStatus;
  segmentIndex: number;
  totalSegments: number;
  activeParagraphIndex: number | null;
  voiceGender: TtsVoiceGender;
  voiceAccent: TtsAccent;
  isStaticAudio: boolean;
  togglePlayPause: () => void;
  rewind5s: () => void;
  prevSegment: () => void;
  nextSegment: () => void;
  playFromParagraph: (paragraphIndex: number) => void;
  stop: () => void;
  switchGender: () => void;
  switchAccent: (accent: TtsAccent) => void;
}

function resolveCueIndex(
  cues: readonly { startSec: number; endSec: number }[],
  currentTime: number
): number {
  if (cues.length === 0) return 0;
  const exact = cues.findIndex(
    (cue) => currentTime >= cue.startSec && currentTime < cue.endSec
  );
  if (exact >= 0) return exact;
  let lastStarted = 0;
  for (let i = 0; i < cues.length; i += 1) {
    if (cues[i].startSec <= currentTime) {
      lastStarted = i;
    } else {
      break;
    }
  }
  return lastStarted;
}

export function useReaderTts({
  itemId,
  chapterIndex,
  paragraphs,
}: UseReaderTtsOptions): UseReaderTtsReturn {
  const staticAudio = useMemo(
    () => findReadingChapterAudio(itemId, chapterIndex),
    [chapterIndex, itemId]
  );
  const isStaticAudio = Boolean(staticAudio && staticAudio.paragraphs.length > 0);

  const liveSegments = useMemo(
    () => (isStaticAudio ? [] : buildChapterTtsSegments(paragraphs)),
    [isStaticAudio, paragraphs]
  );

  const fullText = useMemo(
    () =>
      isStaticAudio
        ? ""
        : paragraphs
            .map((p) => p.text.trim())
            .filter(Boolean)
            .join("\n\n"),
    [isStaticAudio, paragraphs]
  );

  const totalSegments = isStaticAudio
    ? (staticAudio?.paragraphs.length ?? 0)
    : liveSegments.length;

  const [status, setStatus] = useState<ReaderTtsStatus>("idle");
  const [segmentIndex, setSegmentIndex] = useState(0);
  const [voiceGender, setVoiceGender] = useState<TtsVoiceGender>(() =>
    getTtsVoiceGender()
  );
  const [voiceAccent, setVoiceAccent] = useState<TtsAccent>(() =>
    getTtsAccent()
  );

  const chapterKey = `${itemId}::${chapterIndex}`;
  const [prevChapterKey, setPrevChapterKey] = useState(chapterKey);
  if (chapterKey !== prevChapterKey) {
    setPrevChapterKey(chapterKey);
    setStatus("idle");
    setSegmentIndex(0);
  }

  const sessionIdRef = useRef(0);
  const statusRef = useRef<ReaderTtsStatus>(status);
  const staticAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // Keep voiceGender, voiceAccent, and static playback speed synced with global TTS settings
  useEffect(() => {
    const syncSettings = () => {
      setVoiceGender(getTtsVoiceGender());
      setVoiceAccent(getTtsAccent());
      if (staticAudioRef.current) {
        staticAudioRef.current.playbackRate = getTtsSpeed() === "slow" ? 0.78 : 1.0;
      }
    };
    window.addEventListener("chunkmaster-tts-settings-changed", syncSettings);
    return () =>
      window.removeEventListener(
        "chunkmaster-tts-settings-changed",
        syncSettings
      );
  }, []);

  // Manage dedicated HTMLAudioElement lifecycle when a static audiobook MP3 is available
  useEffect(() => {
    if (!isStaticAudio || !staticAudio || typeof Audio === "undefined") {
      return;
    }

    const audio = new Audio();
    try {
      audio.setAttribute?.("playsinline", "true");
      audio.setAttribute?.("webkit-playsinline", "true");
      audio.preload = "auto";
    } catch {}
    audio.src = resolveReadingAudioUrl(staticAudio);
    audio.playbackRate = getTtsSpeed() === "slow" ? 0.78 : 1.0;
    if ("preservesPitch" in audio) {
      (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
    }
    staticAudioRef.current = audio;

    const handleTimeUpdate = () => {
      if (statusRef.current === "idle") return;
      const nextCue = resolveCueIndex(staticAudio.paragraphs, audio.currentTime);
      setSegmentIndex((prev) => (prev === nextCue ? prev : nextCue));
    };
    const handlePlaying = () => {
      setStatus("playing");
    };
    const handleWaiting = () => {
      if (statusRef.current === "playing" || statusRef.current === "loading") {
        setStatus("loading");
      }
    };
    const handleEnded = () => {
      audio.currentTime = 0;
      setStatus("idle");
      setSegmentIndex(0);
    };
    const handleError = () => {
      setStatus("idle");
    };
    const handleLiveTtsStarted = () => {
      if (statusRef.current === "playing" || statusRef.current === "loading") {
        audio.pause();
        setStatus("paused");
      }
    };

    audio.addEventListener("timeupdate", handleTimeUpdate);
    audio.addEventListener("playing", handlePlaying);
    audio.addEventListener("waiting", handleWaiting);
    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);
    window.addEventListener("chunkmaster-live-tts-started", handleLiveTtsStarted);

    return () => {
      window.removeEventListener("chunkmaster-live-tts-started", handleLiveTtsStarted);
      audio.removeEventListener("timeupdate", handleTimeUpdate);
      audio.removeEventListener("playing", handlePlaying);
      audio.removeEventListener("waiting", handleWaiting);
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
      try {
        audio.pause();
        audio.src = "";
      } catch {}
      if (staticAudioRef.current === audio) {
        staticAudioRef.current = null;
      }
    };
  }, [isStaticAudio, staticAudio]);

  // Clean up live TTS on chapter change / unmount
  useEffect(() => {
    return () => {
      sessionIdRef.current += 1;
      stopSpeaking();
    };
  }, [chapterIndex, itemId]);

  const activeParagraphIndex =
    status === "idle"
      ? null
      : isStaticAudio
        ? (staticAudio?.paragraphs[segmentIndex]?.index ?? null)
        : (liveSegments[segmentIndex]?.paragraphIndex ?? null);

  const playStaticAtCue = useCallback(
    (cueIdx: number) => {
      if (!staticAudio || staticAudio.paragraphs.length === 0) return;
      const audio = staticAudioRef.current;
      if (!audio) return;
      const clamped = Math.max(
        0,
        Math.min(cueIdx, staticAudio.paragraphs.length - 1)
      );
      stopSpeaking();
      audio.playbackRate = getTtsSpeed() === "slow" ? 0.78 : 1.0;
      audio.currentTime = staticAudio.paragraphs[clamped].startSec;
      setSegmentIndex(clamped);
      setStatus("loading");
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            setStatus("playing");
          })
          .catch(() => {
            setStatus("paused");
          });
      } else {
        setStatus("playing");
      }
    },
    [staticAudio]
  );

  const playFromSegment = useCallback(
    (
      idx: number,
      genderOverride?: TtsVoiceGender,
      accentOverride?: TtsAccent
    ) => {
      if (isStaticAudio) {
        playStaticAtCue(idx);
        return;
      }
      if (liveSegments.length === 0 || !fullText) return;
      const clamped = Math.max(0, Math.min(idx, liveSegments.length - 1));
      const mySessionId = ++sessionIdRef.current;
      const genderToUse = genderOverride ?? voiceGender;
      const accentToUse = accentOverride ?? voiceAccent;

      setSegmentIndex(clamped);
      setStatus("loading");

      void speak(fullText, accentToUse, {
        gender: genderToUse,
        slow: false,
        startSegmentIndex: clamped,
        onStart: () => {
          if (sessionIdRef.current !== mySessionId) return;
          setStatus("playing");
        },
        onSegmentChange: (nextIdx) => {
          if (sessionIdRef.current !== mySessionId) return;
          setSegmentIndex(nextIdx);
        },
        onInterrupted: () => {
          if (sessionIdRef.current !== mySessionId) return;
          setStatus((prev) => (prev === "idle" ? "idle" : "paused"));
        },
        onEnd: () => {
          if (sessionIdRef.current !== mySessionId) return;
          setStatus("idle");
          setSegmentIndex(0);
        },
      });
    },
    [fullText, isStaticAudio, liveSegments.length, playStaticAtCue, voiceAccent, voiceGender]
  );

  const togglePlayPause = useCallback(() => {
    if (isStaticAudio) {
      const audio = staticAudioRef.current;
      if (!audio || !staticAudio) return;
      if (status === "playing" || status === "loading") {
        audio.pause();
        setStatus("paused");
        return;
      }
      stopSpeaking();
      audio.playbackRate = getTtsSpeed() === "slow" ? 0.78 : 1.0;
      if (status === "idle") {
        audio.currentTime = 0;
        setSegmentIndex(0);
      }
      setStatus("loading");
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            setStatus("playing");
          })
          .catch(() => {
            setStatus("paused");
          });
      } else {
        setStatus("playing");
      }
      return;
    }

    if (status === "idle") {
      playFromSegment(0);
      return;
    }
    if (status === "playing" || status === "loading") {
      if (pauseSpeaking()) {
        setStatus("paused");
      } else {
        sessionIdRef.current += 1;
        stopSpeaking();
        setStatus("paused");
      }
      return;
    }
    if (resumeSpeaking()) {
      setStatus("playing");
    } else {
      playFromSegment(segmentIndex);
    }
  }, [isStaticAudio, playFromSegment, segmentIndex, staticAudio, status]);

  const rewind5s = useCallback(() => {
    if (status === "idle") return;
    if (isStaticAudio) {
      const audio = staticAudioRef.current;
      if (!audio || !staticAudio) return;
      audio.currentTime = Math.max(0, audio.currentTime - 5);
      setSegmentIndex(resolveCueIndex(staticAudio.paragraphs, audio.currentTime));
      return;
    }
    const outcome = seekSpeakingBy(-5);
    if (outcome === "ok") return;
    playFromSegment(Math.max(0, segmentIndex - 1));
  }, [isStaticAudio, playFromSegment, segmentIndex, staticAudio, status]);

  const prevSegment = useCallback(() => {
    if (totalSegments === 0) return;
    playFromSegment(Math.max(0, segmentIndex - 1));
  }, [playFromSegment, segmentIndex, totalSegments]);

  const nextSegment = useCallback(() => {
    if (segmentIndex + 1 < totalSegments) {
      playFromSegment(segmentIndex + 1);
    }
  }, [playFromSegment, segmentIndex, totalSegments]);

  const playFromParagraph = useCallback(
    (paragraphIndex: number) => {
      if (activeParagraphIndex === paragraphIndex && status === "playing") {
        togglePlayPause();
        return;
      }
      if (isStaticAudio && staticAudio) {
        const cueIdx = staticAudio.paragraphs.findIndex(
          (c) => c.index === paragraphIndex
        );
        if (cueIdx >= 0) {
          playStaticAtCue(cueIdx);
        }
        return;
      }
      const found = liveSegments.find((s) => s.paragraphIndex === paragraphIndex);
      if (found) {
        playFromSegment(found.segmentIndex);
      }
    },
    [
      activeParagraphIndex,
      isStaticAudio,
      liveSegments,
      playFromSegment,
      playStaticAtCue,
      staticAudio,
      status,
      togglePlayPause,
    ]
  );

  const stop = useCallback(() => {
    if (isStaticAudio) {
      const audio = staticAudioRef.current;
      if (audio) {
        try {
          audio.pause();
          audio.currentTime = 0;
        } catch {}
      }
      setStatus("idle");
      setSegmentIndex(0);
      return;
    }
    sessionIdRef.current += 1;
    stopSpeaking();
    setStatus("idle");
    setSegmentIndex(0);
  }, [isStaticAudio]);

  const switchGender = useCallback(() => {
    const nextGender: TtsVoiceGender =
      voiceGender === "male" ? "female" : "male";
    setTtsVoiceGender(nextGender);
    setVoiceGender(nextGender);
    if (!isStaticAudio && (status === "playing" || status === "loading")) {
      playFromSegment(segmentIndex, nextGender, voiceAccent);
    }
  }, [isStaticAudio, playFromSegment, segmentIndex, status, voiceAccent, voiceGender]);

  const switchAccent = useCallback(
    (nextAccent: TtsAccent) => {
      setTtsAccent(nextAccent);
      setVoiceAccent(nextAccent);
      if (!isStaticAudio && (status === "playing" || status === "loading")) {
        playFromSegment(segmentIndex, voiceGender, nextAccent);
      }
    },
    [isStaticAudio, playFromSegment, segmentIndex, status, voiceGender]
  );

  return {
    status,
    segmentIndex,
    totalSegments,
    activeParagraphIndex,
    voiceGender,
    voiceAccent,
    isStaticAudio,
    togglePlayPause,
    rewind5s,
    prevSegment,
    nextSegment,
    playFromParagraph,
    stop,
    switchGender,
    switchAccent,
  };
}
