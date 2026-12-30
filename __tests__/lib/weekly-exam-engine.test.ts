import { describe, expect, it } from "vitest";
import { LISTENING_TRACKS } from "@/data/listening-tracks";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";
import { computeHasWeeklyExamReady } from "@/lib/weekly-exam-types";
import {
  WEEKLY_EXAM_LIMITS,
  buildDeterministicWeeklyExam,
  buildWeeklyExamGroundedScopeFromData,
  buildWeeklyExamPrompt,
  evaluateWeeklyWritingHeuristic,
  formatCooldownParts,
  stripWeeklyExamAnswers,
} from "@/lib/weekly-exam-engine";

const visibleReadingItems = READING_LIBRARY_METADATA.filter(
  (item) => !isHiddenReadingItemId(item.id)
);

const ALLOWED_OBJECTIVE_TYPES = [
  "vocab_mcq",
  "chunk_dialogue_mcq",
  "reading_comp_mcq",
  "listening_tts_mcq",
] as const;

function buildRichScopeInput() {
  const completions = [
    {
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u1",
      level: "A1",
      score: 95,
      completedAt: new Date("2026-11-24T10:00:00.000Z"),
    },
    {
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u2",
      level: "A1",
      score: 90,
      completedAt: new Date("2026-11-23T10:00:00.000Z"),
    },
    {
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u3",
      level: "A1",
      score: 85,
      completedAt: new Date("2026-11-18T10:00:00.000Z"),
    },
    {
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u4",
      level: "A1",
      score: 88,
      completedAt: new Date("2026-11-17T10:00:00.000Z"),
    },
    ...SHADOWING_CLIPS.slice(0, 6).map((clip, idx) => ({
      contentType: "SHADOWING",
      contentId: clip.id,
      level: clip.difficulty,
      score: null,
      completedAt: new Date(
        Date.UTC(2026, 10, 24 - idx, 9, 0, 0)
      ),
    })),
    ...LISTENING_TRACKS.slice(0, 5).map((track, idx) => ({
      contentType: "LISTENING",
      contentId: track.id,
      level: track.level,
      score: 90,
      completedAt: new Date(
        Date.UTC(2026, 10, 24 - idx, 8, 0, 0)
      ),
    })),
  ];

  const rawReadingRows = visibleReadingItems.slice(0, 4).map((item, idx) => ({
    itemId: item.id,
    itemType: item.type,
    progressPercentage: 100,
    maxProgressPercentage: 100,
    updatedAt: new Date(Date.UTC(2026, 10, 24 - idx, 7, 0, 0)),
  }));

  return {
    completions,
    rawReadingRows,
    userCefrLevel: "A2" as const,
    lastSubmittedAt: new Date("2026-11-20T00:00:00.000Z"),
  };
}

describe("weekly-exam-engine constants & grounded scope", () => {
  it("exposes exact WEEKLY_EXAM_LIMITS constants", () => {
    expect(WEEKLY_EXAM_LIMITS).toEqual({
      cooldownDays: 7,
      sessionExpiryHours: 24,
      submitGraceMinutes: 15,
      minCompletedItems: 1,
      maxPromptVocabWords: 40,
      maxPromptChunks: 20,
      maxPromptReadingExcerpts: 3,
      maxPromptGrammarPoints: 4,
      maxPromptChars: 12_000,
      minQuestions: 8,
      targetQuestions: 12,
      maxQuestions: 16,
      aiTimeoutMs: 15_000,
    });
  });

  it("excludes incomplete (<100%) reading rows and <80% lessons, while keeping reset-after-100% reading", () => {
    const firstReading = visibleReadingItems[0]!;
    const secondReading = visibleReadingItems[1]!;

    const scope = buildWeeklyExamGroundedScopeFromData({
      completions: [
        {
          contentType: "VOCAB_UNIT",
          contentId: "vocab:b1:u1",
          level: "A1",
          score: 79,
          completedAt: "2026-11-24T10:00:00.000Z",
        },
        {
          contentType: "LISTENING",
          contentId: LISTENING_TRACKS[0]!.id,
          level: LISTENING_TRACKS[0]!.level,
          score: 75,
          completedAt: "2026-11-24T10:00:00.000Z",
        },
      ],
      rawReadingRows: [
        {
          itemId: firstReading.id,
          itemType: firstReading.type,
          progressPercentage: 95,
          maxProgressPercentage: 95,
          updatedAt: "2026-11-24T10:00:00.000Z",
        },
        {
          itemId: secondReading.id,
          itemType: secondReading.type,
          progressPercentage: 15,
          maxProgressPercentage: 100,
          updatedAt: "2026-11-24T11:00:00.000Z",
        },
      ],
      userCefrLevel: "A1",
      lastSubmittedAt: null,
    });

    expect(scope.totalCompletedItems).toBe(1);
    expect(scope.items).toHaveLength(1);
    expect(scope.items[0]).toMatchObject({
      contentType: "READING",
      contentId: secondReading.id,
    });
  });

  it("clamps C1 strictly to B2, normalizes lowercase, and defaults unknown CEFR levels to A1", () => {
    const emptyBase = {
      completions: [],
      rawReadingRows: [],
      lastSubmittedAt: null,
    };

    expect(
      buildWeeklyExamGroundedScopeFromData({
        ...emptyBase,
        userCefrLevel: "C1",
      }).cefrLevel
    ).toBe("B2");

    expect(
      buildWeeklyExamGroundedScopeFromData({
        ...emptyBase,
        userCefrLevel: "a2",
      }).cefrLevel
    ).toBe("A2");

    expect(
      buildWeeklyExamGroundedScopeFromData({
        ...emptyBase,
        userCefrLevel: null,
      }).cefrLevel
    ).toBe("A1");

    expect(
      buildWeeklyExamGroundedScopeFromData({
        ...emptyBase,
        userCefrLevel: "Z9",
      }).cefrLevel
    ).toBe("A1");
  });

  it("marks items with completedAt > lastSubmittedAt as isNewSinceLastExam: true, prioritizes them, and backfills when < 3 new items exist", () => {
    const scope = buildWeeklyExamGroundedScopeFromData({
      completions: [
        {
          contentType: "VOCAB_UNIT",
          contentId: "vocab:b1:u1",
          level: "A1",
          score: 90,
          completedAt: "2026-11-10T10:00:00.000Z",
        },
        {
          contentType: "LISTENING",
          contentId: LISTENING_TRACKS[0]!.id,
          level: LISTENING_TRACKS[0]!.level,
          score: 95,
          completedAt: "2026-11-12T10:00:00.000Z",
        },
        {
          contentType: "SHADOWING",
          contentId: SHADOWING_CLIPS[0]!.id,
          level: SHADOWING_CLIPS[0]!.difficulty,
          score: null,
          completedAt: "2026-11-22T10:00:00.000Z",
        },
      ],
      rawReadingRows: [
        {
          itemId: visibleReadingItems[0]!.id,
          itemType: visibleReadingItems[0]!.type,
          progressPercentage: 100,
          maxProgressPercentage: 100,
          updatedAt: "2026-11-15T10:00:00.000Z",
        },
      ],
      userCefrLevel: "A1",
      lastSubmittedAt: "2026-11-20T00:00:00.000Z",
    });

    expect(scope.totalCompletedItems).toBe(4);
    expect(scope.items[0]).toMatchObject({
      contentType: "SHADOWING",
      contentId: SHADOWING_CLIPS[0]!.id,
      isNewSinceLastExam: true,
    });
    const backfilled = scope.items.slice(1);
    expect(backfilled.length).toBeGreaterThanOrEqual(2);
    expect(backfilled.every((item) => item.isNewSinceLastExam === false)).toBe(
      true
    );
  });

  it("enforces array caps and <= 12,000 char budget via buildWeeklyExamPrompt(scope)", () => {
    const scope = buildWeeklyExamGroundedScopeFromData(buildRichScopeInput());

    expect(scope.vocabWords.length).toBeLessThanOrEqual(
      WEEKLY_EXAM_LIMITS.maxPromptVocabWords
    );
    expect(scope.chunks.length).toBeLessThanOrEqual(
      WEEKLY_EXAM_LIMITS.maxPromptChunks
    );
    expect(scope.readingExcerpts.length).toBeLessThanOrEqual(
      WEEKLY_EXAM_LIMITS.maxPromptReadingExcerpts
    );
    expect(scope.grammarPoints.length).toBeLessThanOrEqual(
      WEEKLY_EXAM_LIMITS.maxPromptGrammarPoints
    );

    const prompt = buildWeeklyExamPrompt(scope);
    expect(typeof prompt).toBe("string");
    expect(prompt.length).toBeGreaterThan(100);
    expect(prompt.length).toBeLessThanOrEqual(WEEKLY_EXAM_LIMITS.maxPromptChars);
  });
});

describe("buildDeterministicWeeklyExam & stripWeeklyExamAnswers", () => {
  it("generates deterministic 8..12 objective questions + 1..2 applied_writing tasks with zero dictation_fill", () => {
    const scope = buildWeeklyExamGroundedScopeFromData(buildRichScopeInput());
    const paperA1 = buildDeterministicWeeklyExam(scope, "seed_alpha_123");
    const paperA2 = buildDeterministicWeeklyExam(scope, "seed_alpha_123");
    const paperB = buildDeterministicWeeklyExam(scope, "seed_beta_987");

    expect(paperA1).toEqual(paperA2);
    expect(paperA1).not.toEqual(paperB);

    expect(paperA1.objectiveQuestions.length).toBeGreaterThanOrEqual(
      WEEKLY_EXAM_LIMITS.minQuestions
    );
    expect(paperA1.objectiveQuestions.length).toBeLessThanOrEqual(
      WEEKLY_EXAM_LIMITS.targetQuestions
    );
    expect(paperA1.objectiveQuestions.length).toBeLessThanOrEqual(
      WEEKLY_EXAM_LIMITS.maxQuestions
    );

    for (const q of paperA1.objectiveQuestions) {
      expect(ALLOWED_OBJECTIVE_TYPES).toContain(q.type);
      expect(q.type).not.toBe("dictation_fill");
      expect(q.options).toHaveLength(4);
      const distinctTrimmed = new Set(
        q.options.map((opt) => opt.trim()).filter(Boolean)
      );
      expect(distinctTrimmed.size).toBe(4);
      expect(Number.isInteger(q.correctIndex)).toBe(true);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThanOrEqual(3);
      expect(q.promptEn.trim().length).toBeGreaterThan(0);
      expect(q.promptAr.trim().length).toBeGreaterThan(0);

      if (q.type === "listening_tts_mcq" && !q.recordingTrackId) {
        expect(typeof q.audioText).toBe("string");
        expect((q.audioText ?? "").trim().length).toBeGreaterThan(0);
      }
    }

    expect(paperA1.writingTasks.length).toBeGreaterThanOrEqual(1);
    expect(paperA1.writingTasks.length).toBeLessThanOrEqual(2);
    for (const task of paperA1.writingTasks) {
      expect(task.type).toBe("applied_writing");
      expect(task.targetChunks.length).toBeGreaterThanOrEqual(1);
      expect(task.promptEn.trim().length).toBeGreaterThan(0);
      expect(task.promptAr.trim().length).toBeGreaterThan(0);
    }
  });

  it("strips correctIndex and explanations while preserving client fields", () => {
    const scope = buildWeeklyExamGroundedScopeFromData(buildRichScopeInput());
    const fullPaper = buildDeterministicWeeklyExam(scope, "seed_strip_check");
    const clientPaper = stripWeeklyExamAnswers(fullPaper);

    const recorded = clientPaper.objectiveQuestions.find(q => q.recording);
    expect(recorded?.recording?.audioUrl).toMatch(/^\/audio\/listening\//);
    expect(recorded?.recording?.speakers.length).toBeGreaterThan(1);
    expect(recorded?.recording?.cues[0]).not.toHaveProperty("text");
    expect(recorded?.audioText).toBeUndefined();
    expect(clientPaper.objectiveQuestions).toHaveLength(
      fullPaper.objectiveQuestions.length
    );
    expect(clientPaper.writingTasks).toEqual(fullPaper.writingTasks);

    clientPaper.objectiveQuestions.forEach((clientQ, idx) => {
      const fullQ = fullPaper.objectiveQuestions[idx]!;
      expect("correctIndex" in clientQ).toBe(false);
      expect("explanationAr" in clientQ).toBe(false);
      expect("explanationEn" in clientQ).toBe(false);
      expect(clientQ.id).toBe(fullQ.id);
      expect(clientQ.type).toBe(fullQ.type);
      expect(clientQ.promptEn).toBe(fullQ.promptEn);
      expect(clientQ.promptAr).toBe(fullQ.promptAr);
      expect(clientQ.passage).toBe(fullQ.passage);
      expect(clientQ.audioText).toBe(fullQ.audioText);
      expect(clientQ.options).toEqual(fullQ.options);
      expect(clientQ.targetChunks).toEqual(fullQ.targetChunks);
    });
  });
});

describe("evaluateWeeklyWritingHeuristic & formatCooldownParts", () => {
  const sampleTask = {
    id: "wt_1",
    type: "applied_writing" as const,
    promptEn: "Write a natural sentence using 'don't give up' or 'agree'.",
    promptAr: "اكتب جملة طبيعية تستخدم فيها 'don't give up' أو 'agree'.",
    targetChunks: ["don't give up", "agree"],
    modelExample: "Even when English feels difficult, don't give up on daily practice.",
  };

  it("rejects empty and < 5 word answers, and rewards >= 5 word answers using targetChunks (normalized) + punctuation", () => {
    const emptyRes = evaluateWeeklyWritingHeuristic(sampleTask, "");
    expect(emptyRes.passed).toBe(false);
    expect(emptyRes.score).toBe(0);
    expect(emptyRes.feedbackEn.trim().length).toBeGreaterThan(0);
    expect(emptyRes.feedbackAr.trim().length).toBeGreaterThan(0);
    expect(emptyRes.modelExample.trim().length).toBeGreaterThan(0);

    const shortRes = evaluateWeeklyWritingHeuristic(sampleTask, "Don't give up.");
    expect(shortRes.passed).toBe(false);
    expect(shortRes.score).toBeLessThan(60);

    const missingTargetRes = evaluateWeeklyWritingHeuristic(
      sampleTask,
      "I study English every single morning at home."
    );
    expect(missingTargetRes.passed).toBe(false);
    expect(missingTargetRes.score).toBeLessThan(60);

    // Curly apostrophe + uppercase tests normalizeSpellingAnswer matching
    const goodRes = evaluateWeeklyWritingHeuristic(
      sampleTask,
      "Please DON’T GIVE UP when learning a new skill."
    );
    expect(goodRes.passed).toBe(true);
    expect(goodRes.score).toBeGreaterThanOrEqual(60);
    expect(goodRes.feedbackEn.trim().length).toBeGreaterThan(0);
    expect(goodRes.feedbackAr.trim().length).toBeGreaterThan(0);
    expect(goodRes.modelExample.trim().length).toBeGreaterThan(0);
  });

  it("formats cooldown remainder with Math.floor days/hours and returns null for null/expired/invalid inputs", () => {
    const now = new Date("2026-11-26T00:00:00.000Z");
    const fiftyHoursLater = new Date(
      now.getTime() + 50 * 3_600_000
    ).toISOString();

    expect(formatCooldownParts(fiftyHoursLater, now)).toEqual({
      days: 2,
      hours: 2,
    });

    const twentyThreeHalfHours = new Date(
      now.getTime() + 23.5 * 3_600_000
    ).toISOString();
    expect(formatCooldownParts(twentyThreeHalfHours, now)).toEqual({
      days: 0,
      hours: 23,
    });

    expect(formatCooldownParts(null, now)).toBeNull();
    expect(formatCooldownParts(undefined, now)).toBeNull();
    expect(formatCooldownParts("not-a-valid-date", now)).toBeNull();
    expect(
      formatCooldownParts(
        new Date(now.getTime() - 60_000).toISOString(),
        now
      )
    ).toBeNull();
    expect(formatCooldownParts(now.toISOString(), now)).toBeNull();
  });

  it("grounds single reading-only completion cleanly without unrelated fallback chunk 'consistent'", () => {
    const firstReading = visibleReadingItems[0]!;
    const scope = buildWeeklyExamGroundedScopeFromData({
      completions: [],
      rawReadingRows: [
        {
          itemId: firstReading.id,
          itemType: "book",
          progressPercentage: 100,
          maxProgressPercentage: 100,
          updatedAt: new Date("2026-11-26T00:00:00.000Z"),
        },
      ],
      userCefrLevel: "A1",
      lastSubmittedAt: null,
    });

    const paper = buildDeterministicWeeklyExam(scope, "seed_reading_only");
    expect(paper.objectiveQuestions.length).toBeGreaterThanOrEqual(
      WEEKLY_EXAM_LIMITS.minQuestions
    );
    const hasUnrelatedFallbackChunk = paper.objectiveQuestions.some((q) =>
      q.targetChunks.some((c) => c.toLowerCase() === "consistent")
    );
    expect(hasUnrelatedFallbackChunk).toBe(false);
  });

  it("computeHasWeeklyExamReady handles completion, active session, cooldown lock, and elapsed cooldown", () => {
    const now = new Date("2026-11-27T00:00:00.000Z");

    expect(
      computeHasWeeklyExamReady({
        hasAnyCompletion: false,
        latestSession: null,
        now,
      })
    ).toBe(false);

    expect(
      computeHasWeeklyExamReady({
        hasAnyCompletion: true,
        latestSession: null,
        now,
      })
    ).toBe(true);

    expect(
      computeHasWeeklyExamReady({
        hasAnyCompletion: true,
        latestSession: {
          status: "IN_PROGRESS",
          generatedAt: new Date(now.getTime() - 2 * 3_600_000),
          expiresAt: new Date(now.getTime() + 22 * 3_600_000),
        },
        now,
      })
    ).toBe(true);

    // Submitted 2 days ago -> inside 7-day cooldown -> not ready
    expect(
      computeHasWeeklyExamReady({
        hasAnyCompletion: true,
        latestSession: {
          status: "SUBMITTED",
          generatedAt: new Date(now.getTime() - 2 * 24 * 3_600_000),
          expiresAt: new Date(now.getTime() - 1 * 24 * 3_600_000),
        },
        now,
      })
    ).toBe(false);

    // Expired 3 days ago (generatedAt 4 days ago) -> still inside 7-day cooldown -> not ready
    expect(
      computeHasWeeklyExamReady({
        hasAnyCompletion: true,
        latestSession: {
          status: "EXPIRED",
          generatedAt: new Date(now.getTime() - 4 * 24 * 3_600_000),
          expiresAt: new Date(now.getTime() - 3 * 24 * 3_600_000),
        },
        now,
      })
    ).toBe(false);

    // 8 days since generatedAt -> cooldown elapsed -> ready
    expect(
      computeHasWeeklyExamReady({
        hasAnyCompletion: true,
        latestSession: {
          status: "SUBMITTED",
          generatedAt: new Date(now.getTime() - 8 * 24 * 3_600_000),
          expiresAt: new Date(now.getTime() - 7 * 24 * 3_600_000),
        },
        now,
      })
    ).toBe(true);
  });
});
