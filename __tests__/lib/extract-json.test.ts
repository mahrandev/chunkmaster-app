import { describe, it, expect } from "vitest";
import { extractJsonFromText } from "@/lib/extract-json";

describe("extractJsonFromText", () => {
  it("parses clean JSON directly", () => {
    const raw = '{"translationAr": "يستخدم", "meaning": "use"}';
    const result = extractJsonFromText(raw);
    expect(result).toEqual({ translationAr: "يستخدم", meaning: "use" });
  });

  it("extracts JSON wrapped in markdown code blocks", () => {
    const raw = '```json\n{"translationAr": "يستخدم", "meaning": "use"}\n```';
    const result = extractJsonFromText(raw);
    expect(result).toEqual({ translationAr: "يستخدم", meaning: "use" });
  });

  it("extracts JSON wrapped in code blocks without language tag", () => {
    const raw = '```\n{"translationAr": "يستخدم", "meaning": "use"}\n```';
    const result = extractJsonFromText(raw);
    expect(result).toEqual({ translationAr: "يستخدم", meaning: "use" });
  });

  it("extracts JSON wrapped in text before and after", () => {
    const raw = 'Here is the translation response:\n{"translationAr": "يستخدم", "meaning": "use"}\nHope this helps!';
    const result = extractJsonFromText(raw);
    expect(result).toEqual({ translationAr: "يستخدم", meaning: "use" });
  });

  it("handles empty or invalid inputs by returning null if too short", () => {
    expect(extractJsonFromText("")).toBeNull();
    expect(extractJsonFromText("short text")).toBeNull();
  });

  it("extracts key-values using fuzzy line-by-line recovery on non-JSON text", () => {
    const raw = `
      - translationAr: يستخدم
      - meaning = use
      - phonetic/ipa: /ju:z/
      - partOfSpeech: verb
      - sample_sentence: I use this product.
    `;
    const result = extractJsonFromText(raw);
    expect(result).toEqual({
      translationAr: "يستخدم",
      meaning: "use",
      ipa: "/ju:z/",
      wordType: "verb",
      example: "I use this product."
    });
  });

  it("extracts Arabic translation even with Arabic key", () => {
    const raw = `
      الترجمة: يستخدم اللفظ
      english: use
    `;
    const result = extractJsonFromText(raw);
    expect(result).toEqual({
      translationAr: "يستخدم اللفظ",
      meaning: "use"
    });
  });

  it("converts string representations of null, true, and false to actual primitives", () => {
    const raw = `
      translationAr: يستخدم
      meaning: use
      ipa: null
    `;
    const result = extractJsonFromText(raw);
    expect(result).toEqual({
      translationAr: "يستخدم",
      meaning: "use",
      ipa: null
    });
  });
});
