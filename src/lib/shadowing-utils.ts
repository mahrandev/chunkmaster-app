import type { ShadowingCue, ShadowingKeyChunk } from "@/data/shadowing-clips";

export interface CueToken {
  text: string;
  chunk?: ShadowingKeyChunk;
  isWord: boolean;
}

/**
 * Returns the index of the cue covering `currentTime`, or `-1` during silent gaps.
 */
export function findActiveCueIndex(
  cues: readonly ShadowingCue[],
  currentTime: number
): number {
  if (!Number.isFinite(currentTime)) return -1;
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (currentTime >= cue.start && currentTime <= cue.end) {
      return i;
    }
  }
  return -1;
}

/**
 * Clamps a playback timestamp inside `[startSeconds, endSeconds]`.
 */
export function clampClipTime(
  time: number,
  startSeconds: number,
  endSeconds: number
): number {
  if (!Number.isFinite(time)) return startSeconds;
  if (endSeconds < startSeconds) return startSeconds;
  return Math.min(Math.max(time, startSeconds), endSeconds);
}

/**
 * Formats seconds (usually relative to clip start) as `m:ss`.
 */
export function formatClipSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const rounded = Math.floor(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function splitPlainWords(segment: string): CueToken[] {
  const tokens: CueToken[] = [];
  const wordRegex = /[A-Za-z]+(?:'[A-Za-z]+)*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = wordRegex.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        text: segment.slice(lastIndex, match.index),
        isWord: false,
      });
    }
    tokens.push({
      text: match[0],
      isWord: true,
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < segment.length) {
    tokens.push({
      text: segment.slice(lastIndex),
      isWord: false,
    });
  }

  return tokens;
}

/**
 * Splits a subtitle line into clickable key chunks and individual word tokens
 * while preserving punctuation and spacing verbatim.
 */
export function tokenizeCueWithChunks(
  text: string,
  keyChunks?: readonly ShadowingKeyChunk[]
): CueToken[] {
  if (!text) return [];
  const validChunks = (keyChunks ?? []).filter((c) => c.chunk.trim().length > 0);
  if (validChunks.length === 0) {
    return splitPlainWords(text);
  }

  // Match longest phrases first so multi-word chunks win over single words
  const sortedChunks = [...validChunks].sort(
    (a, b) => b.chunk.trim().length - a.chunk.trim().length
  );
  const chunkLookup = new Map<string, ShadowingKeyChunk>();
  for (const item of sortedChunks) {
    chunkLookup.set(item.chunk.trim().toLowerCase(), item);
  }

  const pattern = sortedChunks
    .map((c) => `\\b${escapeRegExp(c.chunk.trim())}\\b`)
    .join("|");
  const chunkRegex = new RegExp(pattern, "gi");

  const tokens: CueToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = chunkRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(...splitPlainWords(text.slice(lastIndex, match.index)));
    }
    const matchedText = match[0];
    const chunk = chunkLookup.get(matchedText.toLowerCase());
    tokens.push({
      text: matchedText,
      chunk,
      isWord: true,
    });
    lastIndex = match.index + matchedText.length;
  }

  if (lastIndex < text.length) {
    tokens.push(...splitPlainWords(text.slice(lastIndex)));
  }

  return tokens;
}

/**
 * Extracts a clean multi-word phrase or sentence between two token indices
 * inside a tokenized subtitle cue.
 */
export function extractCueRangeText(
  tokens: readonly CueToken[],
  startIndex: number,
  endIndex: number
): string {
  if (tokens.length === 0) return "";
  if (!Number.isFinite(startIndex) || !Number.isFinite(endIndex)) return "";

  const min = Math.max(0, Math.min(startIndex, endIndex));
  const max = Math.min(tokens.length - 1, Math.max(startIndex, endIndex));
  if (min > max || min >= tokens.length || max < 0) return "";

  const raw = tokens
    .slice(min, max + 1)
    .map((token) => token.text)
    .join("")
    .trim();

  return raw.replace(/^[\s,.;:!?'"()[\]—–-]+|[\s,.;:!?'"()[\]—–-]+$/g, "").trim();
}

export const MAX_SHADOWING_PLAYBACK_RATE = 1.5;

/**
 * Accumulates genuine playback watch time while ignoring forward scrubs
 * (`dt > 2.5 * playbackRate`), rewinds (`dt <= 0`), negative timestamps,
 * and excessive `playbackRate` tampering.
 */
export function accumulateShadowingWatchTime(
  prevWatched: number,
  prevTime: number,
  nextTime: number,
  playbackRate = 1
): number {
  const safePrev =
    Number.isFinite(prevWatched) && prevWatched >= 0 ? prevWatched : 0;

  if (
    !Number.isFinite(prevTime) ||
    !Number.isFinite(nextTime) ||
    !Number.isFinite(playbackRate) ||
    prevTime < 0 ||
    nextTime < 0 ||
    playbackRate <= 0 ||
    playbackRate > MAX_SHADOWING_PLAYBACK_RATE
  ) {
    return safePrev;
  }

  const dt = nextTime - prevTime;
  const maxStep = 2.5 * playbackRate;

  if (dt <= 0 || dt > maxStep) {
    return safePrev;
  }

  return safePrev + dt;
}

/**
 * Advances the furthest genuine timestamp watched within `[clipStart, clipEnd]`.
 * Rewinds keep `prevMaxWatched` intact; forward scrub jumps never advance it.
 */
export function computeMaxWatchedTime(
  prevMaxWatched: number,
  prevTime: number,
  nextTime: number,
  clipStart: number,
  clipEnd: number,
  playbackRate = 1
): number {
  const safePrevMax = clampClipTime(prevMaxWatched, clipStart, clipEnd);

  if (
    !Number.isFinite(prevTime) ||
    !Number.isFinite(nextTime) ||
    !Number.isFinite(playbackRate) ||
    prevTime < 0 ||
    nextTime < 0 ||
    playbackRate <= 0 ||
    playbackRate > MAX_SHADOWING_PLAYBACK_RATE
  ) {
    return safePrevMax;
  }

  const dt = nextTime - prevTime;
  const maxStep = 2.5 * playbackRate;

  if (dt <= 0 || dt > maxStep || prevTime > safePrevMax + 1.0) {
    return safePrevMax;
  }

  const clampedNext = clampClipTime(nextTime, clipStart, clipEnd);
  return Math.max(safePrevMax, clampedNext);
}

/**
 * Clamps a seek target: while locked on first watch, learners can rewind freely
 * inside `[clipStart, maxWatchedTime]` but cannot jump past `maxWatchedTime`.
 */
export function clampFirstWatchSeekTarget(
  targetSeconds: number,
  clipStart: number,
  clipEnd: number,
  maxWatchedTime: number,
  firstWatchUnlocked: boolean
): number {
  if (firstWatchUnlocked) {
    return clampClipTime(targetSeconds, clipStart, clipEnd);
  }

  const safeMax = Number.isFinite(maxWatchedTime) ? maxWatchedTime : clipStart;
  const upperBound = Math.min(clipEnd, Math.max(clipStart, safeMax));
  return clampClipTime(targetSeconds, clipStart, upperBound);
}

/**
 * Returns true once the learner has genuinely watched enough of the clip and
 * covered >= 80% of lines (preventing scrub-to-end completion bypasses).
 */
export function isShadowingCompletionEligible(
  visitedCueCount: number,
  totalCues: number,
  clipEnded: boolean,
  watchedSeconds?: number,
  clipDuration?: number
): boolean {
  if (totalCues <= 0) return false;
  const cueRatio = visitedCueCount / totalCues;

  if (
    typeof watchedSeconds === "number" &&
    Number.isFinite(watchedSeconds) &&
    typeof clipDuration === "number" &&
    Number.isFinite(clipDuration) &&
    clipDuration > 0
  ) {
    const safeWatched = Math.max(0, watchedSeconds);
    if (clipEnded) {
      return (
        safeWatched >= clipDuration * 0.85 ||
        (safeWatched >= clipDuration * 0.75 && cueRatio >= 0.8)
      );
    }
    return cueRatio >= 0.8 && safeWatched >= clipDuration * 0.8;
  }

  return cueRatio >= 0.8;
}
