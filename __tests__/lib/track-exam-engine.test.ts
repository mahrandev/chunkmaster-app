import { describe, expect, it } from "vitest";
import {
  getAllTrackExamMetas,
  getTrackExamMeta,
  loadTrackWordPool,
} from "@/lib/track-exam-loader";
import {
  TRACK_COOLDOWN_DAYS,
  buildTrackFallbackReport,
  computeTrackExamOutcome,
  evaluateTrackSentencesHeuristicFallback,
  generateTrackExam,
  getTrackCooldownStatus,
  gradeTrackObjectiveSections,
  signTrackExamSeed,
  stripTrackExamAnswers,
  verifyTrackExamSignature,
} from "@/lib/track-exam-engine";

describe("track-exam-loader & word pools", () => {
  it("loads all 14 tracks (6 Essential Books + 8 Specialized Tracks) with >=20 valid entries each", async () => {
    const allMetas = getAllTrackExamMetas();
    expect(allMetas).toHaveLength(14);
    expect(allMetas.filter((m) => m.testType === "JOURNEY_BOOK")).toHaveLength(6);
    expect(allMetas.filter((m) => m.testType === "SPECIALIZED_TRACK")).toHaveLength(8);
    expect(getTrackExamMeta("nonexistent_book")).toBeNull();

    for (const meta of allMetas) {
      const pool = await loadTrackWordPool(meta.trackKey);
      expect(pool.length).toBeGreaterThanOrEqual(20);
      expect(pool[0].word.length).toBeGreaterThan(0);
      expect(pool[0].meaning.length).toBeGreaterThan(0);
      expect(pool[0].example.length).toBeGreaterThan(0);
    }
  });
});

describe("track-exam-engine generation, signing, and grading", () => {
  it("generates deterministic 16-word exams without answer leaks and verifies HMAC signatures", async () => {
    const meta = getTrackExamMeta("Legal_Book")!;
    const pool = await loadTrackWordPool("Legal_Book");

    const exam1a = generateTrackExam(meta, pool, "0123456789abcdef");
    const exam1b = generateTrackExam(meta, pool, "0123456789abcdef");
    const exam2 = generateTrackExam(meta, pool, "fedcba9876543210");

    expect(exam1a.contextQuestions).toHaveLength(5);
    expect(exam1a.definitionQuestions).toHaveLength(5);
    expect(exam1a.listeningItems).toHaveLength(3);
    expect(exam1a.sentenceTasks).toHaveLength(3);

    // Identical seeds yield identical question IDs; different seeds vary
    expect(exam1a.contextQuestions.map((q) => q.id)).toEqual(
      exam1b.contextQuestions.map((q) => q.id)
    );
    expect(exam1a.contextQuestions.map((q) => q.id)).not.toEqual(
      exam2.contextQuestions.map((q) => q.id)
    );

    // All 16 selected target words must be unique and prompts masked cleanly
    const targetWords = new Set([
      ...exam1a.contextQuestions.map((q) => q.wordEntry.word.toLowerCase()),
      ...exam1a.definitionQuestions.map((q) => q.wordEntry.word.toLowerCase()),
      ...exam1a.listeningItems.map((l) => l.expectedWord.toLowerCase()),
      ...exam1a.sentenceTasks.map((s) => s.word.toLowerCase()),
    ]);
    expect(targetWords.size).toBe(16);

    for (const q of exam1a.contextQuestions) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.prompt).toContain("[ _____ ]");
    }

    for (const q of exam1a.definitionQuestions) {
      expect(new Set(q.options).size).toBe(4);
    }

    const clientPaper = stripTrackExamAnswers(exam1a);
    expect("correctIndex" in clientPaper.contextQuestions[0]).toBe(false);
    expect("correctIndex" in clientPaper.definitionQuestions[0]).toBe(false);
    expect("expectedWord" in clientPaper.listeningItems[0]).toBe(false);

    // HMAC signing check
    const secret = "unit-test-secret";
    const sig = signTrackExamSeed("user_1", "Legal_Book", "0123456789abcdef", secret);
    expect(verifyTrackExamSignature("user_1", "Legal_Book", "0123456789abcdef", sig, secret)).toBe(true);
    expect(verifyTrackExamSignature("user_2", "Legal_Book", "0123456789abcdef", sig, secret)).toBe(false);
    expect(verifyTrackExamSignature("user_1", "Business_Book", "0123456789abcdef", sig, secret)).toBe(false);
    expect(verifyTrackExamSignature("user_1", "Legal_Book", "deadbeefdeadbeef", sig, secret)).toBe(false);
    expect(verifyTrackExamSignature("user_1", "Legal_Book", "0123456789abcdef", "bad-sig", secret)).toBe(false);
  });

  it("grades objective sections, spelling normalization, sentences, and 75% pass threshold", async () => {
    const meta = getTrackExamMeta("4000_Book_1")!;
    const pool = await loadTrackWordPool("4000_Book_1");
    const exam = generateTrackExam(meta, pool, "abcdef0123456789");

    const perfectContext = Object.fromEntries(
      exam.contextQuestions.map((q) => [q.id, q.correctIndex])
    );
    const perfectDef = Object.fromEntries(
      exam.definitionQuestions.map((q) => [q.id, q.correctIndex])
    );
    // Test uppercase + curly apostrophe / extra spacing tolerance in listening spelling
    const perfectListening = Object.fromEntries(
      exam.listeningItems.map((l) => [l.id, `  ${l.expectedWord.toUpperCase()}  `])
    );

    const objPerfect = gradeTrackObjectiveSections(exam, {
      contextAnswers: perfectContext,
      definitionAnswers: perfectDef,
      listeningAnswers: perfectListening,
    });
    expect(objPerfect.contextScore).toBe(100);
    expect(objPerfect.definitionScore).toBe(100);
    expect(objPerfect.listeningScore).toBe(100);
    expect(objPerfect.missedWordEntries).toHaveLength(0);

    // Miss one item -> should appear cleanly in missedWordEntries
    const firstCtxId = exam.contextQuestions[0].id;
    const wrongIdx = (exam.contextQuestions[0].correctIndex + 1) % 4;
    const objOneWrong = gradeTrackObjectiveSections(exam, {
      contextAnswers: { ...perfectContext, [firstCtxId]: wrongIdx },
      definitionAnswers: perfectDef,
      listeningAnswers: perfectListening,
    });
    expect(objOneWrong.contextScore).toBe(80);
    expect(objOneWrong.missedWordEntries).toHaveLength(1);
    expect(objOneWrong.missedWordEntries[0].word).toBe(
      exam.contextQuestions[0].wordEntry.word
    );

    // Heuristic sentence grading
    const sentenceResponses = Object.fromEntries(
      exam.sentenceTasks.map((task) => [
        task.id,
        `I always try to use ${task.word} accurately in my daily writing.`,
      ])
    );
    const sentenceEval = evaluateTrackSentencesHeuristicFallback(
      exam.sentenceTasks,
      sentenceResponses
    );
    expect(sentenceEval.sentenceScore).toBeGreaterThanOrEqual(70);
    expect(sentenceEval.evaluations.every((e) => e.passed)).toBe(true);

    // Threshold outcome
    expect(
      computeTrackExamOutcome({
        contextScore: 80,
        definitionScore: 80,
        listeningScore: 100,
        sentenceScore: 60,
      })
    ).toEqual({
      overallScore: 79,
      passed: true,
      xpAwarded: 30,
    });

    expect(
      computeTrackExamOutcome({
        contextScore: 60,
        definitionScore: 60,
        listeningScore: 50,
        sentenceScore: 40,
      })
    ).toEqual({
      overallScore: 53,
      passed: false,
      xpAwarded: 10,
    });
  });

  it("enforces 15-day per-track cooldown boundaries and builds bilingual report", () => {
    expect(TRACK_COOLDOWN_DAYS).toBe(15);
    const now = new Date("2026-11-23T12:00:00Z");

    expect(getTrackCooldownStatus(null, now).canTakeTest).toBe(true);

    const oneDayAgo = new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000);
    const cd1 = getTrackCooldownStatus(oneDayAgo, now);
    expect(cd1.canTakeTest).toBe(false);
    expect(cd1.daysRemaining).toBe(14);

    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const cd14 = getTrackCooldownStatus(fourteenDaysAgo, now);
    expect(cd14.canTakeTest).toBe(false);
    expect(cd14.daysRemaining).toBe(1);

    const exact15Days = new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000);
    expect(getTrackCooldownStatus(exact15Days, now).canTakeTest).toBe(true);

    const report = buildTrackFallbackReport(
      { titleEn: "Essential Book 1", titleAr: "الكتاب الأساسي 1" },
      { context: 80, definition: 100, listening: 33, sentences: 70 },
      3
    );
    expect(report.overallSummaryEn).toContain("Essential Book 1");
    expect(report.strengthsEn.length).toBeGreaterThan(0);
    expect(report.weaknessesEn.some((w) => w.includes("Listening"))).toBe(true);
    expect(report.actionPlanEn[0]).toContain("3 missed word");
  });
});
