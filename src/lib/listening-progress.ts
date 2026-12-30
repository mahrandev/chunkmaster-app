export interface TimedSegmentLike {
  startSec: number;
  endSec: number;
}

export const MAX_LISTENING_PLAYBACK_RATE = 2;

/**
 * Accumulates genuine playback time from HTMLAudioElement `timeupdate` events
 * while ignoring forward scrubs (`dt > 2.5 * playbackRate`), rewinds (`dt <= 0`),
 * negative timestamps, and excessive `playbackRate` tampering.
 */
export function accumulateListenedSeconds(
  prevListened: number,
  prevTime: number,
  nextTime: number,
  playbackRate = 1
): number {
  const safePrev =
    Number.isFinite(prevListened) && prevListened >= 0 ? prevListened : 0;

  if (
    !Number.isFinite(prevTime) ||
    !Number.isFinite(nextTime) ||
    !Number.isFinite(playbackRate) ||
    prevTime < 0 ||
    nextTime < 0 ||
    playbackRate <= 0 ||
    playbackRate > MAX_LISTENING_PLAYBACK_RATE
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
 * Pure ear-training first-listen gate: requires >= 80% genuinely listened duration,
 * or reaching the end of the track only after >= 50% genuine playback (prevents scrub-to-end).
 */
export function hasReachedFirstListenThreshold(
  listenedSeconds: number,
  durationSec: number,
  audioEnded: boolean
): boolean {
  if (
    !Number.isFinite(listenedSeconds) ||
    !Number.isFinite(durationSec) ||
    durationSec <= 0
  ) {
    return false;
  }

  const safeListened = Math.max(0, listenedSeconds);
  const minThreshold = Math.floor(durationSec * 0.8);
  if (safeListened >= minThreshold) {
    return true;
  }

  if (audioEnded && safeListened >= Math.floor(durationSec * 0.5)) {
    return true;
  }

  return false;
}

/**
 * Enforces double completion gate for LISTENING: first listen unlocked + score >= 80%.
 */
export function canCompleteListeningTrack(
  hasCompletedFirstListen: boolean,
  quizScore: number
): boolean {
  if (!hasCompletedFirstListen) return false;
  if (!Number.isFinite(quizScore)) return false;
  return quizScore >= 80;
}

/**
 * Returns the active transcript segment index for `currentTime`, or `-1` during pauses.
 */
export function findActiveListeningSegmentIndex(
  segments: readonly TimedSegmentLike[],
  currentTime: number
): number {
  if (!Number.isFinite(currentTime) || currentTime < 0) return -1;
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (currentTime >= seg.startSec && currentTime <= seg.endSec) {
      return i;
    }
  }
  return -1;
}

export function formatListeningTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const rounded = Math.floor(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export const LISTENING_ATTEMPTED_STORAGE_KEY =
  "chunkmaster_listening_attempted_tracks";

/**
 * Reads the list of listening track IDs for which the learner has already
 * submitted at least one comprehension quiz attempt on this device.
 */
export function getAttemptedListeningTrackIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LISTENING_ATTEMPTED_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const unique = new Set<string>();
    for (const item of parsed) {
      if (typeof item === "string" && item.trim().length > 0) {
        unique.add(item);
      }
    }
    return Array.from(unique);
  } catch {
    return [];
  }
}

export function hasAttemptedListeningTrack(trackId: string): boolean {
  if (!trackId) return false;
  return getAttemptedListeningTrackIds().includes(trackId);
}

/**
 * Persists a listening track ID after the learner submits their first exam
 * attempt so study materials remain unlocked across page reloads.
 */
export function markListeningTrackAttempted(trackId: string): void {
  if (typeof window === "undefined" || !trackId || !trackId.trim()) return;
  try {
    const next = Array.from(
      new Set([...getAttemptedListeningTrackIds(), trackId])
    );
    window.localStorage.setItem(
      LISTENING_ATTEMPTED_STORAGE_KEY,
      JSON.stringify(next)
    );
  } catch {
    // Ignore storage quota or private-browsing failures
  }
}
