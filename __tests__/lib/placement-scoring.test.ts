import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  PLACEMENT_FORMS,
  getPlacementFormById,
  isProductionPlacementBankLoaded,
  pickNextPlacementForm,
  stripAnswersForClient,
} from "@/data/placement-test";
import { inferSpeakerGender } from "@/lib/listening-speaker-persona";
import {
  PLACEMENT_COOLDOWN_DAYS,
  buildPlacementFallbackReport,
  buildPlacementQuestionReviews,
  computePlacementCefrLevel,
  evaluateWritingHeuristicFallback,
  getPlacementCooldownStatus,
  gradeObjectiveSections,
  normalizeComprehensiveReport,
  sanitizeSubmittedAnswers,
} from "@/lib/placement-scoring";

describe("placement-test forms and sanitization", () => {
  it("validates 2 complete forms with <=420 char listening scripts and valid answer indexes", () => {
    expect(PLACEMENT_FORMS.length).toBeGreaterThanOrEqual(2);

    for (const form of PLACEMENT_FORMS) {
      expect(form.grammarVocab.length).toBe(15);
      expect(form.reading.length).toBe(3);
      expect(form.listening.length).toBe(3);
      expect(form.writing.length).toBe(2);

      for (const q of form.grammarVocab) {
        expect(q.options).toHaveLength(4);
        expect(q.correctIndex).toBeGreaterThanOrEqual(0);
        expect(q.correctIndex).toBeLessThan(4);
        expect(q.cefr).not.toBe("C1");
      }

      for (const passage of form.reading) {
        expect(passage.questions).toHaveLength(3);
        for (const q of passage.questions) {
          expect(q.correctIndex).toBeGreaterThanOrEqual(0);
          expect(q.correctIndex).toBeLessThan(4);
          expect(q.cefr).not.toBe("C1");
        }
      }

      for (const clip of form.listening) {
        if ("audioScript" in clip) {
          expect(clip.audioScript.length).toBeGreaterThan(50);
          expect(clip.audioScript.length).toBeLessThanOrEqual(420);
          expect(inferSpeakerGender(clip.speaker)).not.toBe("neutral");
        } else {
          expect(clip.speakers.length).toBeGreaterThanOrEqual(2);
          for (const actor of clip.speakers) {
            expect(inferSpeakerGender(actor)).not.toBe("neutral");
            expect(clip.cues.filter(c => c.speaker === actor.id).length).toBeGreaterThanOrEqual(2);
          }
          let end = 0;
          for (const cue of clip.cues) {
            expect(cue.startSec).toBeGreaterThanOrEqual(end);
            expect(cue.endSec).toBeGreaterThan(cue.startSec);
            end = cue.endSec;
          }
          expect(end).toBeLessThanOrEqual(clip.durationSec);
        }
        if (isProductionPlacementBankLoaded()) {
          expect(clip.audioUrl).toBe(`/audio/placement/${clip.id}.mp3`);
        } else {
          expect(clip.audioUrl).toMatch(/^\/audio\/listening\/[ab][12]-listening-\d+\.mp3$/);
        }
        expect(clip.durationSec).toBeGreaterThan(0);
        const mp3Path = path.join(process.cwd(), "public", clip.audioUrl);
        expect(fs.existsSync(mp3Path)).toBe(true);
        expect(fs.statSync(mp3Path).size).toBeGreaterThan(10_000);
        expect(clip.questions).toHaveLength(3);
        for (const q of clip.questions) {
          expect(q.correctIndex).toBeGreaterThanOrEqual(0);
          expect(q.correctIndex).toBeLessThan(4);
          expect(q.cefr).not.toBe("C1");
        }
      }

      const clientPaper = stripAnswersForClient(form);
      expect("correctIndex" in clientPaper.grammarVocab[0]).toBe(false);
      expect("correctIndex" in clientPaper.reading[0].questions[0]).toBe(false);
      expect("correctIndex" in clientPaper.listening[0].questions[0]).toBe(false);
      expect(clientPaper.listening[0].audioUrl).toBe(form.listening[0].audioUrl);
      expect(clientPaper.listening[0].durationSec).toBe(form.listening[0].durationSec);
      for (const clip of clientPaper.listening) {
        expect(clip).not.toHaveProperty("audioText");
        expect(clip.cues[0]).not.toHaveProperty("text");
        expect(clip.speakers[0].id).toBe(clip.cues[0].speaker);
      }
    }

    expect(pickNextPlacementForm(null).id).toBe("form_c");
    expect(pickNextPlacementForm("form_a").id).toBe("form_d");
    expect(pickNextPlacementForm("form_b").id).toBe("form_c");
    expect(pickNextPlacementForm("form_c").id).toBe("form_d");
    expect(pickNextPlacementForm("form_d").id).toBe("form_c");
    expect(getPlacementFormById("unknown")).toBeNull();
  });
});

describe("getPlacementCooldownStatus", () => {
  it("allows first attempt when no prior test exists", () => {
    const res = getPlacementCooldownStatus(null, new Date("2026-11-23T00:00:00Z"));
    expect(res.canTakeTest).toBe(true);
    expect(res.daysRemaining).toBe(0);
    expect(res.nextAvailableAt).toBeNull();
  });

  it("blocks retakes inside 30 days and calculates remaining days", () => {
    const now = new Date("2026-11-23T12:00:00Z");
    const tenDaysAgo = new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000);
    const locked = getPlacementCooldownStatus(tenDaysAgo, now);

    expect(locked.canTakeTest).toBe(false);
    expect(locked.daysRemaining).toBe(20);
    expect(locked.nextAvailableAt).not.toBeNull();

    const exact30DaysAgo = new Date(
      now.getTime() - PLACEMENT_COOLDOWN_DAYS * 24 * 60 * 60 * 1000
    );
    const unlocked = getPlacementCooldownStatus(exact30DaysAgo, now);
    expect(unlocked.canTakeTest).toBe(true);
    expect(unlocked.daysRemaining).toBe(0);
  });
});

describe("objective grading & CEFR placement computation", () => {
  it("scores all-correct vs all-wrong answers accurately", () => {
    const form = getPlacementFormById("form_a")!;
    const perfectGrammar = Object.fromEntries(
      form.grammarVocab.map((q) => [q.id, q.correctIndex])
    );
    const perfectReading = Object.fromEntries(
      form.reading.flatMap((p) => p.questions).map((q) => [q.id, q.correctIndex])
    );
    const perfectListening = Object.fromEntries(
      form.listening.flatMap((c) => c.questions).map((q) => [q.id, q.correctIndex])
    );

    const perfect = gradeObjectiveSections(form, {
      grammarAnswers: perfectGrammar,
      readingAnswers: perfectReading,
      listeningAnswers: perfectListening,
    });
    expect(perfect.grammarVocabScore).toBe(100);
    expect(perfect.readingScore).toBe(100);
    expect(perfect.listeningScore).toBe(100);
    expect(perfect.grammarCorrect).toBe(15);

    const blank = gradeObjectiveSections(form, {
      grammarAnswers: {},
      readingAnswers: {},
      listeningAnswers: {},
    });
    expect(blank.grammarVocabScore).toBe(0);
    expect(blank.readingScore).toBe(0);
    expect(blank.listeningScore).toBe(0);
  });

  it("maps balanced scores to A1–B2 and applies anti-guessing realism caps", () => {
    const topDecision = computePlacementCefrLevel({
      grammarVocab: 92,
      reading: 90,
      listening: 88,
      writing: 85,
    });
    expect(topDecision.cefrLevel).toBe("B2");
    expect(topDecision.recommendedTrack.code).toBe("B2");

    // High MCQ scores but weak writing cannot claim B2
    const capped = computePlacementCefrLevel({
      grammarVocab: 100,
      reading: 100,
      listening: 100,
      writing: 40,
    });
    expect(capped.cefrLevel).toBe("B1");
    expect(capped.cappedReason).toBeTruthy();

    expect(
      computePlacementCefrLevel({ grammarVocab: 55, reading: 60, listening: 50, writing: 52 }).cefrLevel
    ).toBe("B1");

    expect(
      computePlacementCefrLevel({ grammarVocab: 20, reading: 15, listening: 10, writing: 10 }).cefrLevel
    ).toBe("A1");
  });

  it("evaluates fallback writing rubric deterministically", () => {
    const emptyEval = evaluateWritingHeuristicFallback({}, ["fa_w1", "fa_w2"]);
    expect(emptyEval.overallWritingScore).toBe(0);
    expect(emptyEval.usedFallback).toBe(true);

    const solidEval = evaluateWritingHeuristicFallback(
      {
        fa_w1:
          "Dear Nadia, could we please reschedule tomorrow's project meeting from ten to three in the afternoon? An urgent client appointment came up unexpectedly. Thank you for understanding.",
        fa_w2:
          "Although flashcards help learners review isolated words efficiently, reading stories and listening to realistic movie dialogues builds deeper intuition. Context shows how native speakers combine prepositions, tone, and idioms naturally. Therefore, combining both methods consistently yields sustainable fluency.",
      },
      ["fa_w1", "fa_w2"]
    );
    expect(solidEval.overallWritingScore).toBeGreaterThanOrEqual(60);
  });

  it("builds bilingual fallback examiner report and safely normalizes AI output", () => {
    const fb = buildPlacementFallbackReport(
      { grammarVocab: 85, reading: 78, listening: 55, writing: 48 },
      "B1"
    );
    expect(fb.overallSummaryEn).toContain("B1");
    expect(fb.overallSummaryAr).toContain("B1");
    expect(fb.strengthsEn.length).toBeGreaterThan(0);
    expect(fb.weaknessesEn.length).toBeGreaterThan(0);
    expect(fb.actionPlanEn.length).toBeGreaterThan(0);

    const normalized = normalizeComprehensiveReport(
      {
        overallSummaryEn: "Balanced B1 placement with clear grammar control.",
        strengthsEn: ["Good verb tense selection"],
        writingCorrections: [
          {
            original: "I am agree with you",
            corrected: "I agree with you",
            reasonEn: "Do not use 'be' before the main verb agree.",
            reasonAr: "لا نستخدم verb to be قبل الفعل الأساسي agree.",
          },
        ],
      },
      fb,
      true
    );
    expect(normalized.overallSummaryEn).toContain("Balanced B1");
    expect(normalized.strengthsEn).toEqual(["Good verb tense selection"]);
    expect(normalized.weaknessesEn).toEqual(fb.weaknessesEn);
    expect(normalized.writingCorrections).toHaveLength(1);
    expect(normalized.writingCorrections![0].corrected).toBe("I agree with you");
  });
});

describe("sanitizeSubmittedAnswers & buildPlacementQuestionReviews", () => {
  it("keeps only valid form question IDs with integer options in [-1, 3] and strips forged/cross-form entries", () => {
    const formA = getPlacementFormById("form_a")!;
    const formB = getPlacementFormById("form_b")!;

    const firstGrammarId = formA.grammarVocab[0].id;
    const secondGrammarId = formA.grammarVocab[1].id;
    const firstReadingId = formA.reading[0].questions[0].id;
    const firstListeningId = formA.listening[0].questions[0].id;
    const formBGrammarId = formB.grammarVocab[0].id;

    const sanitized = sanitizeSubmittedAnswers(
      {
        grammar: {
          [firstGrammarId]: 2,
          [secondGrammarId]: -1,
          [formBGrammarId]: 1,
          [firstReadingId]: 0,
          forged_id: 1,
          out_of_range_high: 4,
          [formA.grammarVocab[2].id]: 99,
          [formA.grammarVocab[3].id]: -2,
          [formA.grammarVocab[4].id]: 1.5,
        },
        reading: {
          [firstReadingId]: 3,
          fake_reading: 2,
        },
        listening: {
          [firstListeningId]: 0,
          [firstGrammarId]: 1,
        },
      },
      formA
    );

    expect(sanitized.grammar).toEqual({
      [firstGrammarId]: 2,
      [secondGrammarId]: -1,
    });
    expect(sanitized.reading).toEqual({
      [firstReadingId]: 3,
    });
    expect(sanitized.listening).toEqual({
      [firstListeningId]: 0,
    });

    expect(sanitizeSubmittedAnswers(null, formA)).toEqual({
      grammar: {},
      reading: {},
      listening: {},
    });
    expect(sanitizeSubmittedAnswers(["bad"], formA)).toEqual({
      grammar: {},
      reading: {},
      listening: {},
    });
  });

  it("builds ordered 33-question Answer Key reviews across archived and active forms handling correct, wrong, and unanswered (-1 / missing)", () => {
    for (const formId of ["form_a", "form_b", "form_c", "form_d"] as const) {
      const form = getPlacementFormById(formId)!;
      const g0 = form.grammarVocab[0];
      const g1 = form.grammarVocab[1];
      const r0 = form.reading[0].questions[0];
      const l0 = form.listening[0].questions[0];

      const wrongChoice = (g1.correctIndex + 1) % 4;
      const sanitized = sanitizeSubmittedAnswers(
        {
          grammar: {
            [g0.id]: g0.correctIndex,
            [g1.id]: wrongChoice,
            [form.grammarVocab[2].id]: -1,
          },
          reading: {
            [r0.id]: r0.correctIndex,
          },
          listening: {
            [l0.id]: (l0.correctIndex + 2) % 4,
          },
        },
        form
      );

      const reviews = buildPlacementQuestionReviews(form, sanitized);
      expect(reviews).toHaveLength(33);
      expect(reviews.filter((r) => r.section === "grammar")).toHaveLength(15);
      expect(reviews.filter((r) => r.section === "reading")).toHaveLength(9);
      expect(reviews.filter((r) => r.section === "listening")).toHaveLength(9);

      // Exact section ordering: grammar -> reading -> listening
      expect(reviews[0].section).toBe("grammar");
      expect(reviews[14].section).toBe("grammar");
      expect(reviews[15].section).toBe("reading");
      expect(reviews[23].section).toBe("reading");
      expect(reviews[24].section).toBe("listening");
      expect(reviews[32].section).toBe("listening");

      // Correct grammar answer
      expect(reviews[0]).toMatchObject({
        id: g0.id,
        section: "grammar",
        cefr: g0.cefr,
        promptEn: g0.prompt,
        options: g0.options,
        selectedIndex: g0.correctIndex,
        correctIndex: g0.correctIndex,
        isCorrect: true,
      });
      expect(reviews[0].passageTitle).toBeUndefined();

      // Wrong grammar answer
      expect(reviews[1]).toMatchObject({
        id: g1.id,
        selectedIndex: wrongChoice,
        correctIndex: g1.correctIndex,
        isCorrect: false,
      });

      // Explicit -1 and missing answers both normalize to selectedIndex: null
      expect(reviews[2].selectedIndex).toBeNull();
      expect(reviews[2].isCorrect).toBe(false);
      expect(reviews[3].selectedIndex).toBeNull();
      expect(reviews[3].isCorrect).toBe(false);

      // Reading carries passageTitle
      expect(reviews[15]).toMatchObject({
        id: r0.id,
        section: "reading",
        passageTitle: form.reading[0].title,
        selectedIndex: r0.correctIndex,
        correctIndex: r0.correctIndex,
        isCorrect: true,
      });

      // Listening carries clip title as passageTitle
      expect(reviews[24]).toMatchObject({
        id: l0.id,
        section: "listening",
        passageTitle: form.listening[0].title,
        selectedIndex: (l0.correctIndex + 2) % 4,
        correctIndex: l0.correctIndex,
        isCorrect: false,
      });
    }
  });
});
