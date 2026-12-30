import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";
import {
  READING_CHAPTER_COUNTS,
  buildReadingChapterContentId,
  getQuizQuestionsForChapter,
  getReadingQuizMode,
  parseReadingChapterContentId,
  validateReadingQuizFile,
  type ReadingQuizFile,
} from "@/lib/reading-quizzes";

const QUIZZES_DIR = path.resolve(process.cwd(), "src/data/reading-quizzes");

describe("reading-quizzes", () => {
  it("covers all 34 visible reading items with valid chapter counts and parsing helpers", () => {
    const visibleItems = READING_LIBRARY_METADATA.filter(
      (item) => !isHiddenReadingItemId(item.id)
    );
    expect(visibleItems).toHaveLength(34);

    for (const item of visibleItems) {
      expect(READING_CHAPTER_COUNTS[item.id]).toBeGreaterThan(0);
    }

    expect(getReadingQuizMode("ali_baba")).toBe("book");
    expect(getReadingQuizMode("fsrs_spaced_repetition")).toBe("book");
    expect(getReadingQuizMode("alice_wonderland")).toBe("chapter");

    expect(parseReadingChapterContentId(buildReadingChapterContentId("alice_wonderland", 0))).toEqual({
      bookId: "alice_wonderland",
      chapterIndex: 0,
      level: "B1",
    });
    expect(parseReadingChapterContentId("alice_wonderland:ch:99")).toBeNull();
    expect(parseReadingChapterContentId("ali_baba:ch:0")).toBeNull();
  });

  it("validates every static reading quiz JSON file in src/data/reading-quizzes/", () => {
    const visibleItems = READING_LIBRARY_METADATA.filter(
      (item) => !isHiddenReadingItemId(item.id)
    );

    for (const item of visibleItems) {
      const filePath = path.join(QUIZZES_DIR, `${item.id}.json`);
      expect(fs.existsSync(filePath), `Missing quiz file for ${item.id}`).toBe(true);

      const parsed = JSON.parse(fs.readFileSync(filePath, "utf8")) as ReadingQuizFile;
      const result = validateReadingQuizFile(parsed, item.id);
      expect(result.valid, `${item.id}: ${result.errors.join("; ")}`).toBe(true);

      if (parsed.mode === "book") {
        expect(getQuizQuestionsForChapter(parsed, 0, READING_CHAPTER_COUNTS[item.id])).toEqual(
          READING_CHAPTER_COUNTS[item.id] === 1 ? parsed.questions : []
        );
        expect(
          getQuizQuestionsForChapter(
            parsed,
            READING_CHAPTER_COUNTS[item.id] - 1,
            READING_CHAPTER_COUNTS[item.id]
          )
        ).toHaveLength(10);
      } else {
        expect(getQuizQuestionsForChapter(parsed, 0, READING_CHAPTER_COUNTS[item.id])).toHaveLength(
          5
        );
      }
    }
  });

  it("keeps reading gallery pages free of reading-quizzes imports", () => {
    const galleryPage = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/(app)/reading/page.tsx"),
      "utf8"
    );
    const galleryClient = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/(app)/reading/reading-client.tsx"),
      "utf8"
    );

    expect(galleryPage).not.toContain("reading-quizzes");
    expect(galleryClient).not.toContain("reading-quizzes");
  });
});
