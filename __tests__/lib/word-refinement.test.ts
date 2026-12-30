import { describe, expect, it } from "vitest";
import { validateRefinedWordEntry } from "@/lib/word-refinement-validator";

describe("validateRefinedWordEntry", () => {
  it("accepts a clean definition and single sentence containing the target word", () => {
    const res = validateRefinedWordEntry(
      "agree",
      "To share the same opinion or decision with someone else.",
      "Both managers quickly agree on the new budget plan for next year."
    );
    expect(res.valid).toBe(true);
    expect(res.reasons).toEqual([]);
  });

  it("rejects HTML tags or Arabic characters in meaning or example", () => {
    const htmlRes = validateRefinedWordEntry(
      "agree",
      "To share the <b>same</b> opinion with someone.",
      "We both agree on the best solution for the team."
    );
    expect(htmlRes.valid).toBe(false);
    expect(htmlRes.reasons).toContain("meaning_contains_html");

    const arRes = validateRefinedWordEntry(
      "agree",
      "To share the same opinion يوافق.",
      "We both agree on the best solution for the team."
    );
    expect(arRes.valid).toBe(false);
    expect(arRes.reasons).toContain("meaning_contains_arabic");
  });

  it("rejects definitions that leak the target word", () => {
    const res = validateRefinedWordEntry(
      "agree",
      "To agree with another person on a plan.",
      "We always agree before signing the final contract."
    );
    expect(res.valid).toBe(false);
    expect(res.reasons).toContain("meaning_leaks_target_word");
  });

  it("rejects multiple sentences or examples missing the target word", () => {
    const multiRes = validateRefinedWordEntry(
      "agree",
      "To share the same opinion as someone.",
      "We agree on the deadline. It helps everyone stay organized today."
    );
    expect(multiRes.valid).toBe(false);
    expect(multiRes.reasons).toContain("example_multiple_sentences");

    const missingWordRes = validateRefinedWordEntry(
      "agree",
      "To share the same opinion as someone.",
      "Both teams reached a mutual consensus during the afternoon meeting."
    );
    expect(missingWordRes.valid).toBe(false);
    expect(missingWordRes.reasons).toContain("example_missing_target_word_match");
  });

  it("rejects meanings or examples outside allowed word count bounds", () => {
    const shortRes = validateRefinedWordEntry("agree", "To concur.", "We agree right now.");
    expect(shortRes.valid).toBe(false);
    expect(shortRes.reasons.some((r) => r.startsWith("meaning_word_count_out_of_range"))).toBe(true);
    expect(shortRes.reasons.some((r) => r.startsWith("example_word_count_out_of_range"))).toBe(true);
  });
});
