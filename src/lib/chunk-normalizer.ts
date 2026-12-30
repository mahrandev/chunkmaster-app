import { SPECIALIZED_BOOKS } from "@/data/specialized-books";

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;
const LATIN_CHAR_REGEX = /[A-Za-z]/;
const BILINGUAL_SPLIT_REGEX = /\s+[—–-]\s+|\s*\|\s*/;

const SPECIALIZED_CATEGORY_SET = new Set(
  SPECIALIZED_BOOKS.map((book) => book.categoryName.trim().toLowerCase())
);

export { normalizeChunkKey } from "./chunk-key";

/**
 * Separates legacy combined `"Arabic — English"` or Arabic-only card meanings
 * into clean English meaning and optional Arabic hint without mutating stored rows.
 */
export function splitLegacyBilingualMeaning(
  meaning: string,
  explicitMeaningAr?: string | null
): { meaningEn: string; meaningAr: string | null } {
  const trimmedMeaning = typeof meaning === "string" ? meaning.trim() : "";
  const trimmedExplicitAr =
    typeof explicitMeaningAr === "string" && explicitMeaningAr.trim().length > 0
      ? explicitMeaningAr.trim()
      : null;

  const parts = trimmedMeaning
    .split(BILINGUAL_SPLIT_REGEX)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 2) {
    const [left, right] = parts;
    const leftHasAr = ARABIC_CHAR_REGEX.test(left);
    const leftHasLatin = LATIN_CHAR_REGEX.test(left);
    const rightHasAr = ARABIC_CHAR_REGEX.test(right);
    const rightHasLatin = LATIN_CHAR_REGEX.test(right);

    if (leftHasAr && !leftHasLatin && rightHasLatin) {
      return {
        meaningEn: right,
        meaningAr: trimmedExplicitAr ?? left,
      };
    }

    if (rightHasAr && !rightHasLatin && leftHasLatin) {
      return {
        meaningEn: left,
        meaningAr: trimmedExplicitAr ?? right,
      };
    }
  }

  const hasArabic = ARABIC_CHAR_REGEX.test(trimmedMeaning);
  const hasLatin = LATIN_CHAR_REGEX.test(trimmedMeaning);

  if (hasArabic && !hasLatin) {
    return {
      meaningEn: "",
      meaningAr: trimmedExplicitAr ?? trimmedMeaning,
    };
  }

  return {
    meaningEn: trimmedMeaning,
    meaningAr: trimmedExplicitAr,
  };
}

/**
 * Returns true only when the card belongs to one of the 8 pre-specialized
 * career book tracks (used to hide "Learn by Specialty" on already-specialized cards).
 */
export function isSpecializedBookCategory(category?: string | null): boolean {
  if (typeof category !== "string") return false;
  const trimmed = category.trim().toLowerCase();
  if (!trimmed) return false;
  return SPECIALIZED_CATEGORY_SET.has(trimmed);
}
