/**
 * Deterministic English pronunciation, syllable, and phoneme counting helpers
 * for public dictionary & word comparison pages.
 */

const MULTI_CHAR_IPA_PHONEMES = [
  "tʃ",
  "dʒ",
  "eɪ",
  "aɪ",
  "ɔɪ",
  "aʊ",
  "oʊ",
  "əʊ",
  "ɪə",
  "eə",
  "ʊə",
  "ɑː",
  "iː",
  "uː",
  "ɔː",
  "ɜː",
  "ɝː",
  "ɚ",
  "ər",
  "er",
] as const;

function countTokenSyllables(token: string): number {
  const clean = token.toLowerCase().replace(/[^a-z]/g, "");
  if (!clean) return 0;
  if (clean.length <= 3) return 1;

  // Preserve syllabic -le endings while stripping silent trailing -e / -es / -ed
  let working = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "");
  working = working.replace(/^y/, "");

  const vowelGroups = working.match(/[aeiouy]{1,2}/g);
  let baseCount = vowelGroups ? vowelGroups.length : 1;

  // Account for common English vowel hiatuses (e.g. "denial", "trial", "theory", "fluent")
  // while keeping palatalized endings like "-tial/-cial/-tion" as one syllable.
  const hiatusMatches = working.match(/(?<![cstg])ia|(?<![cst])io|eo|(?<![gq])u[aeo]/g);
  if (hiatusMatches) {
    baseCount += hiatusMatches.length;
  }

  return Math.max(1, baseCount);
}

/**
 * Estimates English syllable count for a single word or lexical phrase.
 */
export function countWordSyllables(word: string): number {
  const tokens = word
    .trim()
    .split(/[\s-]+/)
    .map((t) => t.replace(/[^a-zA-Z]/g, ""))
    .filter(Boolean);

  if (tokens.length === 0) return 1;

  let total = 0;
  for (const token of tokens) {
    total += countTokenSyllables(token);
  }
  return Math.max(1, total);
}

/**
 * Estimates phoneme count from an IPA transcription string by normalizing stress/dots
 * and collapsing standard English diphthongs, affricates, and long vowels.
 */
export function estimateIpaPhonemeCount(ipa?: string | null): number | null {
  if (!ipa || typeof ipa !== "string") return null;

  let cleaned = ipa
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/[ˈˌ.\s()\[\]-]/g, "");

  if (!cleaned) return null;

  let count = 0;
  for (const cluster of MULTI_CHAR_IPA_PHONEMES) {
    while (cleaned.includes(cluster)) {
      cleaned = cleaned.replace(cluster, "");
      count += 1;
    }
  }

  // Strip any leftover length marks after matching long vowels
  cleaned = cleaned.replace(/ː/g, "");
  count += Array.from(cleaned).length;

  return count > 0 ? count : null;
}

export interface PronunciationSummary {
  syllables: number;
  phonemes: number | null;
  isPhrase: boolean;
}

export function buildPronunciationSummary(
  word: string,
  ipa?: string | null
): PronunciationSummary {
  const tokens = word.trim().split(/[\s-]+/).filter(Boolean);
  return {
    syllables: countWordSyllables(word),
    phonemes: estimateIpaPhonemeCount(ipa),
    isPhrase: tokens.length > 1,
  };
}
