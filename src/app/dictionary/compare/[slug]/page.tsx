import { notFound } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, HelpCircle, Check, X, ArrowRightLeft, Languages } from "lucide-react";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { getWordTypeMeta } from "@/lib/word-type";
import { WordPronunciationBar } from "@/components/dictionary/word-pronunciation-bar";
import { OFFLINE_PRESETS } from "@/data/words";
import {
  COMMON_COMPARISON_PAIRS,
  findComparisonPair,
  findWordDetails,
  getArabicMeaning,
  type WordDetails,
} from "@/lib/dictionary-data";

const PRESET_DEFINITIONS = OFFLINE_PRESETS as Record<
  string,
  { definition: string; example?: string }
>;
import { buildPronunciationSummary } from "@/lib/phonetics-utils";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

interface ComparePageProps {
  params: Promise<{ slug: string }>;
}

function buildComparisonWordDetails(
  word: string,
  pair: ReturnType<typeof findComparisonPair>
): { details: WordDetails | null; hasDictionaryPage: boolean } {
  const found = findWordDetails(word);
  if (found) {
    return { details: found, hasDictionaryPage: true };
  }

  const normalizedKey = word.replace("-", " ").toLowerCase();
  const fallback = pair?.fallbackDefinitions?.[word.toLowerCase()];
  if (fallback) {
    return {
      details: {
        word: word.replace("-", " "),
        meaning: fallback.meaning,
        meaningAr: fallback.meaningAr ?? getArabicMeaning(word),
        example: fallback.example,
        source: "ChunkMaster Grammar Guide",
        type: fallback.type ?? "Expression",
        categoryLabel: "Word Comparisons",
        categoryHref: "/dictionary",
      },
      hasDictionaryPage: false,
    };
  }

  const preset = PRESET_DEFINITIONS[normalizedKey] ?? PRESET_DEFINITIONS[word.toLowerCase()];
  if (preset) {
    return {
      details: {
        word: word.replace("-", " "),
        meaning: preset.definition,
        meaningAr: getArabicMeaning(normalizedKey) ?? getArabicMeaning(word),
        example: preset.example,
        source: "ChunkMaster Grammar Guide",
        type: "Word",
        categoryLabel: "Word Comparisons",
        categoryHref: "/dictionary",
      },
      hasDictionaryPage: false,
    };
  }

  return { details: null, hasDictionaryPage: false };
}

function safeDecodeSlug(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export const dynamicParams = false;
export const revalidate = false;

export async function generateStaticParams() {
  return COMMON_COMPARISON_PAIRS.map((pair) => ({
    slug: `${pair.w1}-vs-${pair.w2}`,
  }));
}

export async function generateMetadata({ params }: ComparePageProps) {
  const { slug } = await params;
  const decodedSlug = safeDecodeSlug(slug);
  const parts = decodedSlug.split("-vs-");

  if (parts.length !== 2) {
    return {
      title: "Comparison Not Found",
      robots: { index: false, follow: false },
    };
  }

  const [w1, w2] = parts;
  const pair = findComparisonPair(decodedSlug);
  const { details: details1 } = buildComparisonWordDetails(w1, pair);
  const { details: details2 } = buildComparisonWordDetails(w2, pair);

  if (!pair && !details1 && !details2) {
    return {
      title: "Comparison Not Found",
      robots: { index: false, follow: false },
    };
  }

  const display1 = w1.replace("-", " ");
  const display2 = w2.replace("-", " ");
  const arParts = [details1?.meaningAr, details2?.meaningAr]
    .map((m) => m?.split(/[،,;؛/]/)[0]?.trim())
    .filter((m): m is string => Boolean(m));
  const arHint = arParts.length === 2 ? ` (${arParts[0]} vs ${arParts[1]})` : "";

  return {
    title: `Difference Between ${display1} and ${display2}: Meaning, Rules & Examples`,
    description: `Compare "${display1}" vs "${display2}"${arHint}: quick comparison table, English definitions, Arabic meanings, pronunciation, and real examples. الفرق بين ${display1} و ${display2} في الإنجليزية.`,
    alternates: {
      canonical: `/dictionary/compare/${encodeURIComponent(slug)}`,
    },
  };
}

export default async function WordComparePage({ params }: ComparePageProps) {
  const { slug } = await params;
  const decodedSlug = safeDecodeSlug(slug);
  const parts = decodedSlug.split("-vs-");

  if (parts.length !== 2) {
    notFound();
  }

  const [w1, w2] = parts;
  const pair = findComparisonPair(decodedSlug);
  const { details: details1, hasDictionaryPage: hasPage1 } = buildComparisonWordDetails(w1, pair);
  const { details: details2, hasDictionaryPage: hasPage2 } = buildComparisonWordDetails(w2, pair);

  if (!pair && !details1 && !details2) {
    notFound();
  }

  const d1: WordDetails = details1 || {
    word: w1.replace("-", " "),
    meaning: "This word is used contextually in English; see the grammar rule below for exact usage.",
    meaningAr: getArabicMeaning(w1),
    source: "General Vocabulary",
    type: "Word",
    categoryLabel: "Dictionary",
    categoryHref: "/dictionary",
  };

  const d2: WordDetails = details2 || {
    word: w2.replace("-", " "),
    meaning: "This word is used contextually in English; see the grammar rule below for exact usage.",
    meaningAr: getArabicMeaning(w2),
    source: "General Vocabulary",
    type: "Word",
    categoryLabel: "Dictionary",
    categoryHref: "/dictionary",
  };

  const tipEn =
    pair?.tipEn ||
    `When comparing ${d1.word} and ${d2.word}, pay attention to sentence role, collocations, and whether the context expects a noun, verb, adjective, or contraction.`;
  const tipAr =
    pair?.tipAr ||
    `عند المقارنة بين ${d1.word} و ${d2.word}، ركّز على موقع الكلمة في الجملة والتعبيرات الشائعة المصاحبة لها بدلاً من الترجمة الحرفية.`;

  const siteUrl = getSiteUrl();
  const compareUrl = absoluteUrl(
    `/dictionary/compare/${encodeURIComponent(decodedSlug)}`,
    siteUrl
  );

  const faqs = [
    {
      question: `What is the difference between "${d1.word}" and "${d2.word}"?`,
      answer: `${tipEn} (${tipAr})`,
    },
    {
      question: `What does "${d1.word}" mean?`,
      answer: `${d1.meaning}${d1.meaningAr ? ` — ${d1.meaningAr}` : ""}`,
    },
    {
      question: `What does "${d2.word}" mean?`,
      answer: `${d2.meaning}${d2.meaningAr ? ` — ${d2.meaningAr}` : ""}`,
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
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
            name: `Compare ${d1.word} vs ${d2.word}`,
            item: compareUrl,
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

  const currentPairIndex = COMMON_COMPARISON_PAIRS.findIndex(
    (p) => `${p.w1}-vs-${p.w2}`.toLowerCase() === decodedSlug.toLowerCase()
  );
  const startIdx = currentPairIndex >= 0 ? currentPairIndex + 1 : 0;
  const totalPairs = COMMON_COMPARISON_PAIRS.length;
  const otherComparisons = Array.from({ length: Math.min(10, totalPairs - 1) }, (_, offset) => {
    return COMMON_COMPARISON_PAIRS[(startIdx + offset) % totalPairs];
  }).filter(
    (p) => `${p.w1}-vs-${p.w2}`.toLowerCase() !== decodedSlug.toLowerCase()
  );

  return (
    <div dir="ltr" lang="en" className="min-h-screen bg-background text-foreground py-12 px-4 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <div className="max-w-4xl mx-auto space-y-8">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link href="/dictionary" className="hover:text-foreground transition-colors">
            Dictionary
          </Link>
          <span>/</span>
          <span className="text-blue-600 dark:text-blue-400 capitalize font-medium">
            Compare: {d1.word} vs {d2.word}
          </span>
        </div>

        {/* Title Header */}
        <div className="text-center space-y-3 py-4">
          <div className="inline-flex items-center justify-center size-12 rounded-full bg-blue-500/10 text-blue-500 dark:text-blue-400 mb-2">
            <ArrowRightLeft className="size-6" />
          </div>
          <h1 className="text-3xl md:text-5xl font-black text-foreground tracking-tight capitalize">
            {d1.word} <span className="text-blue-500 dark:text-blue-400 text-2xl md:text-3xl font-light">vs</span> {d2.word}
          </h1>
          <p className="text-muted-foreground text-sm max-w-lg mx-auto">
            Learn the exact differences, Arabic meanings, definitions, phonetics, and usage examples to speak and write English accurately.
          </p>
        </div>

        {/* Quick Comparison Summary Table */}
        <section aria-label={`Quick comparison table: ${d1.word} vs ${d2.word}`}>
          <Card className="border border-border/60 bg-card overflow-hidden">
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead className="bg-muted/40 border-b border-border/60 text-muted-foreground uppercase text-[10px] sm:text-xs tracking-wider">
                    <tr>
                      <th scope="col" className="py-3 px-4 font-bold">Word</th>
                      <th scope="col" className="py-3 px-4 font-bold">Type</th>
                      <th scope="col" className="py-3 px-4 font-bold">Core Meaning</th>
                      <th scope="col" className="py-3 px-4 font-bold">Arabic (بالعربية)</th>
                      <th scope="col" className="py-3 px-4 font-bold">Usage Example</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {[
                      { item: d1, hasPage: hasPage1 },
                      { item: d2, hasPage: hasPage2 },
                    ].map(({ item, hasPage }) => (
                      <tr key={`row-${item.word}`} className="align-top">
                        <th scope="row" className="py-3 px-4 font-bold text-foreground capitalize whitespace-nowrap">
                          {hasPage ? (
                            <Link
                              prefetch={false}
                              href={`/dictionary/${encodeURIComponent(item.word.toLowerCase())}`}
                              className="hover:text-blue-600 dark:hover:text-blue-400 hover:underline"
                            >
                              {item.word}
                            </Link>
                          ) : (
                            <span>{item.word}</span>
                          )}
                        </th>
                        <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">
                          {getWordTypeMeta(item.type) ? (
                            <WordTypeBadge
                              wordType={item.type}
                              variant="full"
                              size="xs"
                            />
                          ) : (
                            item.type || "Word"
                          )}
                        </td>
                        <td className="py-3 px-4 text-foreground/90 leading-relaxed min-w-[180px]">
                          {item.meaning}
                        </td>
                        <td
                          dir="rtl"
                          lang="ar"
                          className="py-3 px-4 font-semibold text-foreground min-w-[140px]"
                        >
                          {item.meaningAr || "—"}
                        </td>
                        <td className="py-3 px-4 text-muted-foreground italic min-w-[190px]">
                          {item.example ? `“${item.example}”` : "See grammar rule below"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </section>

        {/* Side-by-Side Comparison Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[d1, d2].map((item) => {
            const pron = buildPronunciationSummary(item.word, item.ipa);
            return (
              <Card
                key={item.word}
                className="border border-border/60 bg-card p-6 hover:border-blue-500/20 transition-all"
              >
                <CardContent className="p-0 space-y-4">
                  <div className="flex justify-between items-start gap-2">
                    <div className="space-y-1.5">
                      <h2 className="text-3xl font-bold text-foreground tracking-tight capitalize">
                        {item.word}
                      </h2>
                      <WordPronunciationBar
                        word={item.word}
                        ipa={item.ipa}
                        syllables={pron.syllables}
                        phonemes={pron.phonemes}
                      />
                    </div>
                    {getWordTypeMeta(item.type) ? (
                      <WordTypeBadge
                        wordType={item.type}
                        variant="full"
                        size="sm"
                      />
                    ) : (
                      <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none px-2.5 py-0.5 text-xs font-semibold shrink-0">
                        {item.type || "Word"}
                      </Badge>
                    )}
                  </div>

                  <div className="space-y-3 pt-4 border-t border-border/60">
                    <div>
                      <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold uppercase tracking-wider block mb-1">
                        Definition
                      </span>
                      <p className="text-sm text-foreground/95 leading-relaxed font-medium">
                        {item.meaning}
                      </p>
                    </div>

                    {item.meaningAr && (
                      <div
                        dir="rtl"
                        lang="ar"
                        className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-2.5 space-y-0.5"
                      >
                        <span className="text-[10px] text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1">
                          <Languages className="size-3" /> المعنى بالعربية
                        </span>
                        <p className="text-sm font-bold text-foreground">
                          {item.meaningAr}
                        </p>
                      </div>
                    )}

                    {item.example && (
                      <div>
                        <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block mb-1">
                          Example / مثال توضيحي
                        </span>
                        <p className="text-xs text-muted-foreground italic leading-relaxed">
                          &ldquo;{item.example}&rdquo;
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-between items-center text-[11px] text-muted-foreground pt-4 border-t border-border/60">
                    <span>Source: {item.source}</span>
                    <a
                      href={`https://youglish.com/pronounce/${encodeURIComponent(item.word)}/english`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors underline"
                    >
                      Pronunciation <ExternalLink className="size-3" />
                    </a>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Comparative Summary explanation */}
        <Card className="border border-border/60 bg-card p-6">
          <CardContent className="p-0 space-y-4">
            <h3 className="text-base font-bold text-foreground flex items-center gap-2">
              <HelpCircle className="size-4 text-blue-500 dark:text-blue-400" />
              Quick Grammar Tip / القاعدة اللغوية السريعة
            </h3>
            <p className="text-sm text-foreground/90 leading-relaxed">
              {tipEn}
            </p>
            <p
              dir="rtl"
              lang="ar"
              className="text-sm text-muted-foreground leading-relaxed border-r-2 border-blue-500/40 pr-3"
            >
              {tipAr}
            </p>

            {pair?.examples ? (
              <div className="space-y-2.5 pt-2">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      <Check className="size-4 shrink-0" aria-hidden="true" />
                      <span>Correct Usage</span>
                    </div>
                    <p className="text-sm font-medium text-foreground">
                      &ldquo;{pair.examples.correct}&rdquo;
                    </p>
                  </div>
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300">
                      <X className="size-4 shrink-0" aria-hidden="true" />
                      <span>Common Mistake</span>
                    </div>
                    <p className="text-sm font-medium text-foreground/90 line-through decoration-rose-500/60">
                      &ldquo;{pair.examples.wrong}&rdquo;
                    </p>
                  </div>
                </div>
                {pair.examples.explanationEn ? (
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    {pair.examples.explanationEn}
                  </p>
                ) : null}
                {pair.examples.explanationAr ? (
                  <p
                    dir="rtl"
                    lang="ar"
                    className="text-xs text-muted-foreground leading-relaxed"
                  >
                    {pair.examples.explanationAr}
                  </p>
                ) : null}
              </div>
            ) : null}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-xs text-foreground/90">
              <div className="flex items-center gap-2">
                <Check className="size-4 text-emerald-500 shrink-0" />
                <span>Practice spelling &amp; Reverse Recall in ChunkMaster.</span>
              </div>
              <div className="flex items-center gap-2">
                <Check className="size-4 text-emerald-500 shrink-0" />
                <span>Retain both words with FSRS spaced repetition.</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Frequently Asked Questions (visible parity with FAQPage schema) */}
        <Card className="border border-border/60 bg-card p-6">
          <CardContent className="p-0 space-y-4">
            <h3 className="text-base font-bold text-foreground flex items-center gap-2">
              <HelpCircle className="size-4 text-blue-500 dark:text-blue-400" />
              Frequently Asked Questions: {d1.word} vs {d2.word}
            </h3>
            <div className="space-y-4">
              {faqs.map((faq) => (
                <div
                  key={faq.question}
                  className="border-t border-border/50 pt-3.5 first:border-t-0 first:pt-0 space-y-1.5"
                >
                  <h4 className="text-sm font-bold text-foreground">{faq.question}</h4>
                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Call to action for registration */}
        <Card className="border-blue-500/20 bg-blue-950/10 p-6 md:p-8">
          <CardContent className="p-0 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-foreground">
                Never confuse these words again
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-lg">
                Add <span className="capitalize font-semibold text-blue-600 dark:text-blue-400">{d1.word}</span> and <span className="capitalize font-semibold text-blue-600 dark:text-blue-400">{d2.word}</span> to your active deck and master them using ChunkMaster&apos;s FSRS algorithm.
              </p>
            </div>
            <div className="flex gap-3">
              <Button
                asChild
                variant="outline"
                className="border border-border/60 bg-card hover:bg-muted font-semibold text-xs h-10 px-4"
              >
                <Link href="/dictionary">Browse Dictionary</Link>
              </Button>
              <Button
                asChild
                className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs h-10 px-5"
              >
                <Link href="/?auth=show">Save Words (Free Account)</Link>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* More Comparisons */}
        <div className="space-y-3 pt-2 border-t border-border/60">
          <h3 className="text-sm font-bold text-foreground">
            More Confusing Word Comparisons
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {otherComparisons.map((item) => (
              <Link
                key={`${item.w1}-vs-${item.w2}`}
                prefetch={false}
                href={`/dictionary/compare/${item.w1}-vs-${item.w2}`}
                className="rounded-lg border border-border/60 bg-card hover:border-blue-500/40 px-3 py-2 text-center text-xs font-medium text-foreground capitalize transition-all"
              >
                {item.w1} vs {item.w2.replace("-", " ")}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
