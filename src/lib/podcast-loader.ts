import type { PodcastAccent } from "@/data/podcasts";

/** Compact word timing tuple: [displayWord, startSec, endSec] */
export type PodcastWordTiming = readonly [string, number, number];

export interface PodcastCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  /** Optional word-level timestamps aligned with `text` for karaoke tracking. */
  words?: PodcastWordTiming[];
}

export interface PodcastTranscript {
  slug: string;
  durationSec: number;
  cueCount: number;
  cues: PodcastCue[];
}

export interface PodcastAccentMeta {
  code: PodcastAccent;
  flag: string;
  shortEn: string;
  shortAr: string;
  labelEn: string;
  labelAr: string;
  lightPillClass: string;
  darkPillClass: string;
}

const ACCENT_META: Record<PodcastAccent, PodcastAccentMeta> = {
  US: {
    code: "US",
    flag: "🇺🇸",
    shortEn: "US",
    shortAr: "أمريكي · US",
    labelEn: "American (US)",
    labelAr: "لهجة أمريكية (US)",
    lightPillClass:
      "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
    darkPillClass: "border-sky-400/30 bg-sky-500/15 text-sky-200",
  },
  UK: {
    code: "UK",
    flag: "🇬🇧",
    shortEn: "UK",
    shortAr: "بريطاني · UK",
    labelEn: "British (UK)",
    labelAr: "لهجة بريطانية (UK)",
    lightPillClass:
      "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
    darkPillClass: "border-rose-400/30 bg-rose-500/15 text-rose-200",
  },
  AU: {
    code: "AU",
    flag: "🇦🇺",
    shortEn: "AU",
    shortAr: "أسترالي · AU",
    labelEn: "Australian (AU)",
    labelAr: "لهجة أسترالية (AU)",
    lightPillClass:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    darkPillClass: "border-emerald-400/30 bg-emerald-500/15 text-emerald-200",
  },
  CA: {
    code: "CA",
    flag: "🇨🇦",
    shortEn: "CA",
    shortAr: "كندي · CA",
    labelEn: "Canadian (CA)",
    labelAr: "لهجة كندية (CA)",
    lightPillClass:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    darkPillClass: "border-amber-400/30 bg-amber-500/15 text-amber-200",
  },
  MIXED: {
    code: "MIXED",
    flag: "🌐",
    shortEn: "Mixed",
    shortAr: "متنوعة",
    labelEn: "Mixed Accents",
    labelAr: "لهجات متنوعة",
    lightPillClass:
      "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
    darkPillClass: "border-blue-400/30 bg-blue-500/15 text-blue-200",
  },
};

const TRANSCRIPT_LOADERS: Record<string, () => Promise<PodcastTranscript>> = {
  "why-your-memory-tricks-you": () =>
    import("@/data/podcast-transcripts/why-your-memory-tricks-you.json").then(
      (mod) => mod.default as unknown as PodcastTranscript
    ),
  "the-zodiac-cipher": () =>
    import("@/data/podcast-transcripts/the-zodiac-cipher.json").then(
      (mod) => mod.default as unknown as PodcastTranscript
    ),
  "the-mandela-effect": () =>
    import("@/data/podcast-transcripts/the-mandela-effect.json").then(
      (mod) => mod.default as unknown as PodcastTranscript
    ),
  "the-mystery-of-db-cooper": () =>
    import("@/data/podcast-transcripts/the-mystery-of-db-cooper.json").then(
      (mod) => mod.default as unknown as PodcastTranscript
    ),
};

export async function loadPodcastTranscript(
  slug: string
): Promise<PodcastTranscript | null> {
  const loader = TRANSCRIPT_LOADERS[slug];
  if (!loader) return null;
  try {
    return await loader();
  } catch {
    return null;
  }
}

export function getPodcastAccentMeta(accent: PodcastAccent): PodcastAccentMeta {
  return ACCENT_META[accent] ?? ACCENT_META.US;
}

export function formatPodcastClock(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const paddedSecs = String(secs).padStart(2, "0");

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${paddedSecs}`;
  }
  return `${mins}:${paddedSecs}`;
}

export function formatPodcastDurationMinutes(
  seconds: number,
  locale: "en" | "ar"
): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? seconds : 0;
  const mins = Math.max(1, Math.round(safe / 60));
  return locale === "ar" ? `${mins} د` : `${mins} min`;
}

export function formatFileSizeMb(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

/**
 * O(log n) lookup for the active cue matching `currentTimeSec`.
 * Falls back to `-1` when `cues` is empty or time precedes the first cue.
 */
export function findActivePodcastCueIndex(
  cues: readonly PodcastCue[],
  currentTimeSec: number
): number {
  if (cues.length === 0 || !Number.isFinite(currentTimeSec)) return -1;
  if (currentTimeSec < cues[0].startSec) return -1;

  let low = 0;
  let high = cues.length - 1;
  let candidate = -1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    if (cues[mid].startSec <= currentTimeSec) {
      candidate = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return candidate;
}

/**
 * O(log n) lookup for the active word index inside a cue matching `currentTimeSec`.
 * Falls back to `-1` when `cue` has no word timings or `currentTimeSec` is outside the cue.
 */
export function findActivePodcastWordIndex(
  cue: PodcastCue | undefined,
  currentTimeSec: number
): number {
  const words = cue?.words;
  if (!cue || !words || words.length === 0 || !Number.isFinite(currentTimeSec)) {
    return -1;
  }
  if (
    currentTimeSec < words[0][1] - 0.04 ||
    currentTimeSec > cue.endSec + 0.15
  ) {
    return -1;
  }

  let low = 0;
  let high = words.length - 1;
  let candidate = -1;

  while (low <= high) {
    const mid = (low + high) >> 1;
    if (words[mid][1] - 0.03 <= currentTimeSec) {
      candidate = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  return candidate;
}

/**
 * Splits a whitespace-delimited display token into leading punctuation,
 * clickable alphanumeric core (preserving internal apostrophes/hyphens),
 * and trailing punctuation.
 */
export function tokenizeDisplayWord(raw: string): {
  prefix: string;
  core: string;
  suffix: string;
} {
  if (!raw) return { prefix: "", core: "", suffix: "" };
  const match =
    /^([^A-Za-z0-9]*)([A-Za-z0-9]+(?:['’\-][A-Za-z0-9]+)*)([^A-Za-z0-9]*)$/.exec(
      raw
    );
  if (!match) {
    // Handle tokens that may contain accented letters or symbols inside a word
    const fallbackMatch =
      /^([^A-Za-z0-9À-ÖØ-öø-ÿ]*)([A-Za-z0-9À-ÖØ-öø-ÿ]+(?:['’\-][A-Za-z0-9À-ÖØ-öø-ÿ]+)*)([^A-Za-z0-9À-ÖØ-öø-ÿ]*)$/.exec(
        raw
      );
    if (!fallbackMatch) {
      // Pure punctuation or unusual symbol span (e.g. "C-3PO", "12:40" falls into fallback below)
      const looseMatch =
        /^([^A-Za-z0-9À-ÖØ-öø-ÿ]*)([A-Za-z0-9À-ÖØ-öø-ÿ](?:.*[A-Za-z0-9À-ÖØ-öø-ÿ])?)([^A-Za-z0-9À-ÖØ-öø-ÿ]*)$/.exec(
          raw
        );
      if (!looseMatch) {
        return { prefix: raw, core: "", suffix: "" };
      }
      return {
        prefix: looseMatch[1],
        core: looseMatch[2],
        suffix: looseMatch[3],
      };
    }
    return {
      prefix: fallbackMatch[1],
      core: fallbackMatch[2],
      suffix: fallbackMatch[3],
    };
  }
  return { prefix: match[1], core: match[2], suffix: match[3] };
}
