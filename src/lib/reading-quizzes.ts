import type { CourseExamQuestion } from "@/components/tests/focused-course-exam";
import type { CurriculumLevel } from "@/data/curriculum-levels";

export type ReadingQuizMode = "book" | "chapter";

export interface ReadingQuizQuestion extends CourseExamQuestion {
  id: string;
  questionEn: string;
  questionAr: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanationEn: string;
  explanationAr: string;
}

export interface ReadingQuizFile {
  bookId: string;
  mode: ReadingQuizMode;
  questions?: ReadingQuizQuestion[];
  chapters?: Record<string, ReadingQuizQuestion[]>;
}

interface ReadingQuizMeta {
  chapters: number;
  level: CurriculumLevel;
  mode: ReadingQuizMode;
}

const READING_QUIZ_META: Record<string, ReadingQuizMeta> = {
  // A1 (9 works — end-of-book 10 MCQs)
  ali_baba: { chapters: 4, level: "A1", mode: "book" },
  cinderella: { chapters: 4, level: "A1", mode: "book" },
  robinson_crusoe_a1: { chapters: 6, level: "A1", mode: "book" },
  aesop_fables_a1: { chapters: 6, level: "A1", mode: "book" },
  morning_coffee_cairo_a1: { chapters: 6, level: "A1", mode: "book" },
  oliver_london_a1: { chapters: 6, level: "A1", mode: "book" },
  juha_funny_tales_a1: { chapters: 6, level: "A1", mode: "book" },
  new_city_new_start_a1: { chapters: 14, level: "A1", mode: "book" },
  secret_garden_a1: { chapters: 14, level: "A1", mode: "book" },

  // A2 (11 works — end-of-book 10 MCQs)
  sherlock_holmes: { chapters: 4, level: "A2", mode: "book" },
  aladdin: { chapters: 4, level: "A2", mode: "book" },
  sinbad: { chapters: 4, level: "A2", mode: "book" },
  around_the_world_80_days_a2: { chapters: 8, level: "A2", mode: "book" },
  treasure_island_a2: { chapters: 8, level: "A2", mode: "book" },
  oliver_twist_a2: { chapters: 8, level: "A2", mode: "book" },
  christmas_carol_a2: { chapters: 8, level: "A2", mode: "book" },
  mystery_silver_clock_a2: { chapters: 8, level: "A2", mode: "book" },
  tom_sawyer_a2: { chapters: 16, level: "A2", mode: "book" },
  wizard_of_oz_a2: { chapters: 16, level: "A2", mode: "book" },
  anne_green_gables_a2: { chapters: 16, level: "A2", mode: "book" },

  // Single-chapter Articles (3 works — end-of-article 10 MCQs)
  fsrs_spaced_repetition: { chapters: 1, level: "B2", mode: "book" },
  lexical_approach_chunks: { chapters: 1, level: "B1", mode: "book" },
  habit_loops_spaced_repetition: { chapters: 1, level: "B1", mode: "book" },

  // Multi-chapter B1/B2 Novels (11 works — 5 MCQs per chapter)
  alice_wonderland: { chapters: 12, level: "B1", mode: "chapter" },
  call_of_the_wild: { chapters: 7, level: "B1", mode: "chapter" },
  white_fang: { chapters: 25, level: "B1", mode: "chapter" },
  jekyll_and_hyde: { chapters: 10, level: "B1", mode: "chapter" },
  time_machine: { chapters: 17, level: "B1", mode: "chapter" },
  great_gatsby: { chapters: 9, level: "B2", mode: "chapter" },
  heart_of_darkness: { chapters: 3, level: "B2", mode: "chapter" },
  frankenstein: { chapters: 28, level: "B2", mode: "chapter" },
  dorian_gray: { chapters: 20, level: "B2", mode: "chapter" },
  great_expectations: { chapters: 59, level: "B2", mode: "chapter" },
  pride_and_prejudice: { chapters: 61, level: "B2", mode: "chapter" },
};

export const READING_CHAPTER_COUNTS: Record<string, number> = Object.fromEntries(
  Object.entries(READING_QUIZ_META).map(([bookId, meta]) => [bookId, meta.chapters])
);

export const MULTI_CHAPTER_QUIZ_BOOK_IDS: readonly string[] = Object.entries(
  READING_QUIZ_META
)
  .filter(([, meta]) => meta.mode === "chapter")
  .map(([bookId]) => bookId);

export function getReadingQuizMode(bookId: string): ReadingQuizMode {
  return READING_QUIZ_META[bookId]?.mode ?? "book";
}

export function getReadingChapterCount(bookId: string): number {
  return READING_QUIZ_META[bookId]?.chapters ?? 0;
}

export function buildReadingChapterContentId(
  bookId: string,
  chapterIndex: number
): string {
  return `${bookId}:ch:${chapterIndex}`;
}

export function parseReadingChapterContentId(contentId: string): {
  bookId: string;
  chapterIndex: number;
  level: CurriculumLevel;
} | null {
  if (typeof contentId !== "string") return null;
  const match = /^([a-z0-9_]+):ch:([0-9]+)$/.exec(contentId.trim());
  if (!match) return null;

  const bookId = match[1];
  const chapterIndex = Number.parseInt(match[2], 10);
  const meta = READING_QUIZ_META[bookId];
  if (!meta || meta.mode !== "chapter") return null;
  if (!Number.isInteger(chapterIndex) || chapterIndex < 0 || chapterIndex >= meta.chapters) {
    return null;
  }

  return {
    bookId,
    chapterIndex,
    level: meta.level,
  };
}

function validateQuestion(q: unknown, prefix: string, errors: string[]): void {
  if (!q || typeof q !== "object") {
    errors.push(`${prefix}: not an object`);
    return;
  }
  const item = q as Record<string, unknown>;
  if (typeof item.id !== "string" || !item.id.trim()) {
    errors.push(`${prefix}: missing id`);
  }
  if (typeof item.questionEn !== "string" || !item.questionEn.trim()) {
    errors.push(`${prefix}: missing questionEn`);
  }
  if (typeof item.questionAr !== "string" || !item.questionAr.trim()) {
    errors.push(`${prefix}: missing questionAr`);
  }
  if (!Array.isArray(item.options) || item.options.length !== 4) {
    errors.push(`${prefix}: options must have exactly 4 strings`);
  } else {
    const cleaned = item.options.map((o) => (typeof o === "string" ? o.trim() : ""));
    if (cleaned.some((o) => o.length === 0)) {
      errors.push(`${prefix}: options must be non-empty strings`);
    }
    if (new Set(cleaned.map((o) => o.toLowerCase())).size !== 4) {
      errors.push(`${prefix}: options must be distinct`);
    }
  }
  if (
    typeof item.correctIndex !== "number" ||
    !Number.isInteger(item.correctIndex) ||
    item.correctIndex < 0 ||
    item.correctIndex > 3
  ) {
    errors.push(`${prefix}: correctIndex must be 0..3`);
  }
  if (typeof item.explanationEn !== "string" || !item.explanationEn.trim()) {
    errors.push(`${prefix}: missing explanationEn`);
  }
  if (typeof item.explanationAr !== "string" || !item.explanationAr.trim()) {
    errors.push(`${prefix}: missing explanationAr`);
  }
}

export function validateReadingQuizFile(
  data: unknown,
  expectedBookId: string
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const meta = READING_QUIZ_META[expectedBookId];
  if (!meta) {
    return { valid: false, errors: [`Unknown bookId: ${expectedBookId}`] };
  }
  if (!data || typeof data !== "object") {
    return { valid: false, errors: ["Quiz payload is not an object"] };
  }

  const obj = data as Record<string, unknown>;
  if (obj.bookId !== expectedBookId) {
    errors.push(`bookId mismatch: expected "${expectedBookId}", got "${String(obj.bookId)}"`);
  }
  if (obj.mode !== meta.mode) {
    errors.push(`mode mismatch: expected "${meta.mode}", got "${String(obj.mode)}"`);
  }

  if (meta.mode === "book") {
    if (!Array.isArray(obj.questions) || obj.questions.length !== 10) {
      errors.push(
        `book quiz must have exactly 10 questions (got ${Array.isArray(obj.questions) ? obj.questions.length : "none"})`
      );
    } else {
      obj.questions.forEach((q, idx) => validateQuestion(q, `questions[${idx}]`, errors));
    }
  } else {
    const chapters =
      obj.chapters && typeof obj.chapters === "object"
        ? (obj.chapters as Record<string, unknown>)
        : null;
    if (!chapters) {
      errors.push("chapter quiz missing chapters map");
    } else {
      for (let ch = 0; ch < meta.chapters; ch += 1) {
        const key = String(ch);
        const list = chapters[key];
        if (!Array.isArray(list) || list.length !== 5) {
          errors.push(
            `chapter ${key} must have exactly 5 questions (got ${Array.isArray(list) ? list.length : "none"})`
          );
        } else {
          list.forEach((q, idx) => validateQuestion(q, `chapters.${key}[${idx}]`, errors));
        }
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function getQuizQuestionsForChapter(
  quizFile: ReadingQuizFile | null,
  activeChapterIndex: number,
  totalChapters: number
): ReadingQuizQuestion[] {
  if (!quizFile) return [];
  if (quizFile.mode === "chapter") {
    return quizFile.chapters?.[String(activeChapterIndex)] ?? [];
  }
  if (totalChapters <= 1 || activeChapterIndex === totalChapters - 1) {
    return quizFile.questions ?? [];
  }
  return [];
}

export async function loadReadingQuizFile(
  bookId: string
): Promise<ReadingQuizFile | null> {
  try {
    let mod: { default: unknown };
    switch (bookId) {
      case "ali_baba":
        mod = await import("@/data/reading-quizzes/ali_baba.json");
        break;
      case "cinderella":
        mod = await import("@/data/reading-quizzes/cinderella.json");
        break;
      case "robinson_crusoe_a1":
        mod = await import("@/data/reading-quizzes/robinson_crusoe_a1.json");
        break;
      case "aesop_fables_a1":
        mod = await import("@/data/reading-quizzes/aesop_fables_a1.json");
        break;
      case "morning_coffee_cairo_a1":
        mod = await import("@/data/reading-quizzes/morning_coffee_cairo_a1.json");
        break;
      case "oliver_london_a1":
        mod = await import("@/data/reading-quizzes/oliver_london_a1.json");
        break;
      case "juha_funny_tales_a1":
        mod = await import("@/data/reading-quizzes/juha_funny_tales_a1.json");
        break;
      case "sherlock_holmes":
        mod = await import("@/data/reading-quizzes/sherlock_holmes.json");
        break;
      case "aladdin":
        mod = await import("@/data/reading-quizzes/aladdin.json");
        break;
      case "sinbad":
        mod = await import("@/data/reading-quizzes/sinbad.json");
        break;
      case "around_the_world_80_days_a2":
        mod = await import("@/data/reading-quizzes/around_the_world_80_days_a2.json");
        break;
      case "treasure_island_a2":
        mod = await import("@/data/reading-quizzes/treasure_island_a2.json");
        break;
      case "oliver_twist_a2":
        mod = await import("@/data/reading-quizzes/oliver_twist_a2.json");
        break;
      case "christmas_carol_a2":
        mod = await import("@/data/reading-quizzes/christmas_carol_a2.json");
        break;
      case "mystery_silver_clock_a2":
        mod = await import("@/data/reading-quizzes/mystery_silver_clock_a2.json");
        break;
      case "fsrs_spaced_repetition":
        mod = await import("@/data/reading-quizzes/fsrs_spaced_repetition.json");
        break;
      case "lexical_approach_chunks":
        mod = await import("@/data/reading-quizzes/lexical_approach_chunks.json");
        break;
      case "habit_loops_spaced_repetition":
        mod = await import("@/data/reading-quizzes/habit_loops_spaced_repetition.json");
        break;
      case "alice_wonderland":
        mod = await import("@/data/reading-quizzes/alice_wonderland.json");
        break;
      case "call_of_the_wild":
        mod = await import("@/data/reading-quizzes/call_of_the_wild.json");
        break;
      case "white_fang":
        mod = await import("@/data/reading-quizzes/white_fang.json");
        break;
      case "jekyll_and_hyde":
        mod = await import("@/data/reading-quizzes/jekyll_and_hyde.json");
        break;
      case "time_machine":
        mod = await import("@/data/reading-quizzes/time_machine.json");
        break;
      case "great_gatsby":
        mod = await import("@/data/reading-quizzes/great_gatsby.json");
        break;
      case "heart_of_darkness":
        mod = await import("@/data/reading-quizzes/heart_of_darkness.json");
        break;
      case "frankenstein":
        mod = await import("@/data/reading-quizzes/frankenstein.json");
        break;
      case "dorian_gray":
        mod = await import("@/data/reading-quizzes/dorian_gray.json");
        break;
      case "great_expectations":
        mod = await import("@/data/reading-quizzes/great_expectations.json");
        break;
      case "pride_and_prejudice":
        mod = await import("@/data/reading-quizzes/pride_and_prejudice.json");
        break;
      case "new_city_new_start_a1":
        mod = await import("@/data/reading-quizzes/new_city_new_start_a1.json");
        break;
      case "secret_garden_a1":
        mod = await import("@/data/reading-quizzes/secret_garden_a1.json");
        break;
      case "tom_sawyer_a2":
        mod = await import("@/data/reading-quizzes/tom_sawyer_a2.json");
        break;
      case "wizard_of_oz_a2":
        mod = await import("@/data/reading-quizzes/wizard_of_oz_a2.json");
        break;
      case "anne_green_gables_a2":
        mod = await import("@/data/reading-quizzes/anne_green_gables_a2.json");
        break;
      default:
        return null;
    }

    const parsed = mod.default as ReadingQuizFile;
    return parsed && parsed.bookId === bookId ? parsed : null;
  } catch {
    return null;
  }
}
