import type { Metadata } from "next";
import {
  CEFR_ORDER,
  LEVEL_TO_ESSENTIAL_BOOKS,
} from "@/data/curriculum-levels";
import { ESSENTIAL_BOOKS } from "@/lib/journey-tracks";
import {
  getBookUnitsSummary,
  type BookUnitSummary,
} from "@/lib/vocabulary-server";
import { VocabularyStaticShell } from "./vocabulary-static-shell";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Core Vocabulary Course (3,600 Words) | كورس الكلمات الأساسية",
  description:
    "Master 3,600 essential English words organized across 6 graded books and 180 focused 20-word units (CEFR A1–B2) with Neural TTS pronunciation, instant search, unit quizzes, and FSRS flashcards.",
  alternates: {
    canonical: "/vocabulary",
  },
};

export default function VocabularyPage() {
  const unitsByBook: Record<number, BookUnitSummary[]> = {};
  for (const level of CEFR_ORDER) {
    for (const bookNum of LEVEL_TO_ESSENTIAL_BOOKS[level]) {
      unitsByBook[bookNum] = getBookUnitsSummary(bookNum);
    }
  }

  const booksMeta = ESSENTIAL_BOOKS.map((book) => ({
    num: book.num,
    levelCode: book.levelCode,
    titleEn: book.titleEn,
    titleAr: book.titleAr,
    subtitleEn: book.subtitleEn,
    subtitleAr: book.subtitleAr,
    totalWords: book.totalWords,
  }));

  return (
    <VocabularyStaticShell
      booksMeta={booksMeta}
      unitsByBook={unitsByBook}
    />
  );
}
