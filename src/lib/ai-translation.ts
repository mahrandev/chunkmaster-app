const LATIN_WORD_SEQUENCE_REGEX =
  /[A-Za-z][A-Za-z'’\-]*(?:[\s,،/&+.]*[A-Za-z][A-Za-z'’\-]*)*/g;
const ARABIC_LETTER_REGEX = /[\u0600-\u06FF]/;

/**
 * Strips English/Latin expansions that AI models sometimes embed inside an
 * Arabic translation (for example:
 * `"لَيْسَ (اختصار عامي لـ am not, is not, are not, has not, have not)"`).
 *
 * Keeping `translationAr` Arabic-only prevents mixed-direction clutter in RTL
 * inputs and `<ArabicHint />`, and keeps the English expansion where it
 * belongs — in the English `meaning` field.
 */
export function sanitizeArabicTranslation(raw: string): string {
  if (typeof raw !== "string") return "";
  const original = raw.trim();
  if (!original) return "";

  // Leave non-Arabic values untouched (nothing to sanitize here).
  if (!ARABIC_LETTER_REGEX.test(original)) return original;

  let cleaned = original;

  // Remove parenthetical / bracketed segments that contain Latin letters.
  cleaned = cleaned.replace(/\([^()]*[A-Za-z][^()]*\)/g, " ");
  cleaned = cleaned.replace(/\[[^\[\]]*[A-Za-z][^\[\]]*\]/g, " ");

  // Remove any remaining Latin words or expansions.
  cleaned = cleaned.replace(LATIN_WORD_SEQUENCE_REGEX, " ");

  // Clean up artifacts left behind by removed segments.
  cleaned = cleaned
    .replace(/\(\s*\)|\[\s*\]/g, " ")
    .replace(/\s+([،,.!؟?;؛:])/g, "$1")
    .replace(/([،,.!؟?;؛:])\s*([،,.!؟?;؛:])+/g, "$1")
    .replace(/\s+لـ\s*$/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s،,.;؛:/\-–—]+|[\s،,.;؛:/\-–—]+$/g, "")
    .trim();

  return cleaned || original;
}
