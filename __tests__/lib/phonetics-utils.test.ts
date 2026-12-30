import { describe, expect, it } from "vitest";
import {
  buildPronunciationSummary,
  countWordSyllables,
  estimateIpaPhonemeCount,
} from "@/lib/phonetics-utils";

describe("phonetics-utils", () => {
  it("estimates English syllable counts accurately for single words and phrases", () => {
    expect(countWordSyllables("caching")).toBe(2);
    expect(countWordSyllables("misplace")).toBe(2);
    expect(countWordSyllables("amenities")).toBe(4);
    expect(countWordSyllables("minutes of meeting")).toBe(5);
    expect(countWordSyllables("denial of service")).toBe(6);
    expect(countWordSyllables("essential")).toBe(3);
  });

  it("estimates phoneme counts from IPA strings with stress and diphthongs", () => {
    expect(estimateIpaPhonemeCount("ˈkæʃɪŋ")).toBe(5);
    expect(estimateIpaPhonemeCount("mɪsˈpleɪs")).toBe(7);
    expect(estimateIpaPhonemeCount(undefined)).toBeNull();
    expect(estimateIpaPhonemeCount("   ")).toBeNull();
  });

  it("builds complete pronunciation summary objects", () => {
    expect(buildPronunciationSummary("misplace", "mɪsˈpleɪs")).toEqual({
      syllables: 2,
      phonemes: 7,
      isPhrase: false,
    });
    expect(buildPronunciationSummary("talent acquisition", null)).toEqual({
      syllables: 6,
      phonemes: null,
      isPhrase: true,
    });
  });
});
