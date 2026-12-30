import { notFound, permanentRedirect } from "next/navigation";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, GraduationCap } from "lucide-react";
import type { Metadata } from "next";
import { CEFR_LEVELS, CEFR_DESCRIPTIONS, type CEFRLevel } from "@/data/cefr-words";
import { getCuratedEssentialWordsByCefrLevel } from "@/lib/dictionary-data";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

interface LevelPageProps {
  params: Promise<{ level: string }>;
}

function isCEFRLevel(level: string): level is CEFRLevel {
  return (CEFR_LEVELS as readonly string[]).includes(level);
}

export const dynamicParams = false;
export const revalidate = false;

export async function generateStaticParams() {
  return CEFR_LEVELS.map((level) => ({
    level: level.toLowerCase(),
  }));
}

export async function generateMetadata({ params }: LevelPageProps): Promise<Metadata> {
  const { level } = await params;
  const upperLevel = level.toUpperCase();
  const desc = isCEFRLevel(upperLevel) ? CEFR_DESCRIPTIONS[upperLevel] : null;

  if (!desc) {
    return {
      title: "Level Not Found",
      robots: { index: false, follow: false },
    };
  }

  return {
    title: `CEFR Level ${upperLevel} Core Vocabulary List`,
    description: `Complete curated list of ${upperLevel} (${desc.title}) core English vocabulary words with definitions, Arabic meanings, IPA pronunciation, and examples.`,
    alternates: {
      canonical: `/dictionary/levels/${level.toLowerCase()}`,
    },
  };
}

export default async function CEFRLevelPage({ params }: LevelPageProps) {
  const { level } = await params;
  const upperLevel = level.toUpperCase();
  if (upperLevel === "C1") {
    permanentRedirect("/dictionary/levels/b2");
  }
  if (!isCEFRLevel(upperLevel)) notFound();
  const desc = CEFR_DESCRIPTIONS[upperLevel];

  // Filter curated Core Essential words mapped to this CEFR level
  const words = getCuratedEssentialWordsByCefrLevel(upperLevel);

  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl(`/dictionary/levels/${level.toLowerCase()}`, siteUrl);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "DefinedTermSet",
        "@id": canonicalUrl,
        name: `CEFR Level ${upperLevel} Core Vocabulary List`,
        description: desc.description,
        url: canonicalUrl,
        inLanguage: ["en", "ar"],
        hasDefinedTerm: words.slice(0, 50).map((w) => ({
          "@type": "DefinedTerm",
          name: w.word,
          description: w.meaning_clean || `${w.word} — CEFR ${upperLevel} (${w.wordType || "Word"})`,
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
            name: `CEFR ${upperLevel}`,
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
              {upperLevel}
            </span>
            <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none hover:bg-blue-500/10 text-xs px-2.5 py-1">
              {desc.title}
            </Badge>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-foreground tracking-tight">
            CEFR Level {upperLevel} Core Vocabulary List
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed max-w-xl">
            {desc.description}
          </p>
        </div>

        {/* Words Grid */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <GraduationCap className="size-5 text-blue-400" />
            CEFR {upperLevel} Core Wordlist ({words.length} Words)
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
