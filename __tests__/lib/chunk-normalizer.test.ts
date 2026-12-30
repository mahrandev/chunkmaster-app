import { describe, expect, it } from "vitest";
import {
  isSpecializedBookCategory,
  normalizeChunkKey,
  splitLegacyBilingualMeaning,
} from "@/lib/chunk-normalizer";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";

describe("normalizeChunkKey", () => {
  it("folds case, trims whitespace, and collapses internal spaces", () => {
    expect(normalizeChunkKey("  Agree  ")).toBe("agree");
    expect(normalizeChunkKey("  On   the   OTHER   hand  ")).toBe("on the other hand");
  });

  it("normalizes curly quotes and apostrophes", () => {
    expect(normalizeChunkKey("don\u2019t")).toBe("don't");
    expect(normalizeChunkKey("\u2018well\u2013known\u2019")).toBe("well-known");
    expect(normalizeChunkKey("\u201Cbreak a leg\u201D")).toBe("break a leg");
  });

  it("strips leading and trailing punctuation while preserving internal apostrophes and hyphens", () => {
    expect(normalizeChunkKey('"Agree."')).toBe("agree");
    expect(normalizeChunkKey("(up-to-date)!")).toBe("up-to-date");
    expect(normalizeChunkKey("it's...")).toBe("it's");
  });

  it("handles empty or whitespace-only strings safely", () => {
    expect(normalizeChunkKey("")).toBe("");
    expect(normalizeChunkKey("   ...  ")).toBe("");
    expect(normalizeChunkKey(null as unknown as string)).toBe("");
  });
});

describe("splitLegacyBilingualMeaning", () => {
  it("keeps pure English meanings unchanged with null meaningAr", () => {
    expect(
      splitLegacyBilingualMeaning("To have the same opinion as someone.")
    ).toEqual({
      meaningEn: "To have the same opinion as someone.",
      meaningAr: null,
    });
  });

  it("splits legacy 'Arabic — English' combined strings", () => {
    expect(
      splitLegacyBilingualMeaning("يوافق — To have the same opinion.")
    ).toEqual({
      meaningEn: "To have the same opinion.",
      meaningAr: "يوافق",
    });
  });

  it("splits legacy 'English — Arabic' combined strings", () => {
    expect(
      splitLegacyBilingualMeaning("In the meantime — في هذه الأثناء")
    ).toEqual({
      meaningEn: "In the meantime",
      meaningAr: "في هذه الأثناء",
    });
  });

  it("extracts Arabic-only legacy Reader cards cleanly", () => {
    expect(splitLegacyBilingualMeaning("يستكشف")).toEqual({
      meaningEn: "",
      meaningAr: "يستكشف",
    });
  });

  it("prefers explicit meaningAr while still stripping legacy Arabic prefix from combined meaning", () => {
    expect(
      splitLegacyBilingualMeaning(
        "يوافق — To have the same opinion.",
        "يوافق / يتفق"
      )
    ).toEqual({
      meaningEn: "To have the same opinion.",
      meaningAr: "يوافق / يتفق",
    });

    expect(
      splitLegacyBilingualMeaning("To agree with someone.", "يوافق")
    ).toEqual({
      meaningEn: "To agree with someone.",
      meaningAr: "يوافق",
    });
  });
});

describe("isSpecializedBookCategory", () => {
  it("returns true for all 8 pre-specialized career book categories (case-insensitive)", () => {
    for (const book of SPECIALIZED_BOOKS) {
      expect(isSpecializedBookCategory(book.categoryName)).toBe(true);
      expect(isSpecializedBookCategory(`  ${book.categoryName.toUpperCase()}  `)).toBe(true);
    }
  });

  it("returns false for manual categories, Essential Words, and empty values", () => {
    expect(isSpecializedBookCategory(null)).toBe(false);
    expect(isSpecializedBookCategory(undefined)).toBe(false);
    expect(isSpecializedBookCategory("")).toBe(false);
    expect(isSpecializedBookCategory("Legal English")).toBe(false);
    expect(isSpecializedBookCategory("Daily Conversation")).toBe(false);
    expect(isSpecializedBookCategory("General")).toBe(false);
    expect(isSpecializedBookCategory("Journey: 3600 Essential Words - Book 1")).toBe(false);
    expect(isSpecializedBookCategory("Journey: 4000 Essential Words - Book 1")).toBe(false);
    expect(isSpecializedBookCategory("Journey: A1")).toBe(false);
  });
});
