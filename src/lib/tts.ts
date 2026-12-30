/**
 * Human-Grade English-Only Neural Text-to-Speech (TTS) Engine with:
 * - Server 4-Tier Cascade: Google Gemini TTS -> Groq Orpheus -> Cloudflare Aura-2 (atlas/thalia) -> Deepgram Aura-2 (apollo/thalia)
 * - Local Persistent Caching: IndexedDB (`Dexie` `ttsCache`) + In-Memory Map (0ms instant replay, zero repeated API quota)
 * - Male / Female voice toggle (default: Male)
 * - Normal (`1.0x`) / Slow (`0.78x`) playback speed toggle
 * - Arabic TTS intentionally disabled (Arabic hints are visual-only)
 * - Client Offline/Quota Fallback: Smart-ranked Natural Web Speech API English voices
 */

export type TtsVoiceGender = "male" | "female";
export type TtsSpeedMode = "normal" | "slow";
export {
  type TtsAccent,
  type TtsAccentOption,
  DEFAULT_TTS_ACCENT,
  TTS_ACCENT_STORAGE_KEY,
  TTS_ACCENT_OPTIONS,
  normalizeTtsAccent,
  getTtsAccent,
  setTtsAccent,
} from "./tts-accent";
import { getTtsAccent, normalizeTtsAccent, type TtsAccent } from "./tts-accent";
import { hasSessionHintCookie } from "./session-hint";

export interface SpeakOptions {
  gender?: TtsVoiceGender;
  rate?: number;
  slow?: boolean;
  startSegmentIndex?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onSegmentChange?: (segmentIndex: number, totalSegments: number) => void;
  onInterrupted?: () => void;
}

export interface ChapterTtsSegment {
  segmentIndex: number;
  paragraphIndex: number;
  text: string;
}

const VOICE_GENDER_STORAGE_KEY = "chunkmaster_tts_voice_gender";
const VOICE_SPEED_STORAGE_KEY = "chunkmaster_tts_speed";
export const TTS_SEGMENT_MAX_CHARS = 200;
const SILENT_WAV_DATA_URL =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

const memoryAudioCache = new Map<string, string>();
const inflightFetches = new Map<string, Promise<string | null>>();
let ttsAuthDeniedInSession = false;
let sharedAudioElement: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let isAudioUnlocked = false;
let currentRequestToken = 0;
let activePlaybackFinish: ((ok: boolean) => void) | null = null;
let activeFallbackFinish: (() => void) | null = null;
let activeSessionInterrupted: (() => void) | null = null;
let activeSessionToken = 0;
let isPaused = false;
let resumeWaiter: (() => void) | null = null;
let activeMode: "none" | "audio" | "speech" = "none";

export function isArabicText(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

/**
 * Splits long text (such as a full book chapter) into natural sentence/paragraph
 * chunks strictly bounded by `maxLength` so every segment fits the /api/tts limit.
 */
export function splitTextForTts(text: string, maxLength = TTS_SEGMENT_MAX_CHARS): string[] {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const limit = Math.max(1, Math.floor(maxLength));
  const paragraphs = normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const segments: string[] = [];

  for (const paragraph of paragraphs) {
    const rawSentences = paragraph
      .split(/(?<=[.!?؟])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const pieces: string[] = [];
    for (const sentence of rawSentences) {
      if (sentence.length <= limit) {
        pieces.push(sentence);
        continue;
      }

      // Split oversized sentences cleanly at word boundaries
      const words = sentence.split(/\s+/).filter(Boolean);
      let currentWordRun = "";
      for (const word of words) {
        if (word.length > limit) {
          if (currentWordRun) {
            pieces.push(currentWordRun);
            currentWordRun = "";
          }
          for (let offset = 0; offset < word.length; offset += limit) {
            pieces.push(word.slice(offset, offset + limit));
          }
          continue;
        }
        const candidate = currentWordRun ? `${currentWordRun} ${word}` : word;
        if (candidate.length <= limit) {
          currentWordRun = candidate;
        } else {
          if (currentWordRun) pieces.push(currentWordRun);
          currentWordRun = word;
        }
      }
      if (currentWordRun) pieces.push(currentWordRun);
    }

    let currentChunk = "";
    for (const piece of pieces) {
      const candidate = currentChunk ? `${currentChunk} ${piece}` : piece;
      if (candidate.length <= limit) {
        currentChunk = candidate;
      } else {
        if (currentChunk) segments.push(currentChunk);
        currentChunk = piece;
      }
    }
    if (currentChunk) segments.push(currentChunk);
  }

  return segments;
}

/**
 * Maps chapter paragraphs to sequential TTS segments while preserving each segment's
 * owning `paragraphIndex` so UI readers can highlight and resume by paragraph.
 */
export function buildChapterTtsSegments(
  paragraphs: readonly { index: number; text: string }[],
  maxLength = TTS_SEGMENT_MAX_CHARS
): ChapterTtsSegment[] {
  const segments: ChapterTtsSegment[] = [];
  let segmentIndex = 0;

  for (const paragraph of paragraphs) {
    const trimmed = paragraph.text.trim();
    if (!trimmed) continue;
    const parts = splitTextForTts(trimmed, maxLength);
    for (const part of parts) {
      segments.push({
        segmentIndex,
        paragraphIndex: paragraph.index,
        text: part,
      });
      segmentIndex += 1;
    }
  }

  return segments;
}

function revokeActiveObjectUrl(): void {
  if (
    activeObjectUrl &&
    typeof URL !== "undefined" &&
    typeof URL.revokeObjectURL === "function"
  ) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {}
  }
  activeObjectUrl = null;
}

function getSharedAudioElement(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (!sharedAudioElement) {
    sharedAudioElement = new Audio();
    try {
      sharedAudioElement.setAttribute?.("playsinline", "true");
      sharedAudioElement.setAttribute?.("webkit-playsinline", "true");
      sharedAudioElement.preload = "auto";
    } catch {}
  }
  return sharedAudioElement;
}

/**
 * Synchronously unlocks a shared HTMLAudioElement inside the user's tap/click gesture
 * so async Neural TTS responses can play reliably on mobile Safari & Chrome.
 */
export function unlockTtsAudio(): void {
  const audio = getSharedAudioElement();
  if (!audio || isAudioUnlocked) return;
  try {
    audio.muted = true;
    audio.src = SILENT_WAV_DATA_URL;
    const playPromise = audio.play();
    isAudioUnlocked = true;
    if (playPromise && typeof playPromise.then === "function") {
      playPromise
        .then(() => {
          if (audio.src === SILENT_WAV_DATA_URL) {
            try {
              audio.pause();
            } catch {}
          }
        })
        .catch(() => {
          isAudioUnlocked = false;
        });
    }
  } catch {}
}

function dataUrlToPlayableUrl(audioDataUrl: string): { url: string; revoke: boolean } {
  if (
    audioDataUrl.startsWith("data:") &&
    typeof atob === "function" &&
    typeof Blob !== "undefined" &&
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function"
  ) {
    const commaIdx = audioDataUrl.indexOf(",");
    if (commaIdx > 0) {
      const header = audioDataUrl.slice(5, commaIdx);
      const base64Part = audioDataUrl.slice(commaIdx + 1);
      if (header.includes(";base64")) {
        try {
          const mime = header.split(";")[0] || "audio/wav";
          const binary = atob(base64Part);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          const blob = new Blob([bytes], { type: mime });
          return { url: URL.createObjectURL(blob), revoke: true };
        } catch {}
      }
    }
  }
  return { url: audioDataUrl, revoke: false };
}

export function getTtsVoiceGender(): TtsVoiceGender {
  if (typeof window === "undefined") return "male";
  const saved = window.localStorage.getItem(VOICE_GENDER_STORAGE_KEY);
  return saved === "female" ? "female" : "male";
}

export function setTtsVoiceGender(gender: TtsVoiceGender): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(VOICE_GENDER_STORAGE_KEY, gender);
  window.dispatchEvent(new CustomEvent("chunkmaster-tts-settings-changed"));
}

export function getTtsSpeed(): TtsSpeedMode {
  if (typeof window === "undefined") return "normal";
  const saved = window.localStorage.getItem(VOICE_SPEED_STORAGE_KEY);
  return saved === "slow" ? "slow" : "normal";
}

export function setTtsSpeed(speed: TtsSpeedMode): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(VOICE_SPEED_STORAGE_KEY, speed);
  window.dispatchEvent(new CustomEvent("chunkmaster-tts-settings-changed"));
}

export function stopSpeaking(): void {
  currentRequestToken++;
  const interrupted = activeSessionInterrupted;
  activeSessionInterrupted = null;
  activeSessionToken = 0;
  isPaused = false;
  activeMode = "none";
  if (resumeWaiter) {
    const resolveWaiter = resumeWaiter;
    resumeWaiter = null;
    resolveWaiter();
  }
  if (sharedAudioElement) {
    try {
      sharedAudioElement.onplay = null;
      sharedAudioElement.onended = null;
      sharedAudioElement.onerror = null;
      sharedAudioElement.pause();
      sharedAudioElement.currentTime = 0;
    } catch {}
  }
  activePlaybackFinish?.(false);
  activePlaybackFinish = null;
  revokeActiveObjectUrl();
  activeFallbackFinish?.();
  activeFallbackFinish = null;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {}
  }
  interrupted?.();
}

export function isSpeakingPaused(): boolean {
  return isPaused;
}

export function pauseSpeaking(): boolean {
  if (isPaused) return true;
  if (activeMode === "audio" && sharedAudioElement) {
    try {
      sharedAudioElement.pause();
      isPaused = true;
      return true;
    } catch {
      return false;
    }
  }
  if (
    activeMode === "speech" &&
    typeof window !== "undefined" &&
    "speechSynthesis" in window
  ) {
    isPaused = true;
    try {
      window.speechSynthesis.pause();
    } catch {}
    return true;
  }
  if (activeSessionToken !== 0 && activeSessionToken === currentRequestToken) {
    isPaused = true;
    return true;
  }
  return false;
}

export function resumeSpeaking(): boolean {
  if (!isPaused) return false;
  if (resumeWaiter) {
    isPaused = false;
    const resolveWaiter = resumeWaiter;
    resumeWaiter = null;
    resolveWaiter();
    return true;
  }
  if (
    activeMode === "audio" &&
    sharedAudioElement &&
    sharedAudioElement.src &&
    !sharedAudioElement.ended
  ) {
    isPaused = false;
    try {
      const playPromise = sharedAudioElement.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {});
      }
    } catch {}
    return true;
  }
  if (
    activeMode === "speech" &&
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    window.speechSynthesis.paused
  ) {
    isPaused = false;
    try {
      window.speechSynthesis.resume();
    } catch {}
    return true;
  }
  if (
    activeSessionToken !== 0 &&
    activeSessionToken === currentRequestToken &&
    activeMode === "none"
  ) {
    isPaused = false;
    return true;
  }
  isPaused = false;
  return false;
}

export function seekSpeakingBy(
  deltaSeconds: number
): "ok" | "before-start" | "unsupported" {
  if (
    activeMode !== "audio" ||
    !sharedAudioElement ||
    !Number.isFinite(sharedAudioElement.currentTime)
  ) {
    return "unsupported";
  }
  const next = sharedAudioElement.currentTime + deltaSeconds;
  if (deltaSeconds < 0 && next < 0) {
    return "before-start";
  }
  const duration = sharedAudioElement.duration;
  const clamped =
    Number.isFinite(duration) && duration > 0
      ? Math.max(0, Math.min(next, duration))
      : Math.max(0, next);
  sharedAudioElement.currentTime = clamped;
  return "ok";
}

function buildCacheKey(text: string, gender: TtsVoiceGender, lang: string): string {
  return `${text.trim().toLowerCase()}::${gender}::${lang.toLowerCase()}`;
}

async function getCachedAudioDataUrl(key: string): Promise<string | null> {
  if (memoryAudioCache.has(key)) {
    return memoryAudioCache.get(key) ?? null;
  }
  if (typeof window === "undefined") return null;
  try {
    const { getGuestDb } = await import("@/lib/db/guest-db");
    const db = getGuestDb();
    const record = await db.ttsCache.get(key);
    if (record?.audioDataUrl) {
      memoryAudioCache.set(key, record.audioDataUrl);
      return record.audioDataUrl;
    }
  } catch {}
  return null;
}

async function setCachedAudioDataUrl(key: string, audioDataUrl: string): Promise<void> {
  memoryAudioCache.set(key, audioDataUrl);
  if (typeof window === "undefined") return;
  try {
    const { getGuestDb } = await import("@/lib/db/guest-db");
    const db = getGuestDb();
    await db.ttsCache.put({
      key,
      audioDataUrl,
      createdAt: new Date().toISOString(),
    });
  } catch {}
}

function playAudioDataUrl(
  audioDataUrl: string,
  playbackRate: number,
  token: number,
  hooks?: { onStart?: () => void }
): Promise<boolean> {
  return new Promise((resolve) => {
    if (token !== currentRequestToken || typeof window === "undefined") {
      resolve(false);
      return;
    }

    const audio = getSharedAudioElement();
    if (!audio) {
      resolve(false);
      return;
    }

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      if (activePlaybackFinish === finish) {
        activePlaybackFinish = null;
      }
      audio.onplay = null;
      audio.onended = null;
      audio.onerror = null;
      revokeActiveObjectUrl();
      resolve(ok);
    };
    activePlaybackFinish = finish;

    try {
      audio.onplay = null;
      audio.onended = null;
      audio.onerror = null;
      revokeActiveObjectUrl();

      const playable = dataUrlToPlayableUrl(audioDataUrl);
      if (playable.revoke) {
        activeObjectUrl = playable.url;
      }

      audio.muted = false;
      audio.src = playable.url;
      audio.playbackRate = playbackRate;
      // Preserve natural pitch when slowing down
      if ("preservesPitch" in audio) {
        (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
      }

      audio.onplay = () => {
        if (token === currentRequestToken) {
          hooks?.onStart?.();
        }
      };
      audio.onended = () => {
        finish(true);
      };
      audio.onerror = () => {
        finish(false);
      };

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          finish(false);
        });
      }
    } catch {
      finish(false);
    }
  });
}

/**
 * Smart Browser Web Speech API Fallback (ranks Natural/Online & Google voices by gender)
 */
function speakWithBrowserFallback(
  text: string,
  lang: string,
  gender: TtsVoiceGender,
  playbackRate: number,
  hooks?: { onStart?: () => void }
): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      resolve();
      return;
    }

    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      if (activeFallbackFinish === finish) {
        activeFallbackFinish = null;
      }
      resolve();
    };
    activeFallbackFinish = finish;

    const synth = window.speechSynthesis;
    if (synth.speaking || synth.pending) {
      synth.cancel();
    }

    const utterance = new SpeechSynthesisUtterance(text);
    const normalizedTarget = normalizeTtsAccent(lang);
    const targetLang = normalizedTarget.toLowerCase();
    utterance.lang = normalizedTarget;

    const voices = synth.getVoices();
    const candidates = voices.filter((v) =>
      v.lang.replace("_", "-").toLowerCase().startsWith("en")
    );

    const maleKeywords = ["andrew", "guy", "christopher", "eric", "brian", "roger", "steffan", "daniel", "alex", "male"];
    const femaleKeywords = ["ava", "aria", "jenny", "michelle", "sara", "samantha", "victoria", "zira", "female"];
    const ukKeywords = [
      "uk",
      "british",
      "great britain",
      "libby",
      "sonia",
      "ryan",
      "serena",
      "martha",
      "arthur",
      "oliver",
      "george",
      "hazel",
      "susan",
      "daniel",
    ];
    const usKeywords = [
      "us",
      "american",
      "united states",
      "ava",
      "andrew",
      "aria",
      "guy",
      "jenny",
      "samantha",
      "alex",
      "david",
      "zira",
    ];

    const scoreVoice = (v: SpeechSynthesisVoice): number => {
      const name = v.name.toLowerCase();
      const vLang = v.lang.replace("_", "-").toLowerCase();
      let score = 0;
      if (vLang === targetLang) score += 120;
      else if (vLang === "en-us" || vLang === "en-gb") score -= 60;

      const preferredAccentKeywords =
        normalizedTarget === "en-GB" ? ukKeywords : usKeywords;
      const oppositeAccentKeywords =
        normalizedTarget === "en-GB" ? usKeywords : ukKeywords;
      if (preferredAccentKeywords.some((k) => name.includes(k))) score += 25;
      if (oppositeAccentKeywords.some((k) => name.includes(k))) score -= 20;

      if (name.includes("natural") || name.includes("online")) score += 50;
      if (name.includes("google")) score += 40;
      // Penalize old robotic SAPI5 desktop voices if better ones exist
      if (name.includes("desktop")) score -= 25;

      const preferredKeywords = gender === "male" ? maleKeywords : femaleKeywords;
      const oppositeKeywords = gender === "male" ? femaleKeywords : maleKeywords;
      if (preferredKeywords.some((k) => name.includes(k))) score += 30;
      if (oppositeKeywords.some((k) => name.includes(k))) score -= 15;
      return score;
    };

    if (candidates.length > 0) {
      const sorted = [...candidates].sort((a, b) => scoreVoice(b) - scoreVoice(a));
      utterance.voice = sorted[0];
    }

    utterance.rate = Math.min(Math.max(playbackRate * 0.92, 0.65), 1.2);
    utterance.pitch = 1.0;
    utterance.onstart = () => hooks?.onStart?.();
    utterance.onend = () => finish();
    utterance.onerror = () => finish();

    try {
      synth.speak(utterance);
    } catch {
      finish();
    }
  });
}

async function fetchNeuralTtsAudio(
  segment: string,
  gender: TtsVoiceGender,
  effectiveLang: string
): Promise<string | null> {
  const cacheKey = buildCacheKey(segment, gender, effectiveLang);
  const cached = await getCachedAudioDataUrl(cacheKey);
  if (cached) return cached;

  // Guests use zero-cost client Web Speech instead of hitting authenticated /api/tts.
  if (typeof window !== "undefined") {
    if (hasSessionHintCookie()) {
      ttsAuthDeniedInSession = false;
    } else if (ttsAuthDeniedInSession || window.localStorage?.getItem("cm_known_guest_ts")) {
      return null;
    }
  }

  const existingInflight = inflightFetches.get(cacheKey);
  if (existingInflight) {
    return existingInflight;
  }

  const fetchPromise = (async (): Promise<string | null> => {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: segment,
          voiceGender: gender,
          lang: effectiveLang,
        }),
      });

      if (res.status === 401) {
        ttsAuthDeniedInSession = true;
        return null;
      }

      if (!res.ok) return null;

      const data = (await res.json()) as { audioDataUrl?: string };
      if (data?.audioDataUrl) {
        await setCachedAudioDataUrl(cacheKey, data.audioDataUrl);
        return data.audioDataUrl;
      }
      return null;
    } catch {
      return null;
    } finally {
      inflightFetches.delete(cacheKey);
    }
  })();

  inflightFetches.set(cacheKey, fetchPromise);
  return fetchPromise;
}

/**
 * Primary TTS entrypoint used across Flashcards, Spelling, and Immersive Reader.
 */
export async function speak(
  text: string,
  lang?: string,
  options?: SpeakOptions
): Promise<void> {
  if (typeof window === "undefined" || !text || !text.trim()) return;

  const cleanText = text.trim();
  if (isArabicText(cleanText) || lang?.toLowerCase().startsWith("ar")) {
    options?.onEnd?.();
    return;
  }

  stopSpeaking();
  window.dispatchEvent(new CustomEvent("chunkmaster-live-tts-started"));
  const token = ++currentRequestToken;
  unlockTtsAudio();

  const effectiveLang: TtsAccent = lang ? normalizeTtsAccent(lang) : getTtsAccent();
  const gender: TtsVoiceGender = options?.gender ?? getTtsVoiceGender();
  const isSlow = options?.slow ?? getTtsSpeed() === "slow";
  const playbackRate = options?.rate ?? (isSlow ? 0.78 : 1.0);
  const segments = splitTextForTts(cleanText, TTS_SEGMENT_MAX_CHARS);
  if (segments.length === 0) return;

  activeSessionToken = token;
  activeSessionInterrupted = options?.onInterrupted ?? null;

  let hasStarted = false;
  const notifyStart = () => {
    if (!hasStarted && token === currentRequestToken) {
      hasStarted = true;
      options?.onStart?.();
    }
  };

  const startIdx = Math.max(
    0,
    Math.min(options?.startSegmentIndex ?? 0, segments.length - 1)
  );

  for (let i = startIdx; i < segments.length; i++) {
    if (token !== currentRequestToken) return;

    options?.onSegmentChange?.(i, segments.length);

    const segment = segments[i];

    const audioDataUrl = await fetchNeuralTtsAudio(segment, gender, effectiveLang);
    if (token !== currentRequestToken) return;

    if (isPaused) {
      await new Promise<void>((resolve) => {
        resumeWaiter = resolve;
      });
      if (token !== currentRequestToken) return;
    }

    // Pre-fetch the next segment quietly while the current one plays (not competing with initial load)
    const nextSegment = segments[i + 1];
    if (nextSegment) {
      void prefetchTts(nextSegment, effectiveLang, { gender });
    }

    let playedNeural = false;
    if (audioDataUrl) {
      activeMode = "audio";
      playedNeural = await playAudioDataUrl(audioDataUrl, playbackRate, token, {
        onStart: notifyStart,
      });
      if (activeMode === "audio" && token === currentRequestToken) {
        activeMode = "none";
      }
    }

    if (token !== currentRequestToken) return;

    if (!playedNeural) {
      activeMode = "speech";
      await speakWithBrowserFallback(segment, effectiveLang, gender, playbackRate, {
        onStart: notifyStart,
      });
      if (activeMode === "speech" && token === currentRequestToken) {
        activeMode = "none";
      }
    }
  }

  if (token === currentRequestToken) {
    activeSessionInterrupted = null;
    activeSessionToken = 0;
    activeMode = "none";
    isPaused = false;
    options?.onEnd?.();
  }
}

/**
 * Quietly pre-fetch and cache neural TTS audio into IndexedDB/memory
 * for upcoming flashcards or chapter segments without interrupting active playback.
 */
export async function prefetchTts(
  text: string,
  lang?: string,
  options?: SpeakOptions
): Promise<void> {
  if (typeof window === "undefined" || !text || !text.trim()) return;
  if (isArabicText(text) || lang?.toLowerCase().startsWith("ar")) return;

  const segment = splitTextForTts(text.trim(), TTS_SEGMENT_MAX_CHARS)[0];
  if (!segment) return;

  const effectiveLang: TtsAccent = lang ? normalizeTtsAccent(lang) : getTtsAccent();
  const gender: TtsVoiceGender = options?.gender ?? getTtsVoiceGender();
  await fetchNeuralTtsAudio(segment, gender, effectiveLang);
}

interface SupportedLanguage {
  code: string;
  name: string;
}

export function getSupportedLanguages(): SupportedLanguage[] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return [{ code: "en-US", name: "English (United States)" }];
  }

  const synth = window.speechSynthesis;
  const voices = synth.getVoices();
  const languagesMap = new Map<string, SupportedLanguage>();

  voices.forEach((voice) => {
    const code = voice.lang;
    const lowerCode = code.toLowerCase();

    if (lowerCode.startsWith("en")) {
      let accent = code;
      if (lowerCode === "en-us") accent = "United States";
      else if (lowerCode === "en-gb") accent = "United Kingdom";
      else if (lowerCode === "en-au") accent = "Australia";
      else if (lowerCode === "en-ca") accent = "Canada";
      else if (lowerCode === "en-in") accent = "India";
      else if (lowerCode === "en-nz") accent = "New Zealand";
      else if (lowerCode === "en-ie") accent = "Ireland";
      else if (lowerCode === "en-za") accent = "South Africa";
      else {
        const parts = code.split(/[-_]/);
        if (parts.length > 1) {
          accent = parts[1].toUpperCase();
        }
      }
      const name = `English (${accent})`;
      languagesMap.set(code, { code, name });
    }
  });

  if (languagesMap.size === 0) {
    return [
      { code: "en-US", name: "English (United States)" },
      { code: "en-GB", name: "English (United Kingdom)" },
      { code: "en-AU", name: "English (Australia)" },
      { code: "en-CA", name: "English (Canada)" },
      { code: "en-IN", name: "English (India)" },
    ];
  }

  return Array.from(languagesMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  );
}

/**
 * Plays free client-side Web Speech pronunciation without invoking /api/tts.
 * Intended for public dictionary & comparison pages with zero server cost.
 */
export async function speakBrowserOnly(
  text: string,
  options?: {
    rate?: number;
    lang?: string;
    gender?: TtsVoiceGender;
    onStart?: () => void;
    onEnd?: () => void;
  }
): Promise<void> {
  const trimmed = text.trim();
  if (
    !trimmed ||
    isArabicText(trimmed) ||
    options?.lang?.toLowerCase().startsWith("ar") ||
    typeof window === "undefined" ||
    !("speechSynthesis" in window)
  ) {
    options?.onEnd?.();
    return;
  }

  stopSpeaking();
  const lang: TtsAccent = options?.lang
    ? normalizeTtsAccent(options.lang)
    : getTtsAccent();
  const gender = options?.gender ?? getTtsVoiceGender();
  const rate = options?.rate ?? 1.0;

  await speakWithBrowserFallback(trimmed, lang, gender, rate, {
    onStart: options?.onStart,
  });
  options?.onEnd?.();
}
