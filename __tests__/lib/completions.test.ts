import { describe, expect, it } from "vitest";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { LISTENING_TRACKS } from "@/data/listening-tracks";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import {
  HIDDEN_READING_ITEM_IDS,
  isHiddenReadingItemId,
} from "@/features/reading/library-visibility";
import {
  computeLevelCompletion,
  type CompletedItemRecord,
} from "@/data/curriculum-levels";
import { isShadowingCompletionEligible } from "@/lib/shadowing-utils";
import { mergeUserCompletions } from "@/lib/completions";
import {
  countEssentialBookCardsFromCategories,
  deriveLegacyVocabUnitCompletions,
} from "@/lib/completions-merge";
import { resolveCompletedItemDisplay } from "@/lib/completions-display";

const firstClip = SHADOWING_CLIPS[0];
const a1ReadingItem = READING_LIBRARY_METADATA.find(
  (x) => x.difficulty === "A1" && !isHiddenReadingItemId(x.id)
)!;
const otherReadingItem = READING_LIBRARY_METADATA.find(
  (x) => x.id !== a1ReadingItem.id && !isHiddenReadingItemId(x.id)
)!;
const hiddenReadingId = HIDDEN_READING_ITEM_IDS[0];

describe("mergeUserCompletions", () => {
  it("deduplicates valid lesson completions, excludes invalid/hidden/incomplete entries, and preserves reset-after-100% reading", () => {
    const lessonRows = [
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b1:u1",
        level: "A1",
        score: 80,
        completedAt: new Date("2026-11-20T10:00:00.000Z"),
      },
      {
        contentType: "SHADOWING",
        contentId: firstClip.id,
        level: firstClip.difficulty,
        score: null,
        completedAt: new Date("2026-11-21T10:00:00.000Z"),
      },
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b9:u99",
        level: "A1",
        score: 100,
        completedAt: new Date("2026-11-22T10:00:00.000Z"),
      },
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b1:u1",
        level: "A1",
        score: 80,
        completedAt: new Date("2026-11-23T10:00:00.000Z"),
      },
    ];

    const readingRows = [
      {
        itemId: a1ReadingItem.id,
        itemType: a1ReadingItem.type,
        progressPercentage: 0,
        maxProgressPercentage: 100,
        updatedAt: new Date("2026-11-24T10:00:00.000Z"),
      },
      {
        itemId: otherReadingItem.id,
        itemType: otherReadingItem.type,
        progressPercentage: 50,
        maxProgressPercentage: 70,
        updatedAt: new Date("2026-11-24T11:00:00.000Z"),
      },
      {
        itemId: hiddenReadingId,
        itemType: "BOOK" as const,
        progressPercentage: 100,
        maxProgressPercentage: 100,
        updatedAt: new Date("2026-11-24T12:00:00.000Z"),
      },
    ];

    const { completions, byLevel } = mergeUserCompletions(lessonRows, readingRows);

    expect(completions).toHaveLength(3);

    const vocabMatches = completions.filter(
      (item: CompletedItemRecord) =>
        item.contentType === "VOCAB_UNIT" && item.contentId === "vocab:b1:u1"
    );
    expect(vocabMatches).toHaveLength(1);
    expect(vocabMatches[0]).toMatchObject({
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u1",
      level: "A1",
      score: 80,
    });

    expect(
      completions.some((item: CompletedItemRecord) => item.contentId === "vocab:b9:u99")
    ).toBe(false);

    const shadowingMatch = completions.find(
      (item: CompletedItemRecord) =>
        item.contentType === "SHADOWING" && item.contentId === firstClip.id
    );
    expect(shadowingMatch).toMatchObject({
      contentType: "SHADOWING",
      contentId: firstClip.id,
      level: firstClip.difficulty,
      score: null,
    });

    const readingMatch = completions.find(
      (item: CompletedItemRecord) =>
        item.contentType === "READING" && item.contentId === a1ReadingItem.id
    );
    expect(readingMatch).toMatchObject({
      contentType: "READING",
      contentId: a1ReadingItem.id,
      level: "A1",
      score: 100,
    });

    expect(
      completions.some((item: CompletedItemRecord) => item.contentId === otherReadingItem.id)
    ).toBe(false);
    expect(
      completions.some((item: CompletedItemRecord) => item.contentId === hiddenReadingId)
    ).toBe(false);

    expect(byLevel.A1).toEqual(computeLevelCompletion("A1", completions));
  });
});

describe("resolveCompletedItemDisplay", () => {
  it("returns localized titles and working hrefs for VOCAB_UNIT, SHADOWING, and READING in EN and AR", () => {
    const vocabItem: CompletedItemRecord = {
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u1",
      level: "A1",
      score: 90,
      completedAt: "2026-11-20T10:00:00.000Z",
    };
    const vocabEn = resolveCompletedItemDisplay(vocabItem, false);
    const vocabAr = resolveCompletedItemDisplay(vocabItem, true);

    expect(vocabEn.href).toBe("/vocabulary/1/1");
    expect(vocabAr.href).toBe("/vocabulary/1/1");
    expect(vocabEn.title.trim().length).toBeGreaterThan(0);
    expect(vocabAr.title.trim().length).toBeGreaterThan(0);
    expect(vocabEn.title).not.toBe(vocabAr.title);

    const shadowingItem: CompletedItemRecord = {
      contentType: "SHADOWING",
      contentId: firstClip.id,
      level: firstClip.difficulty,
      score: null,
      completedAt: "2026-11-21T10:00:00.000Z",
    };
    const shadowingEn = resolveCompletedItemDisplay(shadowingItem, false);
    const shadowingAr = resolveCompletedItemDisplay(shadowingItem, true);

    expect(shadowingEn.href).toBe(`/practice/shadowing/${firstClip.id}`);
    expect(shadowingAr.href).toBe(`/practice/shadowing/${firstClip.id}`);
    expect(shadowingEn.title).toContain(firstClip.titleEn);
    expect(shadowingAr.title).toContain(firstClip.titleAr);

    const readingItem: CompletedItemRecord = {
      contentType: "READING",
      contentId: a1ReadingItem.id,
      level: "A1",
      score: 100,
      completedAt: "2026-11-24T10:00:00.000Z",
    };
    const readingEn = resolveCompletedItemDisplay(readingItem, false);
    const readingAr = resolveCompletedItemDisplay(readingItem, true);

    expect(readingEn.href).toBe(`/reading/${a1ReadingItem.id}`);
    expect(readingAr.href).toBe(`/reading/${a1ReadingItem.id}`);
    expect(readingEn.title).toContain(a1ReadingItem.title);
    expect(readingAr.title).toContain(a1ReadingItem.titleAr);

    const firstListening = LISTENING_TRACKS[0];
    const listeningItem: CompletedItemRecord = {
      contentType: "LISTENING",
      contentId: firstListening.id,
      level: firstListening.level,
      score: 100,
      completedAt: "2026-11-24T10:00:00.000Z",
    };
    const listeningEn = resolveCompletedItemDisplay(listeningItem, false);
    const listeningAr = resolveCompletedItemDisplay(listeningItem, true);

    expect(listeningEn.href).toBe(`/listening/${firstListening.id}`);
    expect(listeningAr.href).toBe(`/listening/${firstListening.id}`);
    expect(listeningEn.title).toBe(firstListening.grammarFocus.topicEn);
    expect(listeningAr.title).toBe(firstListening.grammarFocus.topicAr);
    expect(listeningEn.subtitle).toBe(firstListening.titleEn);
    expect(listeningAr.subtitle).toBe(firstListening.titleAr);
  });
});

describe("isShadowingCompletionEligible", () => {
  it("requires 80% cue coverage and genuine watch duration, rejecting scrub-to-end bypasses", () => {
    expect(isShadowingCompletionEligible(4, 5, false)).toBe(true);
    expect(isShadowingCompletionEligible(3, 5, false)).toBe(false);
    expect(isShadowingCompletionEligible(0, 5, true)).toBe(false);
    expect(isShadowingCompletionEligible(0, 5, true, 1, 30)).toBe(false);
    expect(isShadowingCompletionEligible(4, 5, true, 24, 30)).toBe(true);
    expect(isShadowingCompletionEligible(0, 0, false)).toBe(false);
  });
});

describe("deriveLegacyVocabUnitCompletions & mergeUserCompletions legacy credit", () => {
  it("credits 100% (30/30 units) when JourneyProgress 4000_Book_1 reaches 600 words", () => {
    const { completions, byLevel } = mergeUserCompletions([], [], {
      journeyProgress: [
        {
          level: "4000_Book_1",
          progress: 600,
          updatedAt: "2026-11-10T10:00:00.000Z",
        },
      ],
    });

    expect(byLevel.A1.courses.vocab.completedCount).toBe(30);
    expect(byLevel.A1.courses.vocab.totalCount).toBe(30);
    expect(byLevel.A1.courses.vocab.percent).toBe(100);
    expect(
      completions.some(
        (c) => c.contentType === "VOCAB_UNIT" && c.contentId === "vocab:b1:u30"
      )
    ).toBe(true);
  });

  it("credits partial JourneyProgress (200 words => 10/30 units) and deduplicates explicit unit quizzes", () => {
    const { completions, byLevel } = mergeUserCompletions(
      [
        {
          contentType: "VOCAB_UNIT",
          contentId: "vocab:b1:u1",
          level: "A1",
          score: 80,
          completedAt: "2026-11-22T10:00:00.000Z",
        },
      ],
      [],
      {
        journeyProgress: [
          {
            level: "4000_Book_1",
            progress: 200,
            updatedAt: "2026-11-10T10:00:00.000Z",
          },
        ],
      }
    );

    expect(byLevel.A1.courses.vocab.completedCount).toBe(10);
    expect(
      completions.filter((c) => c.contentId === "vocab:b1:u1")
    ).toHaveLength(1);
    expect(
      completions.find((c) => c.contentId === "vocab:b1:u1")?.score
    ).toBe(100);
  });

  it("credits legacy CEFR A1 (898 words) and passed JOURNEY_BOOK exams at 100%", () => {
    const cefrMerged = mergeUserCompletions([], [], {
      journeyProgress: [
        {
          level: "A1",
          progress: 898,
          updatedAt: "2026-11-01T10:00:00.000Z",
        },
      ],
    });
    expect(cefrMerged.byLevel.A1.courses.vocab.percent).toBe(100);

    const examMerged = mergeUserCompletions([], [], {
      passedBookExams: [
        {
          trackKey: "4000_Book_2",
          overallScore: 85,
          createdAt: "2026-11-12T10:00:00.000Z",
        },
      ],
    });
    expect(examMerged.byLevel.A2.courses.vocab.completedCount).toBe(30);
    expect(examMerged.byLevel.A2.courses.vocab.percent).toBe(100);
  });

  it("credits full 600-card Essential Book deck via category count, but does NOT auto-credit a partial 20-card deck without JourneyProgress", () => {
    const partialCounts = countEssentialBookCardsFromCategories(
      Array.from({ length: 20 }, () => ({
        category: "Journey: 3600 Essential Words - Book 1",
      }))
    );
    expect(
      deriveLegacyVocabUnitCompletions({
        bookCardCounts: partialCounts.bookCardCounts,
      })
    ).toHaveLength(0);

    const fullCounts = countEssentialBookCardsFromCategories([
      { category: "Journey: Book 1", count: 600 },
    ]);
    const fullMerged = mergeUserCompletions([], [], {
      bookCardCounts: fullCounts.bookCardCounts,
    });
    expect(fullMerged.byLevel.A1.courses.vocab.completedCount).toBe(30);
    expect(fullMerged.byLevel.A1.courses.vocab.percent).toBe(100);
  });

  it("preserves 100% legacy B2 completion credit at 1,424 words and maps Journey: C1 cards to B2", () => {
    const b2Legacy = mergeUserCompletions([], [], {
      journeyProgress: [
        {
          level: "B2",
          progress: 1424,
          updatedAt: "2026-11-01T10:00:00.000Z",
        },
      ],
    });
    expect(b2Legacy.byLevel.B2.courses.vocab.completedCount).toBe(60);
    expect(b2Legacy.byLevel.B2.courses.vocab.totalCount).toBe(60);
    expect(b2Legacy.byLevel.B2.courses.vocab.percent).toBe(100);

    const c1CardCounts = countEssentialBookCardsFromCategories([
      { category: "Journey: C1", count: 1424 },
    ]);
    expect(c1CardCounts.cefrCardCounts.B2).toBe(1424);
  });

  it("auto-completes multi-chapter B1/B2 books only when all chapter quizzes pass >= 80%", () => {
    const partial = mergeUserCompletions(
      [
        {
          contentType: "READING_CHAPTER",
          contentId: "alice_wonderland:ch:0",
          level: "B1",
          score: 100,
          completedAt: "2026-12-13T10:00:00.000Z",
        },
        {
          contentType: "READING_CHAPTER",
          contentId: "alice_wonderland:ch:1",
          level: "B1",
          score: 80,
          completedAt: "2026-12-13T10:05:00.000Z",
        },
      ],
      []
    );
    expect(partial.byLevel.B1.courses.reading.completedCount).toBe(0);

    const complete = mergeUserCompletions(
      Array.from({ length: 12 }, (_, ch) => ({
        contentType: "READING_CHAPTER" as const,
        contentId: `alice_wonderland:ch:${ch}`,
        level: "B1" as const,
        score: 80,
        completedAt: `2026-12-13T10:${String(ch).padStart(2, "0")}:00.000Z`,
      })),
      []
    );
    expect(complete.byLevel.B1.courses.reading.completedCount).toBe(1);
    expect(
      complete.completions.some(
        (c) => c.contentType === "READING" && c.contentId === "alice_wonderland" && c.score === 80
      )
    ).toBe(true);
  });
});
