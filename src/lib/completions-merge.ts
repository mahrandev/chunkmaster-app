import {
  CEFR_ORDER,
  buildVocabUnitId,
  computeLevelCompletion,
  getBookCefrLevel,
  LEVEL_TO_ESSENTIAL_BOOKS,
  resolveCompletableContent,
  type CompletedItemRecord,
  type CurriculumLevel,
  type EssentialBookNumber,
  type LevelCompletionSummary,
} from "@/data/curriculum-levels";
import { normalizeLegacyJourneyCategory } from "@/lib/legacy-level";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";
import {
  MULTI_CHAPTER_QUIZ_BOOK_IDS,
  buildReadingChapterContentId,
  getReadingChapterCount,
} from "@/lib/reading-quizzes";
import {
  ESSENTIAL_BOOKS,
  getJourneyCategoryNames,
} from "@/lib/journey-tracks";

export interface LessonCompletionRowInput {
  contentType: string;
  contentId: string;
  level?: string | null;
  score?: number | null;
  completedAt: Date | string;
}

export interface ReadingCompletionRowInput {
  itemId: string;
  itemType?: string;
  progressPercentage: number;
  maxProgressPercentage?: number | null;
  updatedAt: Date | string;
}

export interface JourneyProgressCompletionInput {
  level: string;
  progress: number;
  updatedAt?: Date | string | null;
}

export interface PassedBookExamInput {
  trackKey: string | null;
  overallScore: number;
  createdAt: Date | string;
}

export interface LegacyVocabCompletionInput {
  journeyProgress?: readonly JourneyProgressCompletionInput[];
  passedBookExams?: readonly PassedBookExamInput[];
  bookCardCounts?: Partial<Record<EssentialBookNumber, number>>;
  cefrCardCounts?: Partial<Record<CurriculumLevel, number>>;
}

const ESSENTIAL_BOOK_NUMBERS: readonly EssentialBookNumber[] = [
  1, 2, 3, 4, 5, 6,
];

const WORDS_PER_VOCAB_UNIT = 20;
const UNITS_PER_BOOK = 30;
const WORDS_PER_BOOK = WORDS_PER_VOCAB_UNIT * UNITS_PER_BOOK; // 600

// Legacy CEFR word denominators before C1 was merged into B2 (preserves 100% credit for prior 1,424-word B2 completers)
const LEGACY_CEFR_CREDIT_CAP: Record<CurriculumLevel, number> = {
  A1: 898,
  A2: 866,
  B1: 806,
  B2: 1424,
};

const CATEGORY_TO_BOOK_NUM = new Map<string, EssentialBookNumber>();
const CATEGORY_TO_CEFR_LEVEL = new Map<string, CurriculumLevel>();

for (const bookNum of ESSENTIAL_BOOK_NUMBERS) {
  for (const cat of getJourneyCategoryNames(`4000_Book_${bookNum}`)) {
    CATEGORY_TO_BOOK_NUM.set(cat.toLowerCase(), bookNum);
  }
}

for (const lvl of CEFR_ORDER) {
  for (const cat of getJourneyCategoryNames(lvl)) {
    CATEGORY_TO_CEFR_LEVEL.set(cat.toLowerCase(), lvl);
  }
}

export const ALL_ESSENTIAL_AND_CEFR_JOURNEY_CATEGORIES: readonly string[] =
  Array.from(
    new Set([
      ...ESSENTIAL_BOOK_NUMBERS.flatMap((bookNum) =>
        getJourneyCategoryNames(`4000_Book_${bookNum}`)
      ),
      ...CEFR_ORDER.flatMap((lvl) => getJourneyCategoryNames(lvl)),
    ])
  );

export const ALL_ESSENTIAL_AND_CEFR_JOURNEY_LEVELS: readonly string[] = [
  ...ESSENTIAL_BOOKS.map((b) => b.levelCode),
  ...CEFR_ORDER,
];

function toIsoString(value: Date | string | null | undefined): string {
  if (!value) return new Date(0).toISOString();
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? new Date(0).toISOString()
      : value.toISOString();
  }
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString();
}

/**
 * Aggregates card counts for Essential Books (1–6) and legacy CEFR Journey categories.
 * Works with both Prisma `groupBy` rows (`{ category, count }`) and Dexie `guestCards` rows.
 */
export function countEssentialBookCardsFromCategories(
  rows: readonly { category?: string | null; count?: number }[]
): {
  bookCardCounts: Partial<Record<EssentialBookNumber, number>>;
  cefrCardCounts: Partial<Record<CurriculumLevel, number>>;
} {
  const bookCardCounts: Partial<Record<EssentialBookNumber, number>> = {};
  const cefrCardCounts: Partial<Record<CurriculumLevel, number>> = {};

  for (const row of rows) {
    if (!row.category || typeof row.category !== "string") continue;
    const normalized = normalizeLegacyJourneyCategory(row.category).trim().toLowerCase();
    const increment =
      typeof row.count === "number" && Number.isFinite(row.count) && row.count > 0
        ? Math.trunc(row.count)
        : 1;

    const bookNum = CATEGORY_TO_BOOK_NUM.get(normalized);
    if (bookNum) {
      bookCardCounts[bookNum] = (bookCardCounts[bookNum] ?? 0) + increment;
      continue;
    }

    const cefrLvl = CATEGORY_TO_CEFR_LEVEL.get(normalized);
    if (cefrLvl) {
      cefrCardCounts[cefrLvl] = (cefrCardCounts[cefrLvl] ?? 0) + increment;
    }
  }

  return { bookCardCounts, cefrCardCounts };
}

/**
 * Derives `VOCAB_UNIT` completion credit from legacy/Journey progress, passed Book exams,
 * or full Essential/CEFR card decks without penalizing new learners who only saved a few cards.
 */
export function deriveLegacyVocabUnitCompletions(
  input?: LegacyVocabCompletionInput
): LessonCompletionRowInput[] {
  if (!input) return [];

  const derived: LessonCompletionRowInput[] = [];
  const journeyByLevel = new Map<string, JourneyProgressCompletionInput>();
  for (const row of input.journeyProgress ?? []) {
    if (typeof row.level === "string") {
      journeyByLevel.set(row.level, row);
    }
  }

  const bestPassedExamByTrack = new Map<
    string,
    { score: number; createdAt: string }
  >();
  for (const exam of input.passedBookExams ?? []) {
    if (!exam.trackKey || exam.overallScore < 70) continue;
    const prev = bestPassedExamByTrack.get(exam.trackKey);
    const createdAtIso = toIsoString(exam.createdAt);
    const score = Math.max(80, Math.min(100, Math.round(exam.overallScore)));
    if (!prev || score > prev.score || createdAtIso > prev.createdAt) {
      bestPassedExamByTrack.set(exam.trackKey, {
        score: prev ? Math.max(prev.score, score) : score,
        createdAt:
          prev && prev.createdAt > createdAtIso ? prev.createdAt : createdAtIso,
      });
    }
  }

  // 1. Credit Essential Books 1..6 (`4000_Book_1`..`4000_Book_6`)
  for (const bookNum of ESSENTIAL_BOOK_NUMBERS) {
    const levelCode = `4000_Book_${bookNum}`;
    const journeyRow = journeyByLevel.get(levelCode);
    const bookCardCount = Math.max(0, input.bookCardCounts?.[bookNum] ?? 0);
    const passedExam = bestPassedExamByTrack.get(levelCode);

    let creditedUnits = 0;
    let score = 100;
    let completedAt = toIsoString(journeyRow?.updatedAt);

    if (passedExam) {
      creditedUnits = UNITS_PER_BOOK;
      score = passedExam.score;
      completedAt =
        passedExam.createdAt > completedAt ? passedExam.createdAt : completedAt;
    } else if (bookCardCount >= WORDS_PER_BOOK) {
      creditedUnits = UNITS_PER_BOOK;
      score = 100;
    } else if (journeyRow) {
      const effectiveWords = Math.max(
        Math.max(0, journeyRow.progress),
        bookCardCount
      );
      creditedUnits = Math.min(
        UNITS_PER_BOOK,
        Math.floor(effectiveWords / WORDS_PER_VOCAB_UNIT)
      );
      score = 100;
    }

    if (creditedUnits > 0) {
      const cefrLevel = getBookCefrLevel(bookNum);
      for (let unitNum = 1; unitNum <= creditedUnits; unitNum += 1) {
        derived.push({
          contentType: "VOCAB_UNIT",
          contentId: buildVocabUnitId(bookNum, unitNum),
          level: cefrLevel,
          score,
          completedAt,
        });
      }
    }
  }

  // 2. Credit legacy CEFR Journey tracks (`A1`, `A2`, `B1`, `B2`)
  for (const lvl of CEFR_ORDER) {
    const journeyRow = journeyByLevel.get(lvl);
    const cefrCardCount = Math.max(0, input.cefrCardCounts?.[lvl] ?? 0);
    const totalCefrWords = LEGACY_CEFR_CREDIT_CAP[lvl];
    if (!totalCefrWords || totalCefrWords <= 0) continue;

    if (!journeyRow && cefrCardCount < totalCefrWords) {
      continue;
    }

    const effectiveWords = Math.max(
      Math.max(0, journeyRow?.progress ?? 0),
      cefrCardCount
    );
    const books = LEVEL_TO_ESSENTIAL_BOOKS[lvl];
    const totalUnits = books.length * UNITS_PER_BOOK;
    const ratio = Math.min(1, effectiveWords / totalCefrWords);
    const creditedUnits = Math.floor(ratio * totalUnits);
    const completedAt = toIsoString(journeyRow?.updatedAt);

    for (let idx = 0; idx < creditedUnits; idx += 1) {
      const bookNum = books[Math.floor(idx / UNITS_PER_BOOK)];
      const unitNum = (idx % UNITS_PER_BOOK) + 1;
      if (!bookNum) continue;
      derived.push({
        contentType: "VOCAB_UNIT",
        contentId: buildVocabUnitId(bookNum, unitNum),
        level: lvl,
        score: 100,
        completedAt,
      });
    }
  }

  return derived;
}

/**
 * Pure, client-safe SSOT merger for `UserLessonCompletion` / `GuestLessonCompletion`
 * rows, monotonic `ReadingProgress` / `GuestReadingProgress (maxProgressPercentage >= 100)`,
 * and legacy/Journey vocabulary completion credit.
 */
export function mergeUserCompletions(
  lessonRows: readonly LessonCompletionRowInput[],
  readingRows: readonly ReadingCompletionRowInput[],
  legacyVocab?: LegacyVocabCompletionInput
): {
  completions: CompletedItemRecord[];
  byLevel: Record<CurriculumLevel, LevelCompletionSummary>;
} {
  const deduped = new Map<string, CompletedItemRecord>();
  const legacyRows = deriveLegacyVocabUnitCompletions(legacyVocab);
  const combinedLessonRows =
    legacyRows.length > 0 ? [...legacyRows, ...lessonRows] : lessonRows;

  for (const row of combinedLessonRows) {
    if (
      row.contentType !== "VOCAB_UNIT" &&
      row.contentType !== "SHADOWING" &&
      row.contentType !== "LISTENING" &&
      row.contentType !== "READING" &&
      row.contentType !== "READING_CHAPTER"
    ) {
      continue;
    }

    const resolved = resolveCompletableContent(row.contentType, row.contentId);
    if (!resolved) continue;

    if (
      (resolved.contentType === "VOCAB_UNIT" ||
        resolved.contentType === "LISTENING" ||
        resolved.contentType === "READING" ||
        resolved.contentType === "READING_CHAPTER") &&
      (typeof row.score !== "number" || row.score < 80)
    ) {
      continue;
    }

    const key = `${resolved.contentType}:${resolved.contentId}`;
    const nextScore = typeof row.score === "number" ? row.score : null;
    const completedAtIso = toIsoString(row.completedAt);
    const existing = deduped.get(key);

    if (!existing) {
      deduped.set(key, {
        contentType: resolved.contentType,
        contentId: resolved.contentId,
        level: resolved.level,
        score: nextScore,
        completedAt: completedAtIso,
      });
    } else {
      const mergedScore =
        nextScore !== null || existing.score !== null
          ? Math.max(existing.score ?? 0, nextScore ?? 0)
          : null;
      const mergedDate =
        completedAtIso > existing.completedAt ? completedAtIso : existing.completedAt;
      deduped.set(key, {
        ...existing,
        score: mergedScore,
        completedAt: mergedDate,
      });
    }
  }

  // Auto-complete multi-chapter B1/B2 books once every chapter quiz is passed (>= 80%)
  for (const bookId of MULTI_CHAPTER_QUIZ_BOOK_IDS) {
    const totalChapters = getReadingChapterCount(bookId);
    if (totalChapters <= 0) continue;

    const chapterRecords: CompletedItemRecord[] = [];
    for (let ch = 0; ch < totalChapters; ch += 1) {
      const rec = deduped.get(`READING_CHAPTER:${buildReadingChapterContentId(bookId, ch)}`);
      if (!rec) break;
      chapterRecords.push(rec);
    }

    if (chapterRecords.length === totalChapters) {
      const resolvedBook = resolveCompletableContent("READING", bookId);
      if (resolvedBook) {
        const avgScore = Math.round(
          chapterRecords.reduce((sum, r) => sum + (r.score ?? 80), 0) / totalChapters
        );
        const latestAt = chapterRecords.reduce(
          (latest, r) => (r.completedAt > latest ? r.completedAt : latest),
          chapterRecords[0].completedAt
        );
        const bookKey = `READING:${resolvedBook.contentId}`;
        const existingBook = deduped.get(bookKey);
        deduped.set(bookKey, {
          contentType: "READING",
          contentId: resolvedBook.contentId,
          level: resolvedBook.level,
          score: existingBook ? Math.max(existingBook.score ?? 0, avgScore) : avgScore,
          completedAt:
            existingBook && existingBook.completedAt > latestAt
              ? existingBook.completedAt
              : latestAt,
        });
      }
    }
  }

  for (const row of readingRows) {
    if (isHiddenReadingItemId(row.itemId)) continue;
    const maxPct = Math.max(
      row.progressPercentage ?? 0,
      row.maxProgressPercentage ?? 0
    );
    if (maxPct < 100) continue;

    const resolved = resolveCompletableContent("READING", row.itemId);
    if (!resolved) continue;

    const key = `READING:${resolved.contentId}`;
    if (!deduped.has(key)) {
      deduped.set(key, {
        contentType: "READING",
        contentId: resolved.contentId,
        level: resolved.level,
        score: 100,
        completedAt: toIsoString(row.updatedAt),
      });
    }
  }

  const completions = Array.from(deduped.values()).sort((a, b) =>
    b.completedAt.localeCompare(a.completedAt)
  );

  const byLevel = {} as Record<CurriculumLevel, LevelCompletionSummary>;
  for (const lvl of CEFR_ORDER) {
    byLevel[lvl] = computeLevelCompletion(lvl, completions);
  }

  return { completions, byLevel };
}