import { describe, expect, it } from "vitest";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";
import {
  CEFR_ORDER,
  LEVEL_TO_ESSENTIAL_BOOKS,
  buildVocabUnitId,
  computeLevelCompletion,
  getBookCefrLevel,
  parseVocabUnitId,
  resolveCompletableContent,
  type CompletedItemRecord,
} from "@/data/curriculum-levels";
import {
  getEssentialMainWords,
  getEssentialUnitWords,
} from "@/lib/vocabulary-server";
import {
  buildActiveLevelCookieHeader,
  resolveActiveCurriculumLevel,
} from "@/lib/active-level";

describe("Essential words server dataset (type === 'main' invariant)", () => {
  it("returns exactly 3600 main words and zero non-main entries", () => {
    const mainWords = getEssentialMainWords();
    expect(mainWords).toHaveLength(3600);
    expect(mainWords.every((item) => item.type === "main")).toBe(true);
    expect(mainWords.filter((item) => item.type !== "main")).toHaveLength(0);
  });

  it("distributes 600 words per book across 30 units of 20 words each (180 units)", () => {
    const mainWords = getEssentialMainWords();
    const books = [1, 2, 3, 4, 5, 6] as const;

    for (const book of books) {
      const bookWords = mainWords.filter((item) => item.book === book);
      expect(bookWords).toHaveLength(600);

      for (let unit = 1; unit <= 30; unit += 1) {
        const unitWords = getEssentialUnitWords(book, unit);
        expect(unitWords).toHaveLength(20);
        expect(
          unitWords.every(
            (item) => item.type === "main" && item.book === book && item.unit === unit
          )
        ).toBe(true);
      }
    }
  });
});

describe("curriculum-levels registry & helpers", () => {
  it("exposes A1-B2 CEFR_ORDER and LEVEL_TO_ESSENTIAL_BOOKS mapping", () => {
    expect(CEFR_ORDER).toEqual(["A1", "A2", "B1", "B2"]);
    expect(LEVEL_TO_ESSENTIAL_BOOKS).toEqual({
      A1: [1],
      A2: [2],
      B1: [3, 4],
      B2: [5, 6],
    });
  });

  it("builds and parses canonical vocab unit IDs", () => {
    expect(buildVocabUnitId(1, 1)).toBe("vocab:b1:u1");
    expect(buildVocabUnitId(6, 30)).toBe("vocab:b6:u30");
    expect(parseVocabUnitId("vocab:b6:u30")).toEqual({
      bookNum: 6,
      unitNum: 30,
      level: "B2",
    });
  });

  it.each(["vocab:b7:u1", "vocab:b1:u31", "vocab:b1:u0", "invalid", ""])(
    "parseVocabUnitId rejects %s with null",
    (raw) => {
      expect(parseVocabUnitId(raw)).toBeNull();
    }
  );

  it.each([
    [1, "A1"],
    [2, "A2"],
    [3, "B1"],
    [4, "B1"],
    [5, "B2"],
    [6, "B2"],
  ] as const)("getBookCefrLevel(%i) === %s", (bookNum, expectedLevel) => {
    expect(getBookCefrLevel(bookNum)).toBe(expectedLevel);
  });

  it("resolveCompletableContent validates known VOCAB_UNIT, SHADOWING, READING and rejects unknown IDs", () => {
    const vocabResolved = resolveCompletableContent("VOCAB_UNIT", "vocab:b1:u1");
    expect(vocabResolved).not.toBeNull();
    expect(vocabResolved?.level).toBe("A1");

    const a1Clip = SHADOWING_CLIPS.find((clip) => clip.difficulty === "A1")!;
    const shadowingResolved = resolveCompletableContent("SHADOWING", a1Clip.id);
    expect(shadowingResolved).not.toBeNull();
    expect(shadowingResolved?.level).toBe("A1");

    const a1Book = READING_LIBRARY_METADATA.find(
      (item) => item.difficulty === "A1" && !isHiddenReadingItemId(item.id)
    )!;
    const readingResolved = resolveCompletableContent("READING", a1Book.id);
    expect(readingResolved).not.toBeNull();
    expect(readingResolved?.level).toBe("A1");

    expect(resolveCompletableContent("VOCAB_UNIT", "vocab:b7:u1")).toBeNull();
    expect(resolveCompletableContent("SHADOWING", "unknown-clip-id")).toBeNull();
    expect(resolveCompletableContent("READING", "unknown-book-id")).toBeNull();
  });

  it("computeLevelCompletion deduplicates by contentType:contentId and handles empty courses without NaN", () => {
    const a2Clip = SHADOWING_CLIPS.find((clip) => clip.difficulty === "A2")!;
    const expectedShadowingTotal = SHADOWING_CLIPS.filter(
      (clip) => clip.difficulty === "A2"
    ).length;
    const expectedReadingTotal = READING_LIBRARY_METADATA.filter(
      (item) => item.difficulty === "A2" && !isHiddenReadingItemId(item.id)
    ).length;

    const completions: CompletedItemRecord[] = [
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b2:u1",
        level: "A2",
        score: 100,
        completedAt: "2026-11-20T10:00:00.000Z",
      },
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b2:u1",
        level: "A2",
        score: 80,
        completedAt: "2026-11-21T10:00:00.000Z",
      },
      {
        contentType: "SHADOWING",
        contentId: a2Clip.id,
        level: "A2",
        score: null,
        completedAt: "2026-11-22T10:00:00.000Z",
      },
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b1:u1",
        level: "A1",
        score: 100,
        completedAt: "2026-11-22T10:00:00.000Z",
      },
    ];

    const summary = computeLevelCompletion("A2", completions);
    expect(summary.level).toBe("A2");
    expect(summary.courses.vocab).toEqual({
      course: "vocab",
      status: "AVAILABLE",
      completedCount: 1,
      totalCount: 30,
      percent: Math.round((1 / 30) * 100),
    });
    expect(summary.courses.shadowing).toEqual({
      course: "shadowing",
      status: "AVAILABLE",
      completedCount: 1,
      totalCount: expectedShadowingTotal,
      percent: Math.round((1 / expectedShadowingTotal) * 100),
    });
    expect(summary.courses.reading).toEqual({
      course: "reading",
      status: "AVAILABLE",
      completedCount: 0,
      totalCount: expectedReadingTotal,
      percent: 0,
    });
    expect(summary.courses.listening).toEqual({
      course: "listening",
      status: "AVAILABLE",
      completedCount: 0,
      totalCount: 24,
      percent: 0,
    });

    const expectedAvailableTotal =
      30 + expectedShadowingTotal + expectedReadingTotal + 24;
    expect(summary.availableCompletedCount).toBe(2);
    expect(summary.availableTotalCount).toBe(expectedAvailableTotal);
    expect(summary.overallPercent).toBe(
      Math.round((2 / expectedAvailableTotal) * 100)
    );
    expect(Number.isNaN(summary.overallPercent)).toBe(false);

    const emptySummary = computeLevelCompletion("A2", []);
    expect(emptySummary.availableCompletedCount).toBe(0);
    expect(emptySummary.overallPercent).toBe(0);
    for (const lvl of CEFR_ORDER) {
      const lvlSummary = computeLevelCompletion(lvl, []);
      expect(lvlSummary.courses.listening.status).toBe("AVAILABLE");
      expect(lvlSummary.courses.listening.totalCount).toBe(24);
    }

    // Exercise zero-total division safely if any course had 0 total items
    const b1Summary = computeLevelCompletion("B1", completions);
    expect(b1Summary.overallPercent).toBeGreaterThanOrEqual(0);
    expect(Number.isNaN(b1Summary.overallPercent)).toBe(false);
  });
});

describe("active-level resolution and cookie builder", () => {
  it.each([
    ["C1", "B2"],
    ["a2", "A2"],
    ["B1", "B1"],
    ["X9", null],
    [null, null],
  ] as const)("resolveActiveCurriculumLevel(%s) === %s", (input, expected) => {
    expect(resolveActiveCurriculumLevel(input)).toBe(expected);
  });

  it("buildActiveLevelCookieHeader formats first-party cookie attributes", () => {
    const header = buildActiveLevelCookieHeader("A2");
    expect(header).toContain("chunkmaster_active_level=A2");
    expect(header).toContain("Path=/");
    expect(header).toContain("Max-Age=31536000");
    expect(header).toContain("SameSite=Lax");
  });
});
