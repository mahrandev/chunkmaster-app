import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { GET as searchVocabulary } from "@/app/api/vocabulary/search/route";
import { getJourneyPrimaryCategory } from "@/lib/journey-tracks";
import { getEssentialUnitWords } from "@/lib/vocabulary-server";
import { isCanonicalWordType } from "@/lib/word-type";
import {
  buildVocabUnitQuiz,
  formatVocabCardMeaning,
  getVocabUnitCategory,
} from "@/lib/vocabulary-quiz";
import type { EssentialMainWord } from "@/types/vocabulary";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function collectSourceFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }

  return files;
}

describe("Vocabulary course unit loading, search API, quiz builder, and bundle hygiene", () => {
  it("loads 20 main words (no extra) across all 6 books × 30 units = 180 units (3,600 total) with clean required fields", () => {
    let totalWords = 0;

    for (let book = 1; book <= 6; book += 1) {
      for (let unit = 1; unit <= 30; unit += 1) {
        const words = getEssentialUnitWords(book, unit);
        expect(words, `Book ${book} Unit ${unit}`).toHaveLength(20);
        totalWords += words.length;

        for (const entry of words) {
          expect(entry.type).toBe("main");
          expect(entry.type).not.toBe("extra");
          expect(entry.book).toBe(book);
          expect(entry.unit).toBe(unit);
          expect(typeof entry.word).toBe("string");
          expect(entry.word.length).toBeGreaterThan(0);
          expect(typeof entry.meaning_clean).toBe("string");
          expect(entry.meaning_clean.length).toBeGreaterThan(0);
          expect(typeof entry.example_clean).toBe("string");
          expect(entry.example_clean.length).toBeGreaterThan(0);
          expect(
            isCanonicalWordType(entry.wordType),
            `Book ${book} Unit ${unit} word "${entry.word}" has invalid wordType "${String(entry.wordType)}"`
          ).toBe(true);
          if (book === 1 && unit === 1) {
            expect(typeof entry.ipa).toBe("string");
            expect((entry.ipa ?? "").length).toBeGreaterThan(0);
          }
        }
      }
    }

    expect(totalWords).toBe(3600);
  });

  it("GET /api/vocabulary/search returns [] under 2 chars and matching main results up to 25", async () => {
    const shortRes = await searchVocabulary(
      new NextRequest("http://localhost:3000/api/vocabulary/search?q=a")
    );
    expect(shortRes.status).toBe(200);
    expect(await shortRes.json()).toEqual({ results: [] });

    const agreeRes = await searchVocabulary(
      new NextRequest("http://localhost:3000/api/vocabulary/search?q=agree")
    );
    expect(agreeRes.status).toBe(200);
    const agreeJson = (await agreeRes.json()) as {
      results: Array<{
        id: string;
        word: string;
        book: number;
        unit: number;
        level: string;
        meaningEn: string;
        meaningAr: string | null;
        example: string;
      }>;
    };

    expect(agreeJson.results.length).toBeGreaterThanOrEqual(1);
    expect(agreeJson.results.length).toBeLessThanOrEqual(25);

    const exact = agreeJson.results.find((item) => item.word === "agree");
    expect(exact).toBeDefined();
    expect(exact).toMatchObject({
      word: "agree",
      book: 1,
      unit: 1,
      level: "A1",
    });
    expect(typeof exact?.id).toBe("string");
    expect(typeof exact?.meaningEn).toBe("string");
    expect(exact?.meaningEn.length).toBeGreaterThan(0);
    expect("meaningAr" in exact!).toBe(true);
    expect(typeof exact?.example).toBe("string");
    expect(exact?.example.length).toBeGreaterThan(0);

    const broadRes = await searchVocabulary(
      new NextRequest("http://localhost:3000/api/vocabulary/search?q=in")
    );
    const broadJson = (await broadRes.json()) as { results: unknown[] };
    expect(broadRes.status).toBe(200);
    expect(broadJson.results.length).toBeLessThanOrEqual(25);
  });

  it("buildVocabUnitQuiz generates 5 non-leaking MCQs (3 fill-blank + 2 definition-match)", () => {
    const words = getEssentialUnitWords(1, 1);
    const quiz = buildVocabUnitQuiz(words);

    expect(quiz).toHaveLength(5);

    const fillBlankQuestions = quiz.filter((q) => q.kind === "fill_blank");
    const definitionQuestions = quiz.filter((q) => q.kind === "definition_match");
    expect(fillBlankQuestions).toHaveLength(3);
    expect(definitionQuestions).toHaveLength(2);

    for (const question of quiz) {
      expect(question.options).toHaveLength(4);
      expect(new Set(question.options).size).toBe(4);
      expect(Number.isInteger(question.correctIndex)).toBe(true);
      expect(question.correctIndex).toBeGreaterThanOrEqual(0);
      expect(question.correctIndex).toBeLessThan(4);

      const targetWord = question.options[question.correctIndex];
      const leakRegex = new RegExp(`\\b${escapeRegExp(targetWord)}\\b`, "i");
      expect(leakRegex.test(question.questionEn)).toBe(false);
    }

    for (const fillQ of fillBlankQuestions) {
      expect(fillQ.questionEn).toContain("[ _____ ]");
    }
  });

  it("buildVocabUnitQuiz uses entry.meaningAr when provided even if entry.meaning_ar is undefined", () => {
    const entries: EssentialMainWord[] = [
      {
        id: "b1-u1-w1",
        book: 1,
        unit: 1,
        word: "agree",
        ipa: "əˈɡriː",
        type: "main",
        meaning_clean: "To have the same opinion as someone else.",
        meaning_ar: undefined,
        meaningAr: "يوافق / يتفق",
        example_clean: "We agree that the plan is ready.",
      },
      {
        id: "b1-u1-w2",
        book: 1,
        unit: 1,
        word: "arrive",
        ipa: "əˈraɪv",
        type: "main",
        meaning_clean: "To reach a place after a trip.",
        meaning_ar: undefined,
        meaningAr: "يصل",
        example_clean: "They will arrive at noon.",
      },
      {
        id: "b1-u1-w3",
        book: 1,
        unit: 1,
        word: "attack",
        ipa: "əˈtæk",
        type: "main",
        meaning_clean: "To try to hurt or fight someone.",
        meaning_ar: undefined,
        meaningAr: "يهاجم",
        example_clean: "The guard saw the wolf attack the fence.",
      },
      {
        id: "b1-u1-w4",
        book: 1,
        unit: 1,
        word: "bottom",
        ipa: "ˈbɑːtəm",
        type: "main",
        meaning_clean: "The lowest part of something.",
        meaning_ar: undefined,
        meaningAr: "قاع / أسفل",
        example_clean: "The coin sank to the bottom of the pool.",
      },
      {
        id: "b1-u1-w5",
        book: 1,
        unit: 1,
        word: "clever",
        ipa: "ˈklevər",
        type: "main",
        meaning_clean: "Able to learn and solve problems quickly.",
        meaning_ar: undefined,
        meaningAr: "ذكي / بارع",
        example_clean: "She found a clever way to fix the lock.",
      },
      {
        id: "b1-u1-w6",
        book: 1,
        unit: 1,
        word: "cruel",
        ipa: "ˈkruːəl",
        type: "main",
        meaning_clean: "Causing pain on purpose without caring.",
        meaning_ar: undefined,
        meaningAr: "قاسٍ",
        example_clean: "It is cruel to tease a scared animal.",
      },
    ];

    const quiz = buildVocabUnitQuiz(entries);
    expect(quiz).toHaveLength(5);

    for (const question of quiz) {
      const targetWord = question.options[question.correctIndex];
      const matched = entries.find((item) => item.word === targetWord);
      expect(matched).toBeDefined();
      expect(question.explanationAr).toBe(
        `${matched!.word} — ${matched!.meaningAr}`
      );
    }
  });

  it("keeps vocab card meaning purely English without concatenating Arabic", () => {
    expect(
      formatVocabCardMeaning("To agree is to share an opinion.", "يوافق / يتفق")
    ).toBe("To agree is to share an opinion.");

    const nullFallback = formatVocabCardMeaning("To agree is to share an opinion.", null);
    expect(nullFallback).toBe("To agree is to share an opinion.");
    expect(nullFallback).not.toContain("undefined");

    const undefinedFallback = formatVocabCardMeaning(
      "To agree is to share an opinion.",
      undefined
    );
    expect(undefinedFallback).toBe("To agree is to share an opinion.");
    expect(undefinedFallback).not.toContain("undefined");

    const blankFallback = formatVocabCardMeaning("To agree is to share an opinion.", "   ");
    expect(blankFallback).toBe("To agree is to share an opinion.");
  });

  it("matches canonical journey category for Essential Books", () => {
    expect(getVocabUnitCategory(1)).toBe(getJourneyPrimaryCategory("4000_Book_1"));
    expect(getVocabUnitCategory(6)).toBe(getJourneyPrimaryCategory("4000_Book_6"));
  });

  it("prevents any 'use client' file from importing 4000-essential-words.json or vocabulary-server", () => {
    const srcRoot = path.join(process.cwd(), "src");
    const sourceFiles = collectSourceFiles(srcRoot);
    const clientFiles = sourceFiles.filter((filePath) => {
      const content = fs.readFileSync(filePath, "utf8").trimStart();
      return content.startsWith('"use client"') || content.startsWith("'use client'");
    });

    expect(clientFiles.length).toBeGreaterThan(0);

    for (const clientFile of clientFiles) {
      const content = fs.readFileSync(clientFile, "utf8");
      const rel = path.relative(process.cwd(), clientFile);
      expect(content, rel).not.toContain("4000-essential-words.json");
      expect(content, rel).not.toContain("vocabulary-server");
    }
  });
});
