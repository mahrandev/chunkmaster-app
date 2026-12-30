import type {
  ReviewMethod,
  SingleCardReviewMode,
  StudySessionConfig,
} from "@/types";

const SINGLE_REVIEW_MODES: readonly SingleCardReviewMode[] = [
  "flashcard",
  "dictation",
  "meaning_to_word",
];

function isReviewMethod(value: unknown): value is ReviewMethod {
  return (
    value === "flashcard" ||
    value === "dictation" ||
    value === "meaning_to_word" ||
    value === "mix"
  );
}

/**
 * Resolves and migrates persisted study setup config from localStorage into the
 * simplified Review Method structure, defaulting session mode to `due`.
 */
export function resolveStudyConfig(raw: unknown): StudySessionConfig {
  const obj =
    raw && typeof raw === "object" && !Array.isArray(raw)
      ? (raw as Record<string, unknown>)
      : {};

  let reviewMethod: ReviewMethod = "flashcard";
  if (isReviewMethod(obj.reviewMethod)) {
    reviewMethod = obj.reviewMethod;
  } else if (obj.practiceMode === "writing") {
    reviewMethod = "dictation";
  } else if (obj.cardDirection === "reverse") {
    reviewMethod = "meaning_to_word";
  }

  const category =
    typeof obj.category === "string" && obj.category.trim().length > 0
      ? obj.category
      : "All";

  const rawLimit = obj.sessionLimit;
  const sessionLimit =
    rawLimit === 0 || rawLimit === 10 || rawLimit === 20 || rawLimit === 50
      ? rawLimit
      : 20;

  return {
    category,
    wordType: "All",
    mode: "due",
    reviewMethod,
    sessionLimit,
  };
}

/**
 * Assigns a concrete single-card review mode to every card ID in a session.
 * In `mix` mode, shuffles a balanced rotation of all 3 review modes.
 */
export function assignCardReviewModes(
  cardIds: readonly string[],
  reviewMethod: ReviewMethod,
  rng: () => number = Math.random
): Record<string, SingleCardReviewMode> {
  const result: Record<string, SingleCardReviewMode> = {};
  if (cardIds.length === 0) return result;

  if (reviewMethod !== "mix") {
    for (const id of cardIds) {
      result[id] = reviewMethod;
    }
    return result;
  }

  const pool: SingleCardReviewMode[] = [];
  for (let i = 0; i < cardIds.length; i++) {
    pool.push(SINGLE_REVIEW_MODES[i % SINGLE_REVIEW_MODES.length]);
  }

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }

  cardIds.forEach((id, idx) => {
    result[id] = pool[idx];
  });
  return result;
}

/**
 * Pure utility helpers shared by the Study Session UI components.
 */

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const MULTIWORD_STOPWORDS = new Set([
  "about",
  "after",
  "before",
  "between",
  "could",
  "every",
  "first",
  "other",
  "should",
  "their",
  "there",
  "these",
  "thing",
  "those",
  "through",
  "under",
  "where",
  "which",
  "while",
  "would",
]);

function buildWordCorePattern(word: string): string {
  const clean = word.trim();
  const base = escapeRegExp(clean);
  const variants = [`${base}(?:['’]s|s|es|d|ed|ing|er|ers|est|ly|ies|ied)?`];

  if (clean.length >= 4 && /e$/i.test(clean)) {
    const stem = escapeRegExp(clean.slice(0, -1));
    variants.push(`${stem}(?:d|ed|ing|es|er|ers|s)`);
  }
  if (clean.length >= 4 && /y$/i.test(clean)) {
    const stem = escapeRegExp(clean.slice(0, -1));
    variants.push(`${stem}(?:es|ed|ing|ies|ied)`);
  }

  return `(?:${variants.join("|")})`;
}

function buildWordPattern(word: string): string {
  return `\\b${buildWordCorePattern(word)}\\b`;
}

/**
 * Replaces occurrences (and common English inflections) of the target chunk
 * in a meaning or example sentence with blanks for active recall & spelling drills.
 */
export function maskChunkInText(text: string, chunk: string): string {
  const trimmedChunk = chunk.trim();
  if (!text || !trimmedChunk) return text;

  let masked = text;
  const words = trimmedChunk.split(/\s+/).filter(Boolean);

  if (words.length === 1) {
    const wordRegex = new RegExp(buildWordPattern(words[0]), "gi");
    if (wordRegex.test(masked)) {
      masked = masked.replace(wordRegex, "[ _____ ]");
    } else {
      const looseRegex = new RegExp(escapeRegExp(trimmedChunk), "gi");
      masked = masked.replace(looseRegex, "[ _____ ]");
    }
    return masked;
  }

  // Multi-word chunk: mask the full phrase (and inflected trailing word) first
  const prefix = words.slice(0, -1).map(escapeRegExp).join("\\s+");
  const lastWordCore = buildWordCorePattern(words[words.length - 1]);
  const phraseRegex = new RegExp(`\\b${prefix}\\s+${lastWordCore}\\b`, "gi");
  if (phraseRegex.test(masked)) {
    masked = masked.replace(phraseRegex, "[ _____ ]");
  } else {
    const loosePhraseRegex = new RegExp(escapeRegExp(trimmedChunk), "gi");
    masked = masked.replace(loosePhraseRegex, "[ _____ ]");
  }

  // Also mask distinctive constituent content words (>= 5 chars) if they appear separately
  for (const w of words) {
    const cleanW = w.replace(/[^a-zA-Z'-]/g, "");
    if (cleanW.length >= 5 && !MULTIWORD_STOPWORDS.has(cleanW.toLowerCase())) {
      const subRegex = new RegExp(buildWordPattern(cleanW), "gi");
      masked = masked.replace(subRegex, "[ _____ ]");
    }
  }

  return masked;
}

export const maskChunkInExample = maskChunkInText;

/**
 * Canonical normalization for spelling comparison (whitespace + smart quotes).
 */
export function normalizeSpellingAnswer(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[’‘`]/g, "'")
    .toLowerCase();
}

/**
 * Generates a progressive letter-mask hint for spelling/recall drills.
 * level 1: reveals first letter of each word
 * level 2: reveals first/last letters and vowels
 */
export function buildProgressiveHint(target: string, level: 1 | 2): string {
  const words = target.trim().split(/\s+/);
  const masked = words
    .map((word) => {
      const chars = Array.from(word);
      if (chars.length <= 1) return word;

      return chars
        .map((ch, idx) => {
          if (!/[a-zA-Z0-9]/.test(ch)) return ch;
          if (idx === 0) return ch;
          if (level >= 2 && (idx === chars.length - 1 || "aeiouAEIOU".includes(ch))) {
            return ch;
          }
          return "_";
        })
        .join(" ");
    })
    .join("   ");

  const letterCount = target.replace(/\s+/g, "").length;
  return `${masked} (${letterCount})`;
}

export interface SpellingDiffToken {
  char: string;
  matched: boolean;
}

/**
 * Produces character-by-character alignment against the expected chunk
 * so learners immediately spot where a spelling attempt diverged.
 */
export function computeSpellingDiff(attempt: string, target: string): SpellingDiffToken[] {
  const cleanAttempt = attempt.trim();
  const cleanTarget = target.trim();

  return Array.from(cleanTarget).map((expectedChar, index) => {
    const attemptChar = cleanAttempt[index];
    const matched =
      attemptChar !== undefined &&
      attemptChar.toLowerCase() === expectedChar.toLowerCase();
    return {
      char: expectedChar,
      matched,
    };
  });
}

/**
 * Formats seconds into mm:ss for session summary displays.
 */
export function formatSessionDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}
