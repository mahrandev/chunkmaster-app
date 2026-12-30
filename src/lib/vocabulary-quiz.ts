import { getJourneyPrimaryCategory } from "@/lib/journey-tracks";
import { maskChunkInText } from "@/lib/study-utils";
import type { EssentialWord } from "@/types";

export interface VocabQuizQuestion {
  id: string;
  kind: "fill_blank" | "definition_match";
  questionEn: string;
  questionAr: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanationEn: string;
  explanationAr: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function maskTargetStrictly(text: string, targetWord: string): string {
  let masked = maskChunkInText(text, targetWord);
  const directRegex = new RegExp(`\\b${escapeRegExp(targetWord.trim())}\\b`, "gi");
  masked = masked.replace(directRegex, "[ _____ ]");
  return masked;
}

function buildOptionsForTarget(
  targetWord: string,
  allWords: readonly EssentialWord[],
  seed: number
): { options: [string, string, string, string]; correctIndex: 0 | 1 | 2 | 3 } {
  const uniquePool: string[] = [];
  const seen = new Set<string>([targetWord.toLowerCase()]);

  for (let offset = 0; offset < allWords.length; offset += 1) {
    const candidate = allWords[(seed + offset) % allWords.length]?.word.trim();
    if (!candidate) continue;
    const lower = candidate.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    uniquePool.push(candidate);
    if (uniquePool.length === 3) break;
  }

  while (uniquePool.length < 3) {
    uniquePool.push(`option-${uniquePool.length + 1}`);
  }

  const correctIndex = (seed % 4) as 0 | 1 | 2 | 3;
  const arranged = [...uniquePool];
  arranged.splice(correctIndex, 0, targetWord);

  return {
    options: [arranged[0], arranged[1], arranged[2], arranged[3]],
    correctIndex,
  };
}

/**
 * Generates 5 deterministic multiple-choice questions (3 fill-in-the-blank +
 * 2 definition-match) for a vocabulary unit without leaking the target word.
 */
export function buildVocabUnitQuiz(
  words: readonly EssentialWord[]
): VocabQuizQuestion[] {
  if (words.length < 4) {
    return [];
  }

  // Prefer words whose example sentence visibly masks cleanly to `[ _____ ]`
  const maskableForBlank = words.filter((w) => {
    const masked = maskTargetStrictly(w.example_clean, w.word);
    return masked.includes("[ _____ ]");
  });

  const blankPool = maskableForBlank.length >= 3 ? maskableForBlank : [...words];
  const step = Math.max(1, Math.floor(blankPool.length / 3));
  const selectedBlankWords: EssentialWord[] = [];
  const usedIds = new Set<string>();

  for (let i = 0; i < 3; i += 1) {
    let candidate = blankPool[(i * step) % blankPool.length];
    if (usedIds.has(candidate.id)) {
      candidate =
        blankPool.find((item) => !usedIds.has(item.id)) ?? candidate;
    }
    usedIds.add(candidate.id);
    selectedBlankWords.push(candidate);
  }

  const remainingForDef = words.filter((w) => !usedIds.has(w.id));
  const defPool = remainingForDef.length >= 2 ? remainingForDef : [...words];
  const defStep = Math.max(1, Math.floor(defPool.length / 2));
  const selectedDefWords: EssentialWord[] = [];

  for (let i = 0; i < 2; i += 1) {
    let candidate = defPool[(i * defStep + 1) % defPool.length];
    if (usedIds.has(candidate.id)) {
      candidate =
        defPool.find((item) => !usedIds.has(item.id)) ?? candidate;
    }
    usedIds.add(candidate.id);
    selectedDefWords.push(candidate);
  }

  const fillQuestions: VocabQuizQuestion[] = selectedBlankWords.map(
    (entry, index) => {
      let maskedExample = maskTargetStrictly(entry.example_clean, entry.word);
      if (!maskedExample.includes("[ _____ ]")) {
        maskedExample = `[ _____ ] — ${maskedExample}`;
      }
      const { options, correctIndex } = buildOptionsForTarget(
        entry.word,
        words,
        index * 5 + entry.unit
      );
      const meaningAr = (
        (entry as EssentialWord & { meaningAr?: string | null }).meaningAr ??
        entry.meaning_ar
      )?.trim();

      return {
        id: `vocab-fill-${entry.id}`,
        kind: "fill_blank",
        questionEn: maskedExample,
        questionAr: "اختر الكلمة المناسبة لإكمال الجملة التالية:",
        options,
        correctIndex,
        explanationEn: `${entry.word}: ${entry.meaning_clean}`,
        explanationAr: meaningAr
          ? `${entry.word} — ${meaningAr}`
          : `${entry.word}: ${entry.meaning_clean}`,
      };
    }
  );

  const definitionQuestions: VocabQuizQuestion[] = selectedDefWords.map(
    (entry, index) => {
      const maskedMeaning = maskTargetStrictly(entry.meaning_clean, entry.word);
      const { options, correctIndex } = buildOptionsForTarget(
        entry.word,
        words,
        (index + 3) * 7 + entry.unit
      );
      const meaningAr = (
        (entry as EssentialWord & { meaningAr?: string | null }).meaningAr ??
        entry.meaning_ar
      )?.trim();

      return {
        id: `vocab-def-${entry.id}`,
        kind: "definition_match",
        questionEn: `Which word matches this definition? "${maskedMeaning}"`,
        questionAr: "أي كلمة تطابق التعريف الإنجليزي التالي؟",
        options,
        correctIndex,
        explanationEn: `${entry.word}: ${entry.meaning_clean}`,
        explanationAr: meaningAr
          ? `${entry.word} — ${meaningAr}`
          : `${entry.word}: ${entry.meaning_clean}`,
      };
    }
  );

  return [...fillQuestions, ...definitionQuestions];
}

export function formatVocabCardMeaning(
  meaningClean: string,
  _meaningAr?: string | null
): string {
  void _meaningAr;
  return typeof meaningClean === "string" ? meaningClean.trim() : "";
}

export function getVocabUnitCategory(bookNum: number): string {
  return (
    getJourneyPrimaryCategory(`4000_Book_${bookNum}`) ??
    `Journey: 3600 Essential Words - Book ${bookNum}`
  );
}
