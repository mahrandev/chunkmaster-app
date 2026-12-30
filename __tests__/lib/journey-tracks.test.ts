/**
 * __tests__/lib/journey-tracks.test.ts
 *
 * Unit tests for src/lib/journey-tracks.ts
 */

import { describe, it, expect } from "vitest";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import { CEFR_LEVELS } from "@/data/cefr-words";
import {
  ESSENTIAL_BOOKS,
  getJourneyCategoryNames,
  getJourneyPrimaryCategory,
  getJourneyTotalWords,
  getJourneyTrackMeta,
  isKnownJourneyLevel,
} from "@/lib/journey-tracks";

describe("journey-tracks metadata & category safety", () => {
  it("recognizes all 6 essential books, 8 specialized tracks, and 4 CEFR levels (A1–B2)", () => {
    expect(CEFR_LEVELS).toEqual(["A1", "A2", "B1", "B2"]);
    for (const book of ESSENTIAL_BOOKS) {
      expect(isKnownJourneyLevel(book.levelCode)).toBe(true);
    }
    for (const spec of SPECIALIZED_BOOKS) {
      expect(isKnownJourneyLevel(spec.levelCode)).toBe(true);
    }
    for (const cefr of CEFR_LEVELS) {
      expect(isKnownJourneyLevel(cefr)).toBe(true);
    }
  });

  it("rejects invalid, empty, removed C1, or manual category names", () => {
    expect(isKnownJourneyLevel("")).toBe(false);
    expect(isKnownJourneyLevel("4000_Book_0")).toBe(false);
    expect(isKnownJourneyLevel("4000_Book_7")).toBe(false);
    expect(isKnownJourneyLevel("Legal English")).toBe(false);
    expect(isKnownJourneyLevel("Daily Conversation")).toBe(false);
    expect(isKnownJourneyLevel("C1")).toBe(false);
    expect(isKnownJourneyLevel("C9")).toBe(false);
    expect(isKnownJourneyLevel("*")).toBe(false);
  });

  it("ensures every deletable category name strictly starts with 'Journey: '", () => {
    const allLevels = [
      ...ESSENTIAL_BOOKS.map((b) => b.levelCode),
      ...SPECIALIZED_BOOKS.map((s) => s.levelCode),
      ...CEFR_LEVELS,
    ];

    for (const level of allLevels) {
      const categories = getJourneyCategoryNames(level);
      expect(categories.length).toBeGreaterThan(0);
      for (const cat of categories) {
        expect(cat.startsWith("Journey: ")).toBe(true);
        expect(cat).not.toBe("Legal English");
        expect(cat).not.toBe("Daily Conversation");
      }
    }

    expect(getJourneyCategoryNames("Invalid_Book")).toEqual([]);
    expect(getJourneyCategoryNames("C1")).toEqual([]);
  });

  it("returns expected primary categories and word counts", () => {
    expect(getJourneyPrimaryCategory("4000_Book_2")).toBe(
      "Journey: 3600 Essential Words - Book 2"
    );
    expect(getJourneyPrimaryCategory("Legal_Book")).toBe("Journey: Legal English");
    expect(getJourneyPrimaryCategory("A1")).toBe("Journey: A1");
    expect(getJourneyPrimaryCategory("C1")).toBeNull();
    expect(getJourneyPrimaryCategory("Unknown")).toBeNull();

    expect(getJourneyTotalWords("4000_Book_2")).toBe(600);
    expect(getJourneyTotalWords("Legal_Book")).toBe(200);
    expect(getJourneyTotalWords("A1")).toBe(898);
    expect(getJourneyTotalWords("B2")).toBe(2720);
    expect(getJourneyTotalWords("C1")).toBe(0);
    expect(getJourneyTotalWords("Unknown")).toBe(0);
  });

  it("provides localized bilingual track metadata", () => {
    const arEssential = getJourneyTrackMeta("4000_Book_2", true);
    const enEssential = getJourneyTrackMeta("4000_Book_2", false);
    expect(arEssential?.title).toBe("الكتاب ٢");
    expect(enEssential?.title).toBe("Book 2");

    const arSpec = getJourneyTrackMeta("Legal_Book", true);
    const enSpec = getJourneyTrackMeta("Legal_Book", false);
    expect(arSpec?.title).toBe("اللغة الإنجليزية القانونية");
    expect(enSpec?.title).toBe("Legal English");

    expect(getJourneyTrackMeta("Nope", false)).toBeNull();
  });
});
