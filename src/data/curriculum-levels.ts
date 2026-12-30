import { LISTENING_TRACKS } from "@/data/listening-tracks";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";
import { parseReadingChapterContentId } from "@/lib/reading-quizzes";

export type CurriculumLevel = "A1" | "A2" | "B1" | "B2";
export type CefrLevel = CurriculumLevel;
export type CourseKey = "vocab" | "shadowing" | "reading" | "listening";
export type CompletableContentType =
  | "VOCAB_UNIT"
  | "SHADOWING"
  | "LISTENING"
  | "READING"
  | "READING_CHAPTER";

export type EssentialBookNumber = 1 | 2 | 3 | 4 | 5 | 6;

export interface CompletedItemRecord {
  contentType: CompletableContentType;
  contentId: string;
  level: CurriculumLevel;
  score: number | null;
  completedAt: string;
}

export interface CourseCompletionSummary {
  course: CourseKey;
  status: "AVAILABLE" | "COMING_SOON";
  completedCount: number;
  totalCount: number;
  percent: number | null;
}

export interface LevelCompletionSummary {
  level: CurriculumLevel;
  courses: Record<CourseKey, CourseCompletionSummary>;
  availableCompletedCount: number;
  availableTotalCount: number;
  overallPercent: number;
}

export const CEFR_ORDER = ["A1", "A2", "B1", "B2"] as const;

export const LEVEL_TO_ESSENTIAL_BOOKS: Record<
  CurriculumLevel,
  readonly EssentialBookNumber[]
> = {
  A1: [1],
  A2: [2],
  B1: [3, 4],
  B2: [5, 6],
} as const;

export const VOCAB_UNIT_ID_REGEX = /^vocab:b([1-6]):u([1-9]|[12][0-9]|30)$/;

const CONTENT_TYPE_TO_COURSE: Partial<Record<CompletableContentType, CourseKey>> = {
  VOCAB_UNIT: "vocab",
  SHADOWING: "shadowing",
  READING: "reading",
  LISTENING: "listening",
};

export function buildVocabUnitId(
  bookNum: EssentialBookNumber,
  unitNum: number
): string {
  return `vocab:b${bookNum}:u${unitNum}`;
}

export function getBookCefrLevel(bookNum: EssentialBookNumber): CurriculumLevel {
  switch (bookNum) {
    case 1:
      return "A1";
    case 2:
      return "A2";
    case 3:
    case 4:
      return "B1";
    case 5:
    case 6:
      return "B2";
  }
}

export function parseVocabUnitId(contentId: string): {
  bookNum: EssentialBookNumber;
  unitNum: number;
  level: CurriculumLevel;
} | null {
  if (typeof contentId !== "string") return null;
  const match = VOCAB_UNIT_ID_REGEX.exec(contentId.trim());
  if (!match) return null;

  const bookNum = Number(match[1]) as EssentialBookNumber;
  const unitNum = Number(match[2]);
  return {
    bookNum,
    unitNum,
    level: getBookCefrLevel(bookNum),
  };
}

export function getLevelCourseTotals(
  level: CurriculumLevel
): Record<CourseKey, number> {
  return {
    vocab: LEVEL_TO_ESSENTIAL_BOOKS[level].length * 30,
    shadowing: SHADOWING_CLIPS.filter((clip) => clip.difficulty === level).length,
    reading: READING_LIBRARY_METADATA.filter(
      (item) => item.difficulty === level && !isHiddenReadingItemId(item.id)
    ).length,
    listening: LISTENING_TRACKS.filter((track) => track.level === level).length,
  };
}

export function resolveCompletableContent(
  contentType: CompletableContentType,
  contentId: string
): {
  contentType: CompletableContentType;
  contentId: string;
  level: CurriculumLevel;
} | null {
  if (!contentId || typeof contentId !== "string") return null;

  if (contentType === "VOCAB_UNIT") {
    const parsed = parseVocabUnitId(contentId);
    if (!parsed) return null;
    return {
      contentType,
      contentId: buildVocabUnitId(parsed.bookNum, parsed.unitNum),
      level: parsed.level,
    };
  }

  if (contentType === "SHADOWING") {
    const clip = SHADOWING_CLIPS.find((item) => item.id === contentId);
    if (!clip) return null;
    return {
      contentType,
      contentId: clip.id,
      level: clip.difficulty,
    };
  }

  if (contentType === "READING") {
    const readingItem = READING_LIBRARY_METADATA.find(
      (item) => item.id === contentId && !isHiddenReadingItemId(item.id)
    );
    if (!readingItem) return null;
    return {
      contentType,
      contentId: readingItem.id,
      level: readingItem.difficulty,
    };
  }

  if (contentType === "LISTENING") {
    const track = LISTENING_TRACKS.find((item) => item.id === contentId);
    if (!track) return null;
    return {
      contentType,
      contentId: track.id,
      level: track.level,
    };
  }

  if (contentType === "READING_CHAPTER") {
    const parsed = parseReadingChapterContentId(contentId);
    if (!parsed) return null;
    return {
      contentType,
      contentId: `${parsed.bookId}:ch:${parsed.chapterIndex}`,
      level: parsed.level,
    };
  }

  return null;
}

export function computeLevelCompletion(
  level: CurriculumLevel,
  completedItems: readonly CompletedItemRecord[]
): LevelCompletionSummary {
  const totals = getLevelCourseTotals(level);
  const seenKeys = new Set<string>();
  const completedCounts: Record<CourseKey, number> = {
    vocab: 0,
    shadowing: 0,
    reading: 0,
    listening: 0,
  };

  for (const item of completedItems) {
    if (item.level !== level) continue;
    const dedupeKey = `${item.contentType}:${item.contentId}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    const course = CONTENT_TYPE_TO_COURSE[item.contentType];
    if (course) {
      completedCounts[course] += 1;
    }
  }

  const buildCourseSummary = (course: CourseKey): CourseCompletionSummary => {
    const totalCount = totals[course];
    if (totalCount === 0) {
      return {
        course,
        status: "COMING_SOON",
        completedCount: 0,
        totalCount: 0,
        percent: null,
      };
    }

    const completedCount = Math.min(completedCounts[course], totalCount);
    return {
      course,
      status: "AVAILABLE",
      completedCount,
      totalCount,
      percent: Math.round((completedCount / totalCount) * 100),
    };
  };

  const courses: Record<CourseKey, CourseCompletionSummary> = {
    vocab: buildCourseSummary("vocab"),
    shadowing: buildCourseSummary("shadowing"),
    reading: buildCourseSummary("reading"),
    listening: buildCourseSummary("listening"),
  };

  let availableCompletedCount = 0;
  let availableTotalCount = 0;
  for (const courseSummary of Object.values(courses)) {
    if (courseSummary.status === "AVAILABLE") {
      availableCompletedCount += courseSummary.completedCount;
      availableTotalCount += courseSummary.totalCount;
    }
  }

  const overallPercent =
    availableTotalCount > 0
      ? Math.round((availableCompletedCount / availableTotalCount) * 100)
      : 0;

  return {
    level,
    courses,
    availableCompletedCount,
    availableTotalCount,
    overallPercent,
  };
}
