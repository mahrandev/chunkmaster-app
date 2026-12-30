import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import essentialWordsRaw from "@/data/4000-essential-words.json";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";
import {
  ESSENTIAL_BOOKS_COUNT,
  ESSENTIAL_MAIN_WORDS_COUNT,
  ESSENTIAL_UNITS_COUNT,
  READING_WORKS_COUNT,
  SPECIALIZED_TRACKS_COUNT,
  SPECIALIZED_WORDS_COUNT,
  TOTAL_CURATED_WORDS_COUNT,
} from "@/lib/curriculum-stats";

describe("curriculum-stats Single Source of Truth", () => {
  it("matches exact counts across JSON corpora and library registries", () => {
    const mainEssentialCount = (essentialWordsRaw as Array<{ type: string }>).filter(
      (entry) => entry.type === "main"
    ).length;

    const jsonFileByLevelCode: Record<string, string> = {
      Tourism_Book: "tourism-words.json",
      Business_Book: "business-words.json",
      Tech_Book: "tech-words.json",
      Medicine_Book: "medicine-words.json",
      Academic_Book: "academic-words.json",
      Customer_Book: "customer-words.json",
      Legal_Book: "legal-words.json",
      Conversational_Book: "conversational-words.json",
    };

    const specializedCount = SPECIALIZED_BOOKS.reduce((sum, book) => {
      const file = jsonFileByLevelCode[book.levelCode];
      const entries = JSON.parse(
        fs.readFileSync(path.resolve(process.cwd(), "src/data", file), "utf8")
      ) as unknown[];
      return sum + entries.length;
    }, 0);

    const visibleReadingCount = READING_LIBRARY_METADATA.filter(
      (item) => !isHiddenReadingItemId(item.id)
    ).length;

    expect(ESSENTIAL_MAIN_WORDS_COUNT).toBe(mainEssentialCount);
    expect(SPECIALIZED_WORDS_COUNT).toBe(specializedCount);
    expect(TOTAL_CURATED_WORDS_COUNT).toBe(mainEssentialCount + specializedCount);
    expect(ESSENTIAL_BOOKS_COUNT).toBe(6);
    expect(ESSENTIAL_UNITS_COUNT).toBe(180);
    expect(SPECIALIZED_TRACKS_COUNT).toBe(SPECIALIZED_BOOKS.length);
    expect(READING_WORKS_COUNT).toBe(visibleReadingCount);
  });
});
