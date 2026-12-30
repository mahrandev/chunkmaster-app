import { maskChunkInText } from "@/lib/study-utils";

export interface RefinedWordCandidate {
  word: string;
  meaning_clean: string;
  example_clean: string;
}

export interface WordRefinementValidationResult {
  valid: boolean;
  reasons: string[];
}

const HTML_TAG_REGEX = /<[^>]+>/;
const ARABIC_CHAR_REGEX = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/;
const MULTI_SENTENCE_REGEX = /[.!?]["')\]]?\s+[A-Z0-9"'(]/;

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function meaningLeaksTargetWord(meaning: string, targetWord: string): boolean {
  const cleanTarget = targetWord.trim().toLowerCase();
  if (!cleanTarget) return false;

  const escaped = escapeRegex(cleanTarget);
  const directRegex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
  if (directRegex.test(meaning)) {
    return true;
  }

  return false;
}

/**
 * Validates an AI-refined vocabulary entry before it can be previewed or
 * written back into `src/data/4000-essential-words.json`.
 */
export function validateRefinedWordEntry(
  word: string,
  meaningClean: string,
  exampleClean: string
): WordRefinementValidationResult {
  const reasons: string[] = [];
  const trimmedWord = word.trim();
  const meaning = meaningClean.trim();
  const example = exampleClean.trim();

  if (!trimmedWord) {
    reasons.push("missing_target_word");
  }

  if (!meaning) {
    reasons.push("missing_meaning_clean");
  } else {
    if (HTML_TAG_REGEX.test(meaning)) {
      reasons.push("meaning_contains_html");
    }
    if (ARABIC_CHAR_REGEX.test(meaning)) {
      reasons.push("meaning_contains_arabic");
    }
    const meaningWordCount = countWords(meaning);
    if (meaningWordCount < 3 || meaningWordCount > 14) {
      reasons.push(`meaning_word_count_out_of_range:${meaningWordCount}`);
    }
    if (meaningLeaksTargetWord(meaning, trimmedWord)) {
      reasons.push("meaning_leaks_target_word");
    }
  }

  if (!example) {
    reasons.push("missing_example_clean");
  } else {
    if (HTML_TAG_REGEX.test(example)) {
      reasons.push("example_contains_html");
    }
    if (ARABIC_CHAR_REGEX.test(example)) {
      reasons.push("example_contains_arabic");
    }
    if (MULTI_SENTENCE_REGEX.test(example)) {
      reasons.push("example_multiple_sentences");
    }
    const exampleWordCount = countWords(example);
    if (exampleWordCount < 6 || exampleWordCount > 16) {
      reasons.push(`example_word_count_out_of_range:${exampleWordCount}`);
    }
    if (trimmedWord && !maskChunkInText(example, trimmedWord).includes("[ _____ ]")) {
      reasons.push("example_missing_target_word_match");
    }
  }

  return {
    valid: reasons.length === 0,
    reasons,
  };
}
