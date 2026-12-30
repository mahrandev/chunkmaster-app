import type { ShadowingClip, ShadowingCue } from "@/data/shadowing-clips";
import { tokenizeCueWithChunks } from "@/lib/shadowing-utils";

export const MAX_WORDS_BY_LEVEL: Record<ShadowingClip["difficulty"], number> = {
  A1: 8,
  A2: 8,
  B1: 9,
  B2: 9,
};

export const MAX_CHARS_PER_CUE = 64;
export const MAX_CUE_DURATION_SEC = 3.5;
export const MIN_CUE_DURATION_SEC = 0.4;
export const MAX_SENTENCES_PER_CUE = 1;
export const MIN_FIRST_CUE_LEAD_IN_SEC = 0.3;

export const MIN_WPS_STANDARD = 0.75;
export const MAX_WPS_STANDARD = 5.5;
export const MAX_WPS_FAST_SHORT = 9.0;
export const MIN_WPS_SHORT = 0.3;
export const MAX_WPS_SHORT = 7.5;

const MULTI_SPEAKER_SYMBOL_REGEX = /[&/,]|\band\b/i;
const DIALOGUE_DASH_REGEX = /—|\s-\s/;
const ABBREVIATION_REGEX =
  /\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|Prof|vs|etc|e\.g|i\.e|a\.m|p\.m|U\.S|U\.K)\./gi;

export interface ShadowingValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export function countCueWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

export function countCueSentences(text: string): number {
  const cleaned = text
    .replace(/\.{3,}|…/g, " ")
    .replace(ABBREVIATION_REGEX, (m) => m.replace(/\./g, ""))
    .replace(/(?<!\w)\.\d+|\d+\.\d+/g, (m) => m.replace(/\./g, ""));
  const matches = cleaned.match(/[.!?]+/g);
  return matches ? matches.length : 0;
}

export function validateShadowingCue(
  cue: ShadowingCue,
  clip: ShadowingClip,
  prevEnd: number
): ShadowingValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const startBound = clip.source.startSeconds ?? 0;
  const endBound =
    clip.source.type === "youtube"
      ? clip.source.endSeconds
      : clip.source.endSeconds ?? Number.POSITIVE_INFINITY;

  const prefix = `[${clip.id}/${cue.id}]`;

  if (!cue.id || !cue.id.trim()) {
    errors.push(`${prefix} Missing cue id`);
  }

  const en = cue.en.trim();
  const ar = cue.ar.trim();
  if (!en) {
    errors.push(`${prefix} Empty English text`);
  }
  if (!ar) {
    errors.push(`${prefix} Empty Arabic text`);
  }

  // Speaker must be single and explicit
  const speaker = cue.speaker?.trim() ?? "";
  if (!speaker) {
    errors.push(`${prefix} Missing speaker label`);
  } else if (MULTI_SPEAKER_SYMBOL_REGEX.test(speaker)) {
    errors.push(`${prefix} Multi-speaker label "${speaker}" is not allowed`);
  }

  // Prevent cramming multiple speaker turns with dashes
  if (DIALOGUE_DASH_REGEX.test(en)) {
    errors.push(`${prefix} Dialogue turn dash found in English text: "${en}"`);
  }
  if (DIALOGUE_DASH_REGEX.test(ar)) {
    errors.push(`${prefix} Dialogue turn dash found in Arabic text: "${ar}"`);
  }

  // Bounds & ordering
  if (!Number.isFinite(cue.start) || !Number.isFinite(cue.end)) {
    errors.push(`${prefix} Non-finite start/end timestamp`);
    return { valid: false, errors, warnings };
  }

  if (cue.start >= cue.end) {
    errors.push(`${prefix} start (${cue.start}) must be < end (${cue.end})`);
  }
  if (cue.start < startBound - 0.001) {
    errors.push(
      `${prefix} start (${cue.start}) precedes clip start (${startBound})`
    );
  }
  if (cue.end > endBound + 0.001) {
    errors.push(`${prefix} end (${cue.end}) exceeds clip end (${endBound})`);
  }
  if (cue.start < prevEnd - 0.001) {
    errors.push(
      `${prefix} start (${cue.start}) overlaps previous cue end (${prevEnd})`
    );
  }

  const duration = cue.end - cue.start;
  if (duration < MIN_CUE_DURATION_SEC - 0.001) {
    errors.push(
      `${prefix} Duration ${duration.toFixed(2)}s < min ${MIN_CUE_DURATION_SEC}s`
    );
  }
  if (duration > MAX_CUE_DURATION_SEC + 0.001) {
    errors.push(
      `${prefix} Duration ${duration.toFixed(2)}s > max ${MAX_CUE_DURATION_SEC}s`
    );
  }

  // Granularity limits
  const maxWords = MAX_WORDS_BY_LEVEL[clip.difficulty];
  const words = countCueWords(en);
  if (words > maxWords) {
    errors.push(
      `${prefix} Word count ${words} > max ${maxWords} for ${clip.difficulty}`
    );
  }

  if (en.length > MAX_CHARS_PER_CUE) {
    errors.push(
      `${prefix} Character count ${en.length} > max ${MAX_CHARS_PER_CUE}`
    );
  }

  const sentences = countCueSentences(en);
  if (sentences > MAX_SENTENCES_PER_CUE) {
    errors.push(
      `${prefix} Sentence count ${sentences} > max ${MAX_SENTENCES_PER_CUE}`
    );
  }

  // Speech rate sanity (WPS)
  if (duration > 0 && words > 0) {
    const wps = words / duration;
    const minWps = words >= 4 ? MIN_WPS_STANDARD : MIN_WPS_SHORT;
    const maxWps =
      words >= 4
        ? duration <= 1.6
          ? MAX_WPS_FAST_SHORT
          : MAX_WPS_STANDARD
        : MAX_WPS_SHORT;
    if (wps < minWps || wps > maxWps) {
      errors.push(
        `${prefix} Speech rate ${wps.toFixed(2)} WPS out of bounds [${minWps}, ${maxWps}] (${words}w / ${duration.toFixed(2)}s)`
      );
    } else if (words >= 4 && duration > 1.6 && (wps < 1.0 || wps > 4.8)) {
      warnings.push(
        `${prefix} Borderline speech rate ${wps.toFixed(2)} WPS (${words}w / ${duration.toFixed(2)}s)`
      );
    }
  }

  // keyChunks must match inside cue.en and tokenize cleanly
  if (cue.keyChunks && cue.keyChunks.length > 0) {
    const lowerEn = en.toLowerCase();
    const tokens = tokenizeCueWithChunks(en, cue.keyChunks);
    for (const kc of cue.keyChunks) {
      if (!lowerEn.includes(kc.chunk.toLowerCase())) {
        errors.push(
          `${prefix} keyChunk "${kc.chunk}" not found in "${en}"`
        );
      } else if (!tokens.some((t) => t.chunk?.chunk === kc.chunk)) {
        errors.push(
          `${prefix} keyChunk "${kc.chunk}" failed tokenization in "${en}"`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function validateShadowingClip(
  clip: ShadowingClip
): ShadowingValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (clip.source.type === "youtube") {
    const windowDur = clip.source.endSeconds - clip.source.startSeconds;
    if (Math.abs(windowDur - clip.durationSeconds) > 1) {
      errors.push(
        `[${clip.id}] durationSeconds (${clip.durationSeconds}) mismatches YouTube window (${windowDur})`
      );
    }
  } else if (
    typeof clip.source.startSeconds === "number" &&
    typeof clip.source.endSeconds === "number"
  ) {
    const windowDur = clip.source.endSeconds - clip.source.startSeconds;
    if (Math.abs(windowDur - clip.durationSeconds) > 1) {
      errors.push(
        `[${clip.id}] durationSeconds (${clip.durationSeconds}) mismatches MP4 window (${windowDur})`
      );
    }
  }

  if (clip.cues.length === 0) {
    errors.push(`[${clip.id}] Clip has no cues`);
    return { valid: false, errors, warnings };
  }

  const seenCueIds = new Set<string>();
  const startBound = clip.source.startSeconds ?? 0;
  if (
    startBound > 0 &&
    Number.isFinite(clip.cues[0].start) &&
    clip.cues[0].start - startBound < MIN_FIRST_CUE_LEAD_IN_SEC - 0.001
  ) {
    errors.push(
      `[${clip.id}] First cue start (${clip.cues[0].start}) has insufficient lead-in from clip start (${startBound}); require >= ${MIN_FIRST_CUE_LEAD_IN_SEC.toFixed(2)}s to prevent first-word cutoff`
    );
  }
  let prevEnd = startBound;

  for (const cue of clip.cues) {
    if (seenCueIds.has(cue.id)) {
      errors.push(`[${clip.id}/${cue.id}] Duplicate cue id`);
    }
    seenCueIds.add(cue.id);

    const result = validateShadowingCue(cue, clip, prevEnd);
    errors.push(...result.errors);
    warnings.push(...result.warnings);

    if (Number.isFinite(cue.end)) {
      prevEnd = Math.max(prevEnd, cue.end);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}
