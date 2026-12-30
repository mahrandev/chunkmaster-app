import { describe, expect, it } from "vitest";
import {
  CANONICAL_WORD_TYPES,
  formatWordTypeOptionLabel,
  getWordTypeMeta,
  isCanonicalWordType,
  normalizeWordType,
} from "@/lib/word-type";

describe("word-type SSOT", () => {
  it("normalizes all canonical names and dictionary abbreviations", () => {
    expect(normalizeWordType("Noun")).toBe("Noun");
    expect(normalizeWordType("n.")).toBe("Noun");
    expect(normalizeWordType("n")).toBe("Noun");
    expect(normalizeWordType("Verb")).toBe("Verb");
    expect(normalizeWordType("v.")).toBe("Verb");
    expect(normalizeWordType("Adjective")).toBe("Adjective");
    expect(normalizeWordType("adj.")).toBe("Adjective");
    expect(normalizeWordType("Adverb")).toBe("Adverb");
    expect(normalizeWordType("adv.")).toBe("Adverb");
    expect(normalizeWordType("Phrasal Verb")).toBe("Phrasal Verb");
    expect(normalizeWordType("phr. v.")).toBe("Phrasal Verb");
    expect(normalizeWordType("Idiom")).toBe("Idiom");
    expect(normalizeWordType("Phrase")).toBe("Phrase");
    expect(normalizeWordType("phr.")).toBe("Phrase");
    expect(normalizeWordType("Preposition")).toBe("Preposition");
    expect(normalizeWordType("prep.")).toBe("Preposition");
    expect(normalizeWordType("Conjunction")).toBe("Conjunction");
    expect(normalizeWordType("conj.")).toBe("Conjunction");
    expect(normalizeWordType("Pronoun")).toBe("Pronoun");
    expect(normalizeWordType("pron.")).toBe("Pronoun");
    expect(normalizeWordType("Interjection")).toBe("Interjection");
    expect(normalizeWordType("interj.")).toBe("Interjection");
    expect(normalizeWordType("Determiner")).toBe("Determiner");
    expect(normalizeWordType("det.")).toBe("Determiner");
  });

  it("maps granular Listening and Shadowing tags to canonical types", () => {
    expect(normalizeWordType("noun phrase")).toBe("Phrase");
    expect(normalizeWordType("verb phrase")).toBe("Phrase");
    expect(normalizeWordType("prepositional phrase")).toBe("Phrase");
    expect(normalizeWordType("collocation")).toBe("Phrase");
    expect(normalizeWordType("time expression")).toBe("Phrase");
    expect(normalizeWordType("discourse marker")).toBe("Phrase");
    expect(normalizeWordType("polite request")).toBe("Phrase");
    expect(normalizeWordType("phrasal verb")).toBe("Phrasal Verb");
    expect(normalizeWordType("quantifier")).toBe("Determiner");
    expect(normalizeWordType("comparative")).toBe("Adjective");
  });

  it("returns N/A and null meta for empty, generic, or unknown values", () => {
    for (const raw of ["", null, undefined, "N/A", "Word", "other", "unknown", "foo"]) {
      expect(normalizeWordType(raw)).toBe("N/A");
      expect(getWordTypeMeta(raw)).toBeNull();
      expect(isCanonicalWordType(raw)).toBe(false);
    }
  });

  it("provides short badge labels, bilingual tooltips, and dropdown option labels for all 12 types", () => {
    expect(CANONICAL_WORD_TYPES).toHaveLength(12);
    for (const type of CANONICAL_WORD_TYPES) {
      expect(isCanonicalWordType(type)).toBe(true);
      const meta = getWordTypeMeta(type);
      expect(meta).not.toBeNull();
      expect(meta?.short.length).toBeGreaterThan(0);
      expect(meta?.labelEn).toBe(type);
      expect(meta?.labelAr.length).toBeGreaterThan(0);
      expect(formatWordTypeOptionLabel(type, false)).toContain(meta!.short);
      expect(formatWordTypeOptionLabel(type, true)).toContain(meta!.labelAr);
    }
  });
});
