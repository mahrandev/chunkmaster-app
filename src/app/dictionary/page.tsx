import Link from "next/link";
import { Suspense } from "react";
import { DictionaryResult } from "./dictionary-result";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BookOpen, GraduationCap, Compass, ArrowRightLeft, Briefcase } from "lucide-react";
import type { Metadata } from "next";
import { CEFR_LEVELS, CEFR_DESCRIPTIONS } from "@/data/cefr-words";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import { COMMON_COMPARISON_PAIRS } from "@/lib/dictionary-data";
import {
  ESSENTIAL_MAIN_WORDS_COUNT,
  SPECIALIZED_WORDS_COUNT,
  TOTAL_CURATED_WORDS_COUNT,
} from "@/lib/curriculum-stats";

export const metadata: Metadata = {
  title: "English Vocabulary Dictionary & Word Lists",
  description:
    `Browse ${TOTAL_CURATED_WORDS_COUNT.toLocaleString("en-US")}+ curated vocabulary terms (${ESSENTIAL_MAIN_WORDS_COUNT.toLocaleString("en-US")} Core Essential Words + ${SPECIALIZED_WORDS_COUNT.toLocaleString("en-US")} specialized career terms), phonetics, definitions, Arabic meanings, and examples across CEFR levels and 8 career tracks.`,
  alternates: {
    canonical: "/dictionary",
  },
};

const alphabet = "abcdefghijklmnopqrstuvwxyz".toUpperCase().split("");

export default async function DictionaryIndexPage() {
  return (
    <div dir="ltr" lang="en" className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-12">
        <Suspense fallback={null}>
          <DictionaryResult />
        </Suspense>
        {/* Breadcrumb & Title */}
        <div className="text-center space-y-4">
          <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none hover:bg-blue-500/10 py-1 px-3 text-xs font-bold uppercase tracking-wider">
            Vocabulary Library
          </Badge>
          <h1 className="text-4xl font-extrabold text-foreground tracking-tight sm:text-5xl">
            ChunkMaster Dictionary
          </h1>
          <p className="text-muted-foreground text-base max-w-xl mx-auto leading-relaxed">
            Boost your vocabulary with our complete directory of CEFR levels (A1–B2), {ESSENTIAL_MAIN_WORDS_COUNT.toLocaleString("en-US")} Core Essential Words (Books 1–6), and {SPECIALIZED_WORDS_COUNT.toLocaleString("en-US")} specialized career terms.
          </p>
        </div>

        {/* CEFR Levels Browse */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <GraduationCap className="size-5 text-blue-500 dark:text-blue-400" />
            Browse by CEFR Level
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {CEFR_LEVELS.map((level) => (
              <Link key={level} prefetch={false} href={`/dictionary/levels/${level.toLowerCase()}`}>
                <Card className="border border-border/60 bg-card hover:bg-muted/40 hover:border-blue-500/30 transition-all text-center cursor-pointer py-4">
                  <CardContent className="p-0">
                    <span className="text-2xl font-black text-blue-600 dark:text-blue-400 block">
                      {level}
                    </span>
                    <span className="text-[10px] text-muted-foreground block mt-1 uppercase tracking-wider font-semibold">
                      {CEFR_DESCRIPTIONS[level].title}
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>

        {/* 4000 Books Browse */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <BookOpen className="size-5 text-blue-500 dark:text-blue-400" />
            Browse {ESSENTIAL_MAIN_WORDS_COUNT.toLocaleString("en-US")} Essential Words (Books 1–6)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            {[1, 2, 3, 4, 5, 6].map((num) => (
              <Link key={num} prefetch={false} href={`/dictionary/books/${num}`}>
                <Card className="border border-border/60 bg-card hover:bg-muted/40 hover:border-blue-500/30 transition-all text-center cursor-pointer py-4">
                  <CardContent className="p-0">
                    <span className="text-lg font-bold text-foreground block">
                      Book {num}
                    </span>
                    <span className="text-[9px] text-muted-foreground block mt-1 uppercase tracking-wider">
                      {
                        [
                          "Beginner",
                          "Elementary",
                          "Intermediate",
                          "Upper-Int",
                          "Advanced 1",
                          "Advanced 2",
                        ][num - 1]
                      }
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>

        {/* Specialized Vocabulary Tracks (8 Books · 1,600 Chunks) */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Briefcase className="size-5 text-blue-500 dark:text-blue-400" />
            Specialized Vocabulary &amp; Chunks (8 Tracks · 1,600 Terms)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {SPECIALIZED_BOOKS.map((book) => (
              <Link key={book.topicSlug} prefetch={false} href={`/dictionary/topics/${book.topicSlug}`}>
                <Card className="h-full border border-border/60 bg-card hover:bg-muted/40 hover:border-blue-500/30 transition-all cursor-pointer p-4">
                  <CardContent className="p-0 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-foreground">
                        {book.title}
                      </span>
                      <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none text-[10px]">
                        {book.totalWords}
                      </Badge>
                    </div>
                    {book.titleAr && (
                      <span dir="rtl" className="text-xs text-blue-600 dark:text-blue-400 font-medium block">
                        {book.titleAr}
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground block leading-snug">
                      {book.subtitle}
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>

        {/* Alphabet Index */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Compass className="size-5 text-blue-500 dark:text-blue-400" />
            Browse Alphabetically
          </h2>
          <Card className="border border-border/60 bg-card p-5">
            <CardContent className="p-0 flex flex-wrap gap-2 justify-center">
              {alphabet.map((letter) => (
                <Link key={letter} prefetch={false} href={`/dictionary/letters/${letter.toLowerCase()}`}>
                  <Button
                    variant="outline"
                    className="size-10 border-border/60 bg-muted/40 hover:bg-blue-600 hover:text-white text-foreground font-bold"
                  >
                    {letter}
                  </Button>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Popular Word Comparisons */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-foreground flex items-center gap-2">
            <ArrowRightLeft className="size-5 text-blue-500 dark:text-blue-400" />
            Confusing Word Comparisons ({COMMON_COMPARISON_PAIRS.length} Guides)
          </h2>
          <Card className="border border-border/60 bg-card p-5">
            <CardContent className="p-0 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {COMMON_COMPARISON_PAIRS.map((pair) => (
                <Link
                  key={`${pair.w1}-vs-${pair.w2}`}
                  prefetch={false}
                  href={`/dictionary/compare/${pair.w1}-vs-${pair.w2}`}
                >
                  <Button
                    variant="outline"
                    className="w-full justify-center border-border/60 bg-muted/40 hover:bg-blue-600 hover:text-white text-foreground text-xs font-semibold py-2 capitalize"
                  >
                    {pair.w1} vs {pair.w2.replace("-", " ")}
                  </Button>
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* SEO Footer info */}
        <div className="border-t border-border/60 pt-8 text-center space-y-2">
          <p className="text-xs text-muted-foreground">
            ChunkMaster&apos;s curated bilingual dictionary brings together{" "}
            {ESSENTIAL_MAIN_WORDS_COUNT.toLocaleString("en-US")} Core Essential Words (Books 1–6,
            CEFR A1–B2) and {SPECIALIZED_WORDS_COUNT.toLocaleString("en-US")} Specialized Career
            Terms across 8 workplace tracks.
          </p>
          <div className="flex justify-center gap-4 text-xs">
            <Link href="/" className="text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 underline">
              Home Page
            </Link>
            <Link href="/?auth=show" className="text-blue-600 dark:text-blue-400 hover:text-blue-500 dark:hover:text-blue-300 underline">
              Start Studying (Free Account)
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
