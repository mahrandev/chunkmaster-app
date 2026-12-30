/**
 * __tests__/lib/srs.test.ts
 *
 * Pure unit tests for src/lib/srs.ts — no DB required.
 * Tests FSRS card conversion, review calculation, and interval labeling.
 */

import { describe, it, expect } from "vitest";
import { Rating } from "ts-fsrs";
import {
  toFSRSCard,
  fromFSRSCard,
  createNewCardFields,
  calculateNextReview,
  getSingleIntervalLabel,
  getIntervalLabel,
  getAllIntervalLabels,
  f,
  type CardSRSFields,
} from "@/lib/srs";

// ─── Fixtures ────────────────────────────────────────────────────────────────

const newCardFields: CardSRSFields = {
  fsrsState: 0,
  stability: 0,
  difficulty: 0,
  elapsedDays: 0,
  scheduledDays: 0,
  reps: 0,
  lapses: 0,
  learningSteps: 0,
  due: new Date("2024-01-01T10:00:00Z"),
  lastReview: null,
};

const reviewedCardFields: CardSRSFields = {
  fsrsState: 2, // Review state
  stability: 10,
  difficulty: 5,
  elapsedDays: 10,
  scheduledDays: 10,
  reps: 5,
  lapses: 1,
  learningSteps: 0,
  due: new Date("2024-01-11T10:00:00Z"),
  lastReview: new Date("2024-01-01T10:00:00Z"),
};

// ─── D1: toFSRSCard ──────────────────────────────────────────────────────────

describe("toFSRSCard", () => {
  it("D1a — converts DB fields to FSRS format correctly", () => {
    const card = toFSRSCard(reviewedCardFields);

    expect(card.state).toBe(reviewedCardFields.fsrsState);
    expect(card.stability).toBe(reviewedCardFields.stability);
    expect(card.difficulty).toBe(reviewedCardFields.difficulty);
    expect(card.elapsed_days).toBe(reviewedCardFields.elapsedDays);
    expect(card.scheduled_days).toBe(reviewedCardFields.scheduledDays);
    expect(card.reps).toBe(reviewedCardFields.reps);
    expect(card.lapses).toBe(reviewedCardFields.lapses);
    expect(card.learning_steps).toBe(reviewedCardFields.learningSteps);
    expect(card.due).toEqual(new Date(reviewedCardFields.due));
    expect(card.last_review).toEqual(new Date(reviewedCardFields.lastReview!));
  });

  it("D1b — handles lastReview: null correctly", () => {
    const card = toFSRSCard(newCardFields);
    expect(card.last_review).toBeUndefined();
  });
});

// ─── D2: fromFSRSCard ────────────────────────────────────────────────────────

describe("fromFSRSCard", () => {
  it("D2a — converts FSRS card back to DB fields correctly", () => {
    const fsrsCard = toFSRSCard(reviewedCardFields);
    const dbFields = fromFSRSCard(fsrsCard);

    expect(dbFields.fsrsState).toBe(reviewedCardFields.fsrsState);
    expect(dbFields.stability).toBe(reviewedCardFields.stability);
    expect(dbFields.difficulty).toBe(reviewedCardFields.difficulty);
    expect(dbFields.elapsedDays).toBe(reviewedCardFields.elapsedDays);
    expect(dbFields.scheduledDays).toBe(reviewedCardFields.scheduledDays);
    expect(dbFields.reps).toBe(reviewedCardFields.reps);
    expect(dbFields.lapses).toBe(reviewedCardFields.lapses);
    expect(dbFields.learningSteps).toBe(reviewedCardFields.learningSteps);
  });

  it("D2b — roundtrip: toFSRSCard → fromFSRSCard produces identical fields", () => {
    const fsrsCard = toFSRSCard(reviewedCardFields);
    const backToDb = fromFSRSCard(fsrsCard);

    expect(backToDb.fsrsState).toBe(reviewedCardFields.fsrsState);
    expect(backToDb.stability).toBe(reviewedCardFields.stability);
    expect(backToDb.difficulty).toBe(reviewedCardFields.difficulty);
    expect(backToDb.elapsedDays).toBe(reviewedCardFields.elapsedDays);
    expect(backToDb.scheduledDays).toBe(reviewedCardFields.scheduledDays);
    expect(backToDb.reps).toBe(reviewedCardFields.reps);
    expect(backToDb.lapses).toBe(reviewedCardFields.lapses);
    expect(backToDb.learningSteps).toBe(reviewedCardFields.learningSteps);
  });
});

// ─── D3: createNewCardFields ─────────────────────────────────────────────────

describe("createNewCardFields", () => {
  it("D3a — returns correct default SRS values", () => {
    const fields = createNewCardFields();

    expect(fields.fsrsState).toBe(0);    // New
    expect(fields.stability).toBe(0);
    expect(fields.difficulty).toBe(0);
    expect(fields.elapsedDays).toBe(0);
    expect(fields.scheduledDays).toBe(0);
    expect(fields.reps).toBe(0);
    expect(fields.lapses).toBe(0);
    expect(fields.learningSteps).toBe(0);
    expect(fields.lastReview).toBeNull();
  });

  it("D3b — due date is close to now (within 5 seconds)", () => {
    const before = Date.now();
    const fields = createNewCardFields();
    const after = Date.now();

    const due = new Date(fields.due).getTime();
    expect(due).toBeGreaterThanOrEqual(before - 1000);
    expect(due).toBeLessThanOrEqual(after + 1000);
  });
});

// ─── D4: calculateNextReview ─────────────────────────────────────────────────

describe("calculateNextReview", () => {
  const now = new Date("2024-06-01T10:00:00Z");

  it("D4a — Rating.Again: card stays in learning, due soon", () => {
    const result = calculateNextReview(newCardFields, Rating.Again, now);

    // Again on a new card — should be due soon (minutes not days)
    const dueMs = result.card.due.getTime() - now.getTime();
    const dueMinutes = dueMs / 1000 / 60;
    expect(dueMinutes).toBeLessThan(60); // Due within an hour
  });

  it("D4b — Rating.Good: card advances, reps increases", () => {
    const result = calculateNextReview(newCardFields, Rating.Good, now);

    expect(result.card.reps).toBeGreaterThan(newCardFields.reps);
    expect(result.card.due.getTime()).toBeGreaterThan(now.getTime());
  });

  it("D4c — Rating.Easy: scheduledDays greater than Rating.Good", () => {
    const resultGood = calculateNextReview(newCardFields, Rating.Good, now);
    const resultEasy = calculateNextReview(newCardFields, Rating.Easy, now);

    expect(resultEasy.card.due.getTime()).toBeGreaterThanOrEqual(
      resultGood.card.due.getTime()
    );
  });

  it("D4d — lastReview is set to now after review", () => {
    const result = calculateNextReview(newCardFields, Rating.Good, now);

    expect(result.card.lastReview).toBeDefined();
    expect(result.card.lastReview).not.toBeNull();
    const lastReview = new Date(result.card.lastReview!).getTime();
    expect(lastReview).toBe(now.getTime());
  });

  it("D4e — returns a log entry", () => {
    const result = calculateNextReview(newCardFields, Rating.Good, now);
    expect(result.log).toBeDefined();
    expect(result.log.rating).toBe(Rating.Good);
  });
});

// ─── D5: getSingleIntervalLabel ──────────────────────────────────────────────

describe("getSingleIntervalLabel", () => {
  it("D5a — returns 'now' for overdue card (due in the past)", () => {
    const now = new Date();
    const overdue = toFSRSCard({ ...newCardFields, due: new Date(Date.now() - 60000) });
    expect(getSingleIntervalLabel(overdue, now)).toBe("now");
  });

  it("D5b — returns 'Xm' for minute-range intervals", () => {
    const now = new Date();
    // Card due in 5 minutes
    const card = toFSRSCard({ ...newCardFields, due: new Date(now.getTime() + 5 * 60 * 1000) });
    const label = getSingleIntervalLabel(card, now);
    expect(label).toMatch(/^\d+m$/);
  });

  it("D5c — returns 'Xh' for hour-range intervals", () => {
    const now = new Date();
    // Card due in 3 hours
    const card = toFSRSCard({ ...newCardFields, due: new Date(now.getTime() + 3 * 60 * 60 * 1000) });
    const label = getSingleIntervalLabel(card, now);
    expect(label).toMatch(/^\d+h$/);
  });

  it("D5d — returns 'Xd' for day-range intervals (scheduledDays < 30)", () => {
    const now = new Date();
    const card = toFSRSCard({
      ...newCardFields,
      scheduledDays: 7,
      due: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    });
    const label = getSingleIntervalLabel(card, now);
    expect(label).toMatch(/^\d+d$/);
  });

  it("D5f — fallback path: scheduledDays=0 and due in 2 days → returns 'Xd'", () => {
    const now = new Date();
    // scheduledDays=0 but due in 48 hours — hits the fallback branch (lines 116-121)
    const card = toFSRSCard({
      ...newCardFields,
      scheduledDays: 0, // important: must be 0 to hit fallback
      due: new Date(now.getTime() + 48 * 60 * 60 * 1000),
    });
    const label = getSingleIntervalLabel(card, now);
    expect(label).toMatch(/^\d+d$/);
  });

  it("D5g — fallback path: scheduledDays=0 and due in 35 days → returns 'Xmo'", () => {
    const now = new Date();
    const card = toFSRSCard({
      ...newCardFields,
      scheduledDays: 0, // fallback branch
      due: new Date(now.getTime() + 35 * 24 * 60 * 60 * 1000),
    });
    const label = getSingleIntervalLabel(card, now);
    expect(label).toMatch(/^\d+mo$/);
  });
});

// ─── D6: getIntervalLabel ────────────────────────────────────────────────────

describe("getIntervalLabel", () => {
  it("D6a — result matches direct f.repeat() + getSingleIntervalLabel calculation", () => {
    const now = new Date("2024-06-01T10:00:00Z");
    const fields = reviewedCardFields;

    // Manual calculation
    const fsrsCard = toFSRSCard(fields);
    const repeatResults = f.repeat(fsrsCard, now);
    const expected = getSingleIntervalLabel(repeatResults[Rating.Good].card, now);

    // Via getIntervalLabel
    const result = getIntervalLabel(Rating.Good, fields, now);

    expect(result).toBe(expected);
  });
});

// ─── D7: getAllIntervalLabels ────────────────────────────────────────────────

describe("getAllIntervalLabels", () => {
  it("D7a — returns labels for all 4 ratings (Again, Hard, Good, Easy)", () => {
    const now = new Date("2024-06-01T10:00:00Z");
    const labels = getAllIntervalLabels(reviewedCardFields, now);

    expect(labels[Rating.Again]).toBeTruthy();
    expect(labels[Rating.Hard]).toBeTruthy();
    expect(labels[Rating.Good]).toBeTruthy();
    expect(labels[Rating.Easy]).toBeTruthy();
  });

  it("D7b — all labels are non-empty strings", () => {
    const now = new Date("2024-06-01T10:00:00Z");
    const labels = getAllIntervalLabels(reviewedCardFields, now);

    Object.values(labels).forEach((label) => {
      expect(typeof label).toBe("string");
      expect(label.length).toBeGreaterThan(0);
    });
  });

  it("D7c — Easy interval >= Good interval >= Hard interval (general ordering)", () => {
    const now = new Date("2024-06-01T10:00:00Z");
    const fsrsCard = toFSRSCard(reviewedCardFields);
    const results = f.repeat(fsrsCard, now);

    const hardDue = results[Rating.Hard].card.due.getTime();
    const goodDue = results[Rating.Good].card.due.getTime();
    const easyDue = results[Rating.Easy].card.due.getTime();

    expect(goodDue).toBeGreaterThanOrEqual(hardDue);
    expect(easyDue).toBeGreaterThanOrEqual(goodDue);
  });
});
