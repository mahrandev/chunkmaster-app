import { SPECIALIZED_BOOKS, findSpecializedBookBySlug } from "@/data/specialized-books";
import {
  CAREER_UNITS_PER_TRACK,
  buildCareerUnitId,
  getCareerTrackSubtitlesAr,
  getCareerUnitTopic,
  type CareerSearchResult,
  type CareerTrackSummary,
  type CareerUnitSummary,
  type CareerWordEntry,
} from "@/lib/career-units";
import { normalizeWordType } from "@/lib/word-type";
import type { SpecializedWordEntry } from "@/types";

const trackWordsCache = new Map<string, Promise<CareerWordEntry[]>>();

function normalizeEntry(entry: SpecializedWordEntry): CareerWordEntry {
  const meaningAr =
    typeof entry.meaning_ar === "string" && entry.meaning_ar.trim().length > 0
      ? entry.meaning_ar.trim()
      : null;

  return {
    ...entry,
    ipa: typeof entry.ipa === "string" ? entry.ipa.trim() : "",
    wordType: normalizeWordType(entry.wordType),
    meaning_ar: meaningAr ?? entry.meaning_ar,
    meaningAr,
    tags: typeof entry.tags === "string" ? entry.tags.trim() : "",
  };
}

export async function getCareerTrackWords(
  trackSlug: string
): Promise<CareerWordEntry[]> {
  const book = findSpecializedBookBySlug(trackSlug);
  if (!book) return [];

  let cached = trackWordsCache.get(book.topicSlug);
  if (!cached) {
    cached = book.dataImport().then((mod) => {
      const rawList = (mod.default ?? mod) as SpecializedWordEntry[];
      return rawList
        .map(normalizeEntry)
        .sort(
          (a, b) =>
            a.unit - b.unit ||
            (a.index_in_unit ?? 0) - (b.index_in_unit ?? 0) ||
            (a.global_index ?? 0) - (b.global_index ?? 0)
        );
    });
    trackWordsCache.set(book.topicSlug, cached);
  }

  return cached;
}

export async function getCareerUnitWords(
  trackSlug: string,
  unitNum: number
): Promise<CareerWordEntry[]> {
  if (!Number.isInteger(unitNum) || unitNum < 1 || unitNum > CAREER_UNITS_PER_TRACK) {
    return [];
  }
  const allWords = await getCareerTrackWords(trackSlug);
  return allWords.filter((entry) => entry.unit === unitNum);
}

export async function getCareerTrackUnitsSummary(
  trackSlug: string
): Promise<CareerUnitSummary[]> {
  const book = findSpecializedBookBySlug(trackSlug);
  if (!book) return [];

  const allWords = await getCareerTrackWords(trackSlug);
  const units: CareerUnitSummary[] = [];

  for (let unitNum = 1; unitNum <= CAREER_UNITS_PER_TRACK; unitNum += 1) {
    const unitWords = allWords.filter((entry) => entry.unit === unitNum);
    const topic = getCareerUnitTopic(book.topicSlug, unitNum, unitWords[0]?.tags);

    units.push({
      unitId: buildCareerUnitId(book.topicSlug, unitNum),
      trackSlug: book.topicSlug,
      unitNum,
      topicEn: topic.en,
      topicAr: topic.ar,
      wordCount: unitWords.length,
      previewWords: unitWords.slice(0, 4).map((item) => item.word),
    });
  }

  return units;
}

export async function getCareerTrackSummaries(): Promise<CareerTrackSummary[]> {
  return Promise.all(
    SPECIALIZED_BOOKS.map(async (book) => {
      const units = await getCareerTrackUnitsSummary(book.topicSlug);
      return {
        levelCode: book.levelCode,
        topicSlug: book.topicSlug,
        title: book.title,
        titleAr: book.titleAr ?? book.title,
        subtitle: book.subtitle,
        subtitleAr: getCareerTrackSubtitlesAr(book.levelCode) || book.subtitle,
        description: book.description ?? book.subtitle,
        descriptionAr: book.descriptionAr ?? getCareerTrackSubtitlesAr(book.levelCode) ?? book.subtitle,
        categoryName: book.categoryName,
        totalWords: book.totalWords,
        unitCount: units.length || CAREER_UNITS_PER_TRACK,
        iconName: book.iconName,
        gradientFrom: book.gradientFrom,
        gradientTo: book.gradientTo,
        sampleTopics: units.slice(0, 3).map((u) => ({
          en: u.topicEn,
          ar: u.topicAr,
        })),
      };
    })
  );
}

export async function searchCareerWords(
  query: string,
  limit = 25
): Promise<CareerSearchResult[]> {
  const trimmed = query.trim().toLowerCase();
  if (trimmed.length < 2) {
    return [];
  }

  const maxResults = Math.max(1, limit);
  const scored: Array<{
    rank: number;
    trackIndex: number;
    entry: CareerWordEntry;
    trackSlug: string;
    trackTitleEn: string;
    trackTitleAr: string;
  }> = [];

  const allTrackWords = await Promise.all(
    SPECIALIZED_BOOKS.map((book) => getCareerTrackWords(book.topicSlug))
  );

  for (let trackIndex = 0; trackIndex < SPECIALIZED_BOOKS.length; trackIndex += 1) {
    const book = SPECIALIZED_BOOKS[trackIndex];
    const words = allTrackWords[trackIndex] ?? [];

    for (const entry of words) {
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
        scored.push({
          rank,
          trackIndex,
          entry,
          trackSlug: book.topicSlug,
          trackTitleEn: book.title,
          trackTitleAr: book.titleAr ?? book.title,
        });
      }
    }
  }

  scored.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.trackIndex - b.trackIndex ||
      a.entry.unit - b.entry.unit ||
      (a.entry.index_in_unit ?? 0) - (b.entry.index_in_unit ?? 0)
  );

  return scored.slice(0, maxResults).map((item) => {
    const topic = getCareerUnitTopic(
      item.trackSlug,
      item.entry.unit,
      item.entry.tags
    );
    return {
      id: item.entry.id,
      word: item.entry.word,
      ipa: item.entry.ipa,
      wordType: item.entry.wordType,
      trackSlug: item.trackSlug,
      trackTitleEn: item.trackTitleEn,
      trackTitleAr: item.trackTitleAr,
      unitNum: item.entry.unit,
      topicEn: topic.en,
      topicAr: topic.ar,
      meaningEn: item.entry.meaning_clean,
      meaningAr: item.entry.meaningAr,
      example: item.entry.example_clean,
    };
  });
}

export function getAllSpecializedCategories(): string[] {
  return SPECIALIZED_BOOKS.map((book) => book.categoryName);
}
