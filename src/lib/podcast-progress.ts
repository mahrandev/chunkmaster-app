export interface PodcastPlaybackRecord {
  currentTimeSec: number;
  durationSec: number;
  maxPercent: number;
  completedAt?: string;
  updatedAt: string;
}

export type PodcastProgressMap = Record<string, PodcastPlaybackRecord>;

const STORAGE_KEY = "chunkmaster_podcast_progress_v1";
export const PODCAST_COMPLETION_PERCENT = 85;
export const PODCAST_RESET_RESUME_PERCENT = 97;

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readMap(): PodcastProgressMap {
  if (!canUseStorage()) return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as PodcastProgressMap;
  } catch {
    return {};
  }
}

function writeMap(map: PodcastProgressMap): void {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function getAllPodcastProgress(): PodcastProgressMap {
  return readMap();
}

export function getPodcastProgress(slug: string): PodcastPlaybackRecord | null {
  if (!slug) return null;
  const map = readMap();
  return map[slug] ?? null;
}

export function computePodcastPercent(currentTimeSec: number, durationSec: number): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  if (!Number.isFinite(currentTimeSec) || currentTimeSec <= 0) return 0;
  return Math.min(100, Math.round((currentTimeSec / durationSec) * 100));
}

export function savePodcastProgress(
  slug: string,
  currentTimeSec: number,
  durationSec: number,
  nowIso: string = new Date().toISOString()
): PodcastPlaybackRecord | null {
  if (!slug || !Number.isFinite(durationSec) || durationSec <= 0) return null;

  const clampedTime = Math.max(0, Math.min(durationSec, Number.isFinite(currentTimeSec) ? currentTimeSec : 0));
  const percent = computePodcastPercent(clampedTime, durationSec);

  const map = readMap();
  const prev = map[slug];
  const maxPercent = Math.max(prev?.maxPercent ?? 0, percent);
  const completedAt =
    prev?.completedAt ??
    (maxPercent >= PODCAST_COMPLETION_PERCENT ? nowIso : undefined);

  // If the listener reached the very end, reset resume cursor to 0 for a clean replay
  const resumeTimeSec =
    percent >= PODCAST_RESET_RESUME_PERCENT ? 0 : Math.round(clampedTime);

  const next: PodcastPlaybackRecord = {
    currentTimeSec: resumeTimeSec,
    durationSec: Math.round(durationSec),
    maxPercent,
    ...(completedAt ? { completedAt } : {}),
    updatedAt: nowIso,
  };

  map[slug] = next;
  writeMap(map);
  return next;
}
