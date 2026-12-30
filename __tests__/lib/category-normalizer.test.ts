import { describe, it, expect } from "vitest";
import { normalizeCategory } from "@/lib/category-normalizer";

describe("normalizeCategory", () => {
  it("normalizes all legal/contract/professional variants to Legal English", () => {
    expect(normalizeCategory("Legal & Contracts")).toBe("Legal English");
    expect(normalizeCategory("Legal & Professional")).toBe("Legal English");
    expect(normalizeCategory("Legal English")).toBe("Legal English");
    expect(normalizeCategory("commercial law")).toBe("Legal English");
    expect(normalizeCategory("Contract Law")).toBe("Legal English");
  });

  it("normalizes general, phrasal verbs, and empty/null categories to Daily Conversation", () => {
    expect(normalizeCategory(null)).toBe("Daily Conversation");
    expect(normalizeCategory("")).toBe("Daily Conversation");
    expect(normalizeCategory("Phrasal Verbs")).toBe("Daily Conversation");
    expect(normalizeCategory("General")).toBe("Daily Conversation");
    expect(normalizeCategory("Daily English")).toBe("Daily Conversation");
  });

  it("preserves Journey tracks untouched while normalizing legacy Journey: C1 to Journey: B2", () => {
    expect(normalizeCategory("Journey: 3600 Essential Words - Book 1")).toBe(
      "Journey: 3600 Essential Words - Book 1"
    );
    expect(normalizeCategory("Journey: Legal English")).toBe("Journey: Legal English");
    expect(normalizeCategory("Journey: C1")).toBe("Journey: B2");
    expect(normalizeCategory("journey: c1")).toBe("Journey: B2");
    expect(normalizeCategory("Journey:  C1 ")).toBe("Journey: B2");
  });
});
