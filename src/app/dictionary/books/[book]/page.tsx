import { notFound } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, BookOpen } from "lucide-react";
import type { Metadata } from "next";
import all4000WordsRaw from "@/data/4000-essential-words.json";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

interface BookPageProps {
  params: Promise<{ book: string }>;
}

export const dynamicParams = false;
export const revalidate = false;

export async function generateStaticParams() {
  return [1, 2, 3, 4, 5, 6].map((num) => ({
    book: String(num),
  }));
}

export async function generateMetadata({ params }: BookPageProps): Promise<Metadata> {
  const { book } = await params;
  const bookNum = parseInt(book, 10);

  if (isNaN(bookNum) || bookNum < 1 || bookNum > 6) {
    return {
      title: "Book Not Found",
      robots: { index: false, follow: false },
    };
  }

  const bookDesc = [
    "Beginner",
    "Elementary",
    "Intermediate",
    "Upper-Intermediate",
    "Advanced 1",
    "Advanced 2",
  ][bookNum - 1];

  return {
    title: `Core Essential English Words Book ${bookNum} (${bookDesc}) List`,
    description: `Complete list of 600 core vocabulary words in Book ${bookNum} of ChunkMaster's Core Essential English Words curriculum. Pronunciation, Arabic meanings, and examples.`,
    alternates: {
      canonical: `/dictionary/books/${book}`,
    },
  };
}

export default async function BookDetailPage({ params }: BookPageProps) {
  const { book } = await params;
  const bookNum = parseInt(book, 10);

  if (isNaN(bookNum) || bookNum < 1 || bookNum > 6) {
    notFound();
  }

  const bookDesc = [
    "Beginner",
    "Elementary",
    "Intermediate",
    "Upper-Intermediate",
    "Advanced 1",
    "Advanced 2",
  ][bookNum - 1];

  // Filter and sort words
  const words = all4000WordsRaw
    .filter((w) => w.book === bookNum && w.type === "main")
    .sort((a, b) => a.word.localeCompare(b.word));

  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl(`/dictionary/books/${bookNum}`, siteUrl);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "DefinedTermSet",
        "@id": canonicalUrl,
        name: `Core Essential English Words Book ${bookNum} (${bookDesc})`,
        description: `Complete list of ${words.length} core essential vocabulary words in Book ${bookNum}.`,
        url: canonicalUrl,
        inLanguage: ["en", "ar"],
        hasDefinedTerm: words.slice(0, 50).map((w) => ({
          "@type": "DefinedTerm",
          name: w.word,
          description: w.meaning_clean,
          url: absoluteUrl(`/dictionary/${encodeURIComponent(w.word.toLowerCase())}`, siteUrl),
        })),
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
            name: `Essential Words Book ${bookNum}`,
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
              Book {bookNum}
            </span>
            <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none hover:bg-blue-500/10 text-xs px-2.5 py-1">
              {bookDesc}
            </Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">
            Core Essential English Words — Book {bookNum}
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed max-w-xl">
            Study Book {bookNum} words. These words represent the foundational vocabulary blocks needed for {bookDesc.toLowerCase()} language learners.
          </p>
        </div>

        {/* Words Grid */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <BookOpen className="size-5 text-blue-400" />
            Book {bookNum} Vocabulary Pool ({words.length} Words)
          </h2>
          <Card className="border border-border/60 bg-card p-6">
            <CardContent className="p-0 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {words.map((w) => (
                <Link
                  key={w.word}
                  prefetch={false}
                  href={`/dictionary/${encodeURIComponent(w.word.toLowerCase())}`}
                  className="text-sm text-foreground/90 hover:text-blue-600 dark:hover:text-blue-400 font-medium transition-colors hover:underline truncate"
                >
                  {w.word}
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
