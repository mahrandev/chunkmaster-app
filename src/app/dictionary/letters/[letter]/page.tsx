import { notFound } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Compass } from "lucide-react";
import type { Metadata } from "next";
import all4000WordsRaw from "@/data/4000-essential-words.json";
import { getAllSpecializedWords } from "@/lib/dictionary-data";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

interface LetterPageProps {
  params: Promise<{ letter: string }>;
}

export const dynamicParams = false;
export const revalidate = false;

export async function generateStaticParams() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz".split("");
  return alphabet.map((letter) => ({
    letter,
  }));
}

export async function generateMetadata({ params }: LetterPageProps): Promise<Metadata> {
  const { letter } = await params;
  const upperLetter = letter.toUpperCase();

  if (upperLetter.length !== 1 || upperLetter < "A" || upperLetter > "Z") {
    return {
      title: "Letter Not Found",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `English Vocabulary Words Starting with Letter ${upperLetter}`,
    description: `Complete list of English vocabulary words starting with letter ${upperLetter}. Browse definitions, phonetics, spelling, and meanings.`,
    alternates: {
      canonical: `/dictionary/letters/${letter.toLowerCase()}`,
    },
  };
}

export default async function AlphabeticalPage({ params }: LetterPageProps) {
  const { letter } = await params;
  const upperLetter = letter.toUpperCase();

  if (upperLetter.length !== 1 || upperLetter < "A" || upperLetter > "Z") {
    notFound();
  }

  // Combine and de-duplicate words starting with that letter
  const wordSet = new Set<string>();

  all4000WordsRaw.forEach((w) => {
    if (w.word && w.type === "main" && w.word.toUpperCase().startsWith(upperLetter)) {
      wordSet.add(w.word.toLowerCase().trim());
    }
  });

  // Specialized topic words & chunks
  getAllSpecializedWords().forEach(({ word }) => {
    if (word.word && word.word.toUpperCase().startsWith(upperLetter)) {
      wordSet.add(word.word.toLowerCase().trim());
    }
  });

  const wordsList = Array.from(wordSet).sort();
  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl(`/dictionary/letters/${letter.toLowerCase()}`, siteUrl);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": canonicalUrl,
        name: `English Vocabulary Words Starting with "${upperLetter}"`,
        description: `Browse ${wordsList.length} English vocabulary words and lexical chunks starting with letter ${upperLetter}.`,
        url: canonicalUrl,
        inLanguage: ["en", "ar"],
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Dictionary",
            item: absoluteUrl("/dictionary", siteUrl),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: `Letter ${upperLetter}`,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  return (
    <div dir="ltr" lang="en" className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Navigation */}
        <Link
          href="/dictionary"
          className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors text-sm"
        >
          <ArrowLeft className="size-4" /> Back to Dictionary
        </Link>

        {/* Level description */}
        <div className="space-y-3">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-3xl font-black text-blue-600 dark:text-blue-400 leading-none">
              Letter &ldquo;{upperLetter}&rdquo;
            </span>
            <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none hover:bg-blue-500/10 text-xs px-2.5 py-1">
              Alphabetical Browse
            </Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">
            English Vocabulary Words Starting with &ldquo;{upperLetter}&rdquo;
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed max-w-xl">
            Browse all vocabulary words starting with the letter &ldquo;{upperLetter}&rdquo; in our dictionary.
          </p>
        </div>

        {/* Words Grid */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Compass className="size-5 text-blue-400" />
            Words Pool ({wordsList.length} Words)
          </h2>
          <Card className="border border-border/60 bg-card p-6">
            <CardContent className="p-0 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {wordsList.map((w) => (
                <Link
                  key={w}
                  prefetch={false}
                  href={`/dictionary/${encodeURIComponent(w)}`}
                  className="text-sm text-foreground/90 hover:text-blue-600 dark:hover:text-blue-400 font-medium transition-colors hover:underline truncate capitalize"
                >
                  {w}
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
