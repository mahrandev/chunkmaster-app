import { describe, it, expect, vi, beforeEach } from "vitest";
import { normalizeAIResponse } from "@/lib/ai-normalizer";

describe("AI Normalizer Utility", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("Type Safety & Graceful Degradation", () => {
    it("handles non-object inputs gracefully and returns an empty object", () => {
      const consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

      expect(normalizeAIResponse(null, "explain")).toEqual({});
      expect(normalizeAIResponse(undefined, "generate")).toEqual({});
      expect(normalizeAIResponse("just a string", "translate")).toEqual({});
      expect(normalizeAIResponse(12345, "explain")).toEqual({});
      expect(normalizeAIResponse([], "generate")).toEqual({});

      expect(consoleWarnSpy).toHaveBeenCalledTimes(5);
    });
  });

  describe("Explain Route Normalization", () => {
    it("preserves correct 'explanation' key if present", () => {
      const input = { explanation: "This is a correct explanation." };
      const result = normalizeAIResponse(input, "explain");
      expect(result).toEqual({ explanation: "This is a correct explanation." });
    });

    it("maps standard alternative keys in order of precedence", () => {
      const input1 = { content: "Content text" };
      expect(normalizeAIResponse(input1, "explain")).toEqual({
        content: "Content text",
        explanation: "Content text",
      });

      const input2 = { text: "Text field", result: "Result field" };
      expect(normalizeAIResponse(input2, "explain")).toEqual({
        text: "Text field",
        result: "Result field",
        explanation: "Text field", // 'text' precedes 'result'
      });
    });

    it("maps arbitrary long strings if standard fallbacks are missing", () => {
      const input = { arbitraryField: "This is an arbitrary explanation text that is long enough." };
      expect(normalizeAIResponse(input, "explain")).toEqual({
        arbitraryField: "This is an arbitrary explanation text that is long enough.",
        explanation: "This is an arbitrary explanation text that is long enough.",
      });
    });

    it("does not map arbitrary strings if they are too short", () => {
      const consoleWarnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
      const input = { shorty: "short" };
      const result = normalizeAIResponse(input, "explain");
      
      expect(result.explanation).toBeUndefined();
      expect(consoleWarnSpy).toHaveBeenCalled();
    });
  });

  describe("Generate Route Normalization", () => {
    it("preserves original keys", () => {
      const input = {
        meaning: "To agree",
        ipa: "/əˈɡriː/",
        example: "They agree on terms.",
        wordType: "Verb",
        conclusions: "A simple note.",
      };
      const result = normalizeAIResponse(input, "generate");
      expect(result).toEqual(input);
    });

    it("maps alternate keys to their standard names", () => {
      const input = {
        definition: "To agree",
        phonetic: "/əˈɡriː/",
        sentence: "They agree on terms.",
        type: "Verb",
        mnemonic: "A simple note.",
      };
      const result = normalizeAIResponse(input, "generate");
      expect(result.meaning).toBe("To agree");
      expect(result.ipa).toBe("/əˈɡriː/");
      expect(result.example).toBe("They agree on terms.");
      expect(result.wordType).toBe("Verb");
      expect(result.conclusions).toBe("A simple note.");
    });

    it("enforces Priority Rule: original key takes precedence over fallback key", () => {
      const input = {
        meaning: "Original Meaning",
        definition: "Fallback Definition",
        meaningAr: "معنى أصلي",
        meaning_ar: "معنى بديل",
        ipa: "Original IPA",
        pronunciation: "Fallback Pronunciation",
      };
      const result = normalizeAIResponse(input, "generate");
      expect(result.meaning).toBe("Original Meaning");
      expect(result.meaningAr).toBe("معنى أصلي");
      expect(result.ipa).toBe("Original IPA");
    });

    it("maps meaningAr fallback keys", () => {
      const input = {
        meaning_ar: "يوافق",
        definition: "To agree",
      };
      const result = normalizeAIResponse(input, "generate");
      expect(result.meaningAr).toBe("يوافق");
      expect(result.meaning).toBe("To agree");
    });
  });

  describe("Translate Route Normalization", () => {
    it("maps translation alternate keys", () => {
      const input = {
        translation_ar: "موافق",
        definition: "To agree",
        pronunciation: "/əˈɡriː/",
        partOfSpeech: "Verb",
        sentence: "They agree on terms.",
      };
      const result = normalizeAIResponse(input, "translate");
      expect(result.translationAr).toBe("موافق");
      expect(result.meaning).toBe("To agree");
      expect(result.ipa).toBe("/əˈɡriː/");
      expect(result.wordType).toBe("Verb");
      expect(result.example).toBe("They agree on terms.");
    });

    it("enforces Priority Rule for translation keys", () => {
      const input = {
        translationAr: "الأصلية",
        translation: "الاحتياطية",
      };
      const result = normalizeAIResponse(input, "translate");
      expect(result.translationAr).toBe("الأصلية");
    });
  });
});
