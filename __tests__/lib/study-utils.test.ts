import { describe, expect, it } from "vitest";
import {
  assignCardReviewModes,
  buildProgressiveHint,
  computeSpellingDiff,
  formatSessionDuration,
  maskChunkInExample,
  maskChunkInText,
  normalizeSpellingAnswer,
  resolveStudyConfig,
} from "@/lib/study-utils";

describe("study-utils", () => {
  it("masks target chunk case-insensitively in example sentences and meanings", () => {
    expect(
      maskChunkInExample("She showed great Tenacity under pressure.", "tenacity")
    ).toBe("She showed great [ _____ ] under pressure.");

    expect(
      maskChunkInText("A perception of a situation is a way of thinking about it.", "perception")
    ).toBe("A [ _____ ] of a situation is a way of thinking about it.");

    expect(
      maskChunkInText("To agree is to have the same opinion.", "agree")
    ).toBe("To [ _____ ] is to have the same opinion.");

    expect(
      maskChunkInText("Multiple perceptions agreed on arriving early.", "perception")
    ).toBe("Multiple [ _____ ] agreed on arriving early.");

    expect(
      maskChunkInExample("Let's figure out the solution together.", "figure out")
    ).toBe("Let's [ _____ ] the solution together.");
  });

  it("normalizes whitespace and curly apostrophes in spelling checks", () => {
    expect(normalizeSpellingAnswer("  don’t   give  up  ")).toBe("don't give up");
  });

  it("builds progressive letter hints across two reveal levels", () => {
    expect(buildProgressiveHint("focus", 1)).toBe("f _ _ _ _ (5)");
    expect(buildProgressiveHint("focus", 2)).toBe("f o _ u s (5)");
  });

  it("computes character alignment diff accurately", () => {
    const diff = computeSpellingDiff("focuz", "focus");
    expect(diff).toEqual([
      { char: "f", matched: true },
      { char: "o", matched: true },
      { char: "c", matched: true },
      { char: "u", matched: true },
      { char: "s", matched: false },
    ]);
  });

  it("formats elapsed seconds into mm:ss", () => {
    expect(formatSessionDuration(0)).toBe("0:00");
    expect(formatSessionDuration(65)).toBe("1:05");
    expect(formatSessionDuration(605)).toBe("10:05");
  });

  it("migrates legacy study configs into Review Method with due as default mode", () => {
    expect(
      resolveStudyConfig({
        category: "Legal English",
        wordType: "Verb",
        mode: "all",
        practiceMode: "writing",
        sessionLimit: 50,
      })
    ).toEqual({
      category: "Legal English",
      wordType: "All",
      mode: "due",
      reviewMethod: "dictation",
      sessionLimit: 50,
    });

    expect(
      resolveStudyConfig({
        cardDirection: "reverse",
        practiceMode: "flashcard",
      })
    ).toMatchObject({
      mode: "due",
      reviewMethod: "meaning_to_word",
      sessionLimit: 20,
    });

    expect(
      resolveStudyConfig({
        reviewMethod: "mix",
        sessionLimit: 0,
      })
    ).toMatchObject({
      mode: "due",
      reviewMethod: "mix",
      sessionLimit: 0,
    });
  });

  it("assigns balanced modes across session cards in mix mode", () => {
    const ids = ["c1", "c2", "c3", "c4", "c5", "c6"];
    const assigned = assignCardReviewModes(ids, "mix", () => 0.42);
    const values = Object.values(assigned);
    expect(values.filter((m) => m === "flashcard")).toHaveLength(2);
    expect(values.filter((m) => m === "dictation")).toHaveLength(2);
    expect(values.filter((m) => m === "meaning_to_word")).toHaveLength(2);

    const single = assignCardReviewModes(["c1", "c2"], "meaning_to_word");
    expect(single).toEqual({ c1: "meaning_to_word", c2: "meaning_to_word" });
  });
});
