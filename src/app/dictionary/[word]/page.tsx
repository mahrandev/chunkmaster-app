import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, ArrowLeft, HelpCircle, BookOpen, Languages } from "lucide-react";
import { ShareButton } from "@/components/shared/share-button";
import { WordPronunciationBar } from "@/components/dictionary/word-pronunciation-bar";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { getWordTypeMeta } from "@/lib/word-type";
import {
  findWordDetails,
  getRelatedWords,
} from "@/lib/dictionary-data";
import { buildPronunciationSummary } from "@/lib/phonetics-utils";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

export const dynamicParams = true;
export const revalidate = false;

// Zero build-time prerendering to preserve Vercel Hobby ISR Writes quota; all curated word pages
// generate on first visit and cache permanently until the next deploy (revalidate = false).
export async function generateStaticParams() {
  return [];
}

function isTemplatePlaceholder(raw: string): boolean {
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }
  return /^\{.*\}$/.test(raw.trim()) || /^\{.*\}$/.test(decoded.trim());
}

function getShortArabicGloss(meaningAr?: string): string {
  if (!meaningAr) return "";
  const firstSegment = meaningAr.split(/[،,;؛]/)[0]?.trim() || meaningAr.trim();
  if (firstSegment.length <= 40) return firstSegment;
  return `${firstSegment.slice(0, 37).trimEnd()}...`;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ word: string }>;
}): Promise<Metadata> {
  const { word } = await params;

  if (isTemplatePlaceholder(word)) {
    return {
      title: "English Vocabulary Dictionary",
      description:
        "Search 5,200+ English words and lexical chunks with Arabic meanings, IPA pronunciation, and FSRS flashcards.",
      alternates: {
        canonical: "/dictionary",
      },
    };
  }

  const details = findWordDetails(word);

  if (!details) {
    return {
      title: "Word Not Found",
      robots: { index: false, follow: false },
    };
  }

  const shortArabic = getShortArabicGloss(details.meaningAr);
  const title = shortArabic
    ? `${details.word}: Meaning, Pronunciation & Examples (${shortArabic})`
    : `${details.word}: Meaning, Pronunciation & Examples`;

  const description = shortArabic
    ? `${details.word}${details.ipa ? ` (/${details.ipa}/)` : ""} means ${details.meaning} — المعنى بالعربية: ${shortArabic}. Hear pronunciation, syllables, and real example sentences.`
    : `${details.word}${details.ipa ? ` (/${details.ipa}/)` : ""} means ${details.meaning}${details.example ? ` Example: "${details.example}"` : ""}. Hear pronunciation, syllable count, and usage examples.`;

  return {
    title,
    description,
    alternates: {
      canonical: `/dictionary/${encodeURIComponent(details.word.toLowerCase())}`,
    },
  };
}

export default async function WordDetailPage({
  params,
}: {
  params: Promise<{ word: string }>;
}) {
  const { word } = await params;

  if (isTemplatePlaceholder(word)) {
    redirect("/dictionary");
  }

  const details = findWordDetails(word);

  if (!details) {
    notFound();
  }

  const relatedWords = getRelatedWords(details, 12);
  const pronunciation = buildPronunciationSummary(details.word, details.ipa);
  const siteUrl = getSiteUrl();
  const wordUrl = absoluteUrl(
    `/dictionary/${encodeURIComponent(details.word.toLowerCase())}`,
    siteUrl
  );

  const faqs = [
    {
      question: `What does "${details.word}" mean${details.meaningAr ? " in English and Arabic" : ""}?`,
      answer: details.meaningAr
        ? `${details.meaning} — المعنى بالعربية: ${details.meaningAr}.`
        : details.meaning,
    },
    {
      question: `How do you pronounce "${details.word}" and how many syllables does it have?`,
      answer: `"${details.word}" has ${pronunciation.syllables} ${
        pronunciation.syllables === 1 ? "syllable" : "syllables"
      }${details.ipa ? `, IPA transcription /${details.ipa}/` : ""}${
        pronunciation.phonemes !== null
          ? `, and approximately ${pronunciation.phonemes} phonemes`
          : ""
      }. You can listen at normal (1.0x) or slow (0.8x) speed directly on this page.`,
    },
    ...(details.example
      ? [
          {
            question: `How is "${details.word}" used in a sentence?`,
            answer: `Example sentence: "${details.example}"`,
          },
        ]
      : []),
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "DefinedTerm",
        "@id": wordUrl,
        name: details.word,
        description: details.meaningAr
          ? `${details.meaning} (${details.meaningAr})`
          : details.meaning,
        url: wordUrl,
        inDefinedTermSet: absoluteUrl(details.categoryHref, siteUrl),
        termCode: details.word,
        inLanguage: details.meaningAr ? ["en", "ar"] : ["en"],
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
            name: details.categoryLabel,
            item: absoluteUrl(details.categoryHref, siteUrl),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: details.word,
            item: wordUrl,
          },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: faqs.map((faq) => ({
          "@type": "Question",
          name: faq.question,
          acceptedAnswer: {
            "@type": "Answer",
            text: faq.answer,
          },
        })),
      },
    ],
  };

  return (
    <div dir="ltr" lang="en" className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="max-w-3xl mx-auto space-y-8">
        {/* Top Navigation & Breadcrumbs */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <Link
            prefetch={false}
            href="/dictionary"
            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors text-sm"
          >
            <ArrowLeft className="size-4" /> Back to Dictionary
          </Link>
          <nav
            aria-label="Breadcrumb"
            className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap"
          >
            <Link prefetch={false} href="/dictionary" className="hover:text-foreground transition-colors">
              Dictionary
            </Link>
            <span>/</span>
            <Link
              prefetch={false}
              href={details.categoryHref}
              className="hover:text-foreground transition-colors"
            >
              {details.categoryLabel}
            </Link>
            <span>/</span>
            <span className="text-blue-600 dark:text-blue-400 font-medium">
              {details.word}
            </span>
          </nav>
        </div>

        {/* Word Info Header */}
        <Card className="border border-border/60 bg-card p-6 md:p-8">
          <CardContent className="p-0 space-y-6">
            <div className="flex justify-between items-start gap-4 flex-wrap">
              <div className="space-y-2.5">
                <h1 className="text-4xl md:text-5xl font-black text-foreground tracking-tight">
                  {details.word}
                </h1>
                <WordPronunciationBar
                  word={details.word}
                  ipa={details.ipa}
                  syllables={pronunciation.syllables}
                  phonemes={pronunciation.phonemes}
                />
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {details.tags && (
                  <Badge variant="outline" className="text-xs capitalize">
                    {details.tags}
                  </Badge>
                )}
                {getWordTypeMeta(details.type) ? (
                  <WordTypeBadge
                    wordType={details.type}
                    variant="full"
                    size="md"
                  />
                ) : (
                  <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none hover:bg-blue-500/10 text-xs font-semibold px-2.5 py-1">
                    {details.type || "Word"}
                  </Badge>
                )}
                <ShareButton
                  path={`/dictionary/${encodeURIComponent(details.word.toLowerCase())}`}
                  title={`${details.word} — ChunkMaster Dictionary`}
                  text={
                    details.meaningAr
                      ? `"${details.word}" (${details.meaningAr}): ${details.meaning}`
                      : `"${details.word}": ${details.meaning}`
                  }
                  eventContext="dictionary_word"
                />
              </div>
            </div>

            {/* Definitions & Examples */}
            <div className="space-y-4 border-t border-border/60 pt-6">
              <div>
                <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block mb-1">
                  Definition
                </span>
                <p className="text-base text-foreground/95 leading-relaxed font-medium">
                  {details.meaning}
                </p>
              </div>

              {details.meaningAr && (
                <div
                  dir="rtl"
                  lang="ar"
                  className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-3.5 space-y-1"
                >
                  <span className="text-[11px] text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1.5">
                    <Languages className="size-3.5" />
                    المعنى بالعربية
                  </span>
                  <p className="text-base font-bold text-foreground">
                    {details.meaningAr}
                  </p>
                </div>
              )}

              {details.example && (
                <div>
                  <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block mb-1">
                    Example Sentence
                  </span>
                  <p className="text-sm text-muted-foreground italic leading-relaxed">
                    &ldquo;{details.example}&rdquo;
                  </p>
                </div>
              )}
            </div>

            {/* Source */}
            <div className="flex justify-between items-center text-xs text-muted-foreground border-t border-border/60 pt-4 flex-wrap gap-2">
              <Link
                prefetch={false}
                href={details.categoryHref}
                className="hover:text-blue-600 dark:hover:text-blue-400 transition-colors underline underline-offset-4"
              >
                Source: {details.source}
              </Link>
              <div className="flex gap-2">
                <a
                  href={`https://youglish.com/pronounce/${encodeURIComponent(
                    details.word
                  )}/english`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
                >
                  Pronounce on YouGlish <ExternalLink className="size-3" />
                </a>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Frequently Asked Questions */}
        <Card className="border border-border/60 bg-card p-6 md:p-8">
          <CardContent className="p-0 space-y-5">
            <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
              <HelpCircle className="size-5 text-blue-500 dark:text-blue-400" />
              Frequently Asked Questions about &ldquo;{details.word}&rdquo;
            </h2>
            <div className="space-y-4">
              {faqs.map((faq) => (
                <div
                  key={faq.question}
                  className="border-t border-border/50 pt-4 first:border-t-0 first:pt-0 space-y-1.5"
                >
                  <h3 className="text-sm font-bold text-foreground">{faq.question}</h3>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Related Words Internal Linking Grid */}
        {relatedWords.length > 0 && (
          <Card className="border border-border/60 bg-card p-6 md:p-8">
            <CardContent className="p-0 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
                  <BookOpen className="size-5 text-blue-500 dark:text-blue-400" />
                  Related Words in {details.categoryLabel}
                </h2>
                <Link
                  prefetch={false}
                  href={details.categoryHref}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline font-medium"
                >
                  View full list &rarr;
                </Link>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {relatedWords.map((rw) => (
                  <Link
                    key={rw.word}
                    prefetch={false}
                    href={`/dictionary/${encodeURIComponent(rw.word.toLowerCase())}`}
                    className="rounded-lg border border-border/60 bg-muted/30 hover:border-blue-500/40 hover:bg-muted/60 px-3 py-2.5 transition-all"
                  >
                    <span className="text-sm font-semibold text-foreground block truncate">
                      {rw.word}
                    </span>
                    {rw.type && (
                      <span className="text-[10px] text-muted-foreground uppercase tracking-wide">
                        {rw.type}
                      </span>
                    )}
                  </Link>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* CTA Card for learning */}
        <Card className="border-blue-500/20 bg-blue-950/10 p-6 md:p-8">
          <CardContent className="p-0 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-foreground">
                Want to remember this word?
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-md">
                Add &ldquo;{details.word}&rdquo; to your active deck and practice it using
                our scientific FSRS spaced repetition algorithm. Set custom study alerts
                to maintain your streak!
              </p>
            </div>
            <Button
              asChild
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs h-10 px-5 shrink-0"
            >
              <Link prefetch={false} href="/?auth=show">Start Practicing Now (Free)</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
