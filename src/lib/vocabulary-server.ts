import essentialWordsRaw from "@/data/4000-essential-words.json";
import essentialWordsArRaw from "@/data/essential-words-ar.json";
import {
  buildVocabUnitId,
  getBookCefrLevel,
  type EssentialBookNumber,
} from "@/data/curriculum-levels";
import type { EssentialWord } from "@/types";
import { normalizeWordType } from "@/lib/word-type";

import type {
  BookUnitSummary,
  EssentialMainWord,
  VocabularySearchResult,
} from "@/types/vocabulary";

export type { BookUnitSummary, EssentialMainWord, VocabularySearchResult };

const essentialArMap = essentialWordsArRaw as Record<string, string>;

const MAIN_WORDS: EssentialMainWord[] = (essentialWordsRaw as EssentialWord[])
  .filter((entry) => entry.type === "main")
  .map((entry) => {
    const rawAr = essentialArMap[entry.id];
    const meaningAr =
      typeof rawAr === "string" && rawAr.trim().length > 0
        ? rawAr.trim()
        : null;
    return {
      ...entry,
      wordType: normalizeWordType(entry.wordType),
      meaning_ar: meaningAr ?? entry.meaning_ar,
      meaningAr,
    };
  });

export function getEssentialMainWords(): EssentialMainWord[] {
  return MAIN_WORDS;
}

export function getEssentialUnitWords(
  bookNum: number,
  unitNum: number
): EssentialMainWord[] {
  return MAIN_WORDS.filter(
    (entry) => entry.book === bookNum && entry.unit === unitNum
  ).sort(
    (a, b) =>
      (a.index_in_unit ?? 0) - (b.index_in_unit ?? 0) ||
      (a.global_index ?? 0) - (b.global_index ?? 0)
  );
}

export function searchEssentialWords(
  query: string,
  limit = 25
): VocabularySearchResult[] {
  const trimmed = query.trim().toLowerCase();
  if (trimmed.length < 2) {
    return [];
  }

  const maxResults = Math.max(1, limit);

  const scored: Array<{ rank: number; entry: EssentialMainWord }> = [];
  for (const entry of MAIN_WORDS) {
    const lowerWord = entry.word.toLowerCase();
    const lowerMeaning = entry.meaning_clean.toLowerCase();
    const lowerMeaningAr = entry.meaningAr?.toLowerCase() ?? "";

    let rank = -1;
    if (lowerWord === trimmed) {
      rank = 0;
    } else if (lowerWord.startsWith(trimmed)) {
      rank = 1;
    } else if (lowerWord.includes(trimmed)) {
      rank = 2;
    } else if (
      lowerMeaning.includes(trimmed) ||
      lowerMeaningAr.includes(trimmed)
    ) {
      rank = 3;
    }

    if (rank >= 0) {
      scored.push({ rank, entry });
    }
  }

  scored.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.entry.book - b.entry.book ||
      a.entry.unit - b.entry.unit ||
      (a.entry.index_in_unit ?? 0) - (b.entry.index_in_unit ?? 0)
  );

  return scored.slice(0, maxResults).map(({ entry }) => ({
    id: entry.id,
    word: entry.word,
    ipa: entry.ipa ?? "",
    wordType: normalizeWordType(entry.wordType),
    book: entry.book,
    unit: entry.unit,
    level: getBookCefrLevel(entry.book as EssentialBookNumber),
    meaningEn: entry.meaning_clean,
    meaningAr: entry.meaningAr,
    example: entry.example_clean,
  }));
}

export function getBookUnitsSummary(
  bookNum: EssentialBookNumber
): BookUnitSummary[] {
  const level = getBookCefrLevel(bookNum);
  const units: BookUnitSummary[] = [];

  for (let unitNum = 1; unitNum <= 30; unitNum += 1) {
    const words = getEssentialUnitWords(bookNum, unitNum);
    units.push({
      bookNum,
      unitNum,
      unitId: buildVocabUnitId(bookNum, unitNum),
      level,
      wordCount: words.length,
      previewWords: words.slice(0, 4).map((item) => item.word),
    });
  }

  return units;
}
