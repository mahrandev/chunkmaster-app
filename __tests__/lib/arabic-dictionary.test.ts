import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import essentialWordsArRaw from "@/data/essential-words-ar.json";
import all4000WordsRaw from "@/data/4000-essential-words.json";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import { findWordDetails, searchDictionaryEntries } from "@/lib/dictionary-data";
import { getEssentialMainWords } from "@/lib/vocabulary-server";
import type { EssentialWord, SpecializedWordEntry } from "@/types";

const ARABIC_SCRIPT_REGEX = /[\u0600-\u06FF]/;
const PLACEHOLDER_REGEX = /\b(todo|tbd|n\/a|null|undefined|placeholder|unknown)\b|\?\?\?/i;

const GSC_PRIORITY_TERMS = [
  "fiery",
  "caching",
  "reserve a table",
  "opening remarks",
  "minutes of the meeting",
  "amenities",
  "misplace",
  "complimentary drink",
  "denial of service",
  "talent acquisition",
  "nosql",
  "serverless",
  "pathology lab",
  "admissions office",
  "refund policy",
  "retention rate",
  "user story",
  "raw materials",
  "house specialty",
] as const;

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("Arabic dictionary coverage & bundle guardrails", () => {
  it("resolves valid Arabic meanings for all 19 GSC priority terms via findWordDetails", () => {
    for (const term of GSC_PRIORITY_TERMS) {
      const details = findWordDetails(term);
      expect(details, `Missing dictionary details for "${term}"`).not.toBeNull();
      expect(details?.meaningAr, `Missing meaningAr for "${term}"`).toBeTruthy();
      expect(details?.meaningAr).toMatch(ARABIC_SCRIPT_REGEX);
      expect(details?.meaningAr).not.toMatch(PLACEHOLDER_REGEX);
    }
  });

  it("populates valid Arabic meanings for all 3,600 main Essential Words and all 1,600 Specialized Track terms", () => {
    const essentialMain = (all4000WordsRaw as EssentialWord[]).filter(
      (entry) => entry.type === "main"
    );
    const arMap = essentialWordsArRaw as Record<string, string>;

    expect(essentialMain).toHaveLength(3600);
    for (const entry of essentialMain) {
      const ar = arMap[entry.id];
      expect(ar, `Missing essential Arabic entry for ${entry.id} (${entry.word})`).toBeTruthy();
      expect(ar).toMatch(ARABIC_SCRIPT_REGEX);
      expect(ar).not.toMatch(PLACEHOLDER_REGEX);
    }

    const loadedWords = getEssentialMainWords();
    expect(loadedWords).toHaveLength(3600);
    expect(loadedWords.every((w) => w.meaningAr && ARABIC_SCRIPT_REGEX.test(w.meaningAr))).toBe(
      true
    );

    const specializedFileByCode: Record<string, string> = {
      Tourism_Book: "tourism-words.json",
      Business_Book: "business-words.json",
      Tech_Book: "tech-words.json",
      Medicine_Book: "medicine-words.json",
      Academic_Book: "academic-words.json",
      Customer_Book: "customer-words.json",
      Legal_Book: "legal-words.json",
      Conversational_Book: "conversational-words.json",
    };

    for (const book of SPECIALIZED_BOOKS) {
      const filename = specializedFileByCode[book.levelCode];
      const filePath = join(process.cwd(), "src", "data", filename);
      expect(existsSync(filePath)).toBe(true);
      const entries = (
        JSON.parse(readFileSync(filePath, "utf8")) as SpecializedWordEntry[]
      ).filter((item) => item.type === "main");
      expect(entries).toHaveLength(200);
      for (const entry of entries) {
        expect(entry.meaning_ar, `Missing meaning_ar on ${filename}:${entry.id}`).toBeTruthy();
        expect(entry.meaning_ar).toMatch(ARABIC_SCRIPT_REGEX);
        expect(entry.meaning_ar).not.toMatch(PLACEHOLDER_REGEX);
      }
    }

    const searchRes = searchDictionaryEntries("caching", 5);
    expect(searchRes.length).toBeGreaterThan(0);
    expect(searchRes[0]?.meaningAr).toMatch(ARABIC_SCRIPT_REGEX);
  });

  it("never imports dictionary-data or essential-words-ar.json in any 'use client' module", () => {
    const srcFiles = collectSourceFiles(join(process.cwd(), "src"));
    for (const filePath of srcFiles) {
      const source = readFileSync(filePath, "utf8");
      const firstLine = source.trimStart();
      if (firstLine.startsWith('"use client"') || firstLine.startsWith("'use client'")) {
        expect(source, `${filePath} imports dictionary-data`).not.toContain(
          "@/lib/dictionary-data"
        );
        expect(source, `${filePath} imports essential-words-ar`).not.toContain(
          "essential-words-ar.json"
        );
      }
    }
  });
});
