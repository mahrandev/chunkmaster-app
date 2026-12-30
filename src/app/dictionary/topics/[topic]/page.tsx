import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, BookOpen, Layers, Sparkles } from "lucide-react";
import { ShareButton } from "@/components/shared/share-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import { getWordsForSpecializedTopic } from "@/lib/dictionary-data";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

interface TopicPageProps {
  params: Promise<{ topic: string }>;
}

export const dynamicParams = false;
export const revalidate = false;

export async function generateStaticParams() {
  return SPECIALIZED_BOOKS.map((book) => ({
    topic: book.topicSlug,
  }));
}

export async function generateMetadata({ params }: TopicPageProps): Promise<Metadata> {
  const { topic } = await params;
  const data = getWordsForSpecializedTopic(topic);

  if (!data) {
    return {
      title: "Topic Not Found",
      robots: { index: false, follow: false },
    };
  }

  const { book, words } = data;

  return {
    title: `${book.title} Vocabulary & Chunks (${words.length} Terms)`,
    description: `${book.description ?? book.subtitle} Includes IPA phonetics, definitions, example sentences, and FSRS flashcards.${book.titleAr ? ` (${book.titleAr})` : ""}`,
    alternates: {
      canonical: `/dictionary/topics/${book.topicSlug}`,
    },
  };
}

export default async function SpecializedTopicPage({ params }: TopicPageProps) {
  const { topic } = await params;
  const data = getWordsForSpecializedTopic(topic);

  if (!data) {
    notFound();
  }

  const { book, words } = data;
  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl(`/dictionary/topics/${book.topicSlug}`, siteUrl);

  const uniqueTags = Array.from(new Set(words.map((w) => w.tags).filter(Boolean)));
  const otherTopics = SPECIALIZED_BOOKS.filter((b) => b.topicSlug !== book.topicSlug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "DefinedTermSet",
        "@id": canonicalUrl,
        name: `${book.title} Vocabulary & Chunks`,
        description: book.description ?? book.subtitle,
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
            name: book.title,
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

      <div className="max-w-5xl mx-auto space-y-8">
        {/* Breadcrumb Navigation */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <Link
            href="/dictionary"
            className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors text-sm"
          >
            <ArrowLeft className="size-4" /> Back to Dictionary
          </Link>
          <nav aria-label="Breadcrumb" className="text-xs text-muted-foreground flex items-center gap-2">
            <Link href="/dictionary" className="hover:text-foreground">
              Dictionary
            </Link>
            <span>/</span>
            <span className="text-blue-600 dark:text-blue-400 font-medium">
              {book.title}
            </span>
          </nav>
        </div>

        {/* Topic Header */}
        <div className="space-y-4">
          <div className="flex items-center gap-3 flex-wrap">
            <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none hover:bg-blue-500/10 text-xs px-2.5 py-1">
              Specialized Track · {words.length} Terms
            </Badge>
            {book.titleAr && (
              <Badge variant="outline" dir="rtl" className="text-xs px-2.5 py-1">
                {book.titleAr}
              </Badge>
            )}
            <ShareButton
              path={`/dictionary/topics/${book.topicSlug}`}
              title={`${book.title} Vocabulary & Chunks — ChunkMaster`}
              text={`Explore ${words.length} essential ${book.title} terms with Arabic meanings, examples & FSRS flashcards on ChunkMaster:`}
              eventContext={`topic_${book.topicSlug}`}
            />
          </div>
          <h1 className="text-3xl md:text-4xl font-black text-foreground tracking-tight">
            {book.title} Vocabulary &amp; Lexical Chunks
          </h1>
          <p className="text-muted-foreground text-sm md:text-base leading-relaxed max-w-3xl">
            {book.description ?? book.subtitle}
          </p>
          {book.descriptionAr && (
            <p
              dir="rtl"
              lang="ar"
              className="text-muted-foreground text-sm leading-relaxed max-w-3xl border-r-2 border-blue-500/40 pr-3"
            >
              {book.descriptionAr}
            </p>
          )}

          {uniqueTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs font-semibold text-muted-foreground flex items-center gap-1">
                <Layers className="size-3.5 text-blue-500" /> Sub-topics:
              </span>
              {uniqueTags.map((tag) => (
                <Badge key={tag} variant="secondary" className="text-[11px] capitalize">
                  {tag}
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Terms Grid */}
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <BookOpen className="size-5 text-blue-500 dark:text-blue-400" />
            All {words.length} {book.title} Terms &amp; Chunks
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {words.map((entry) => (
              <Link
                key={entry.id}
                prefetch={false}
                href={`/dictionary/${encodeURIComponent(entry.word.toLowerCase())}`}
                className="group block"
              >
                <Card className="h-full border border-border/60 bg-card hover:border-blue-500/40 hover:bg-muted/30 transition-all p-4">
                  <CardContent className="p-0 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-foreground group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                          {entry.word}
                        </h3>
                        {entry.ipa && (
                          <span className="font-mono text-[11px] text-muted-foreground">
                            /{entry.ipa}/
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {entry.tags && (
                          <Badge variant="outline" className="text-[10px] capitalize">
                            {entry.tags}
                          </Badge>
                        )}
                        <Badge className="bg-blue-500/10 text-blue-600 dark:text-blue-400 border-none text-[10px]">
                          {entry.wordType || "Phrase"}
                        </Badge>
                      </div>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                      {entry.meaning_clean}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>

        {/* CTA Card */}
        <Card className="border-blue-500/20 bg-blue-950/10 p-6 md:p-8">
          <CardContent className="p-0 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="space-y-1">
              <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                <Sparkles className="size-4 text-blue-400" />
                Practice {book.title} with FSRS &amp; Neural TTS
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed max-w-xl">
                Unlock this {words.length}-word track inside your personal ChunkMaster Journey, listen with Gemini Neural TTS, and master every chunk using FSRS spaced repetition and Reverse Recall.
              </p>
            </div>
            <Button
              asChild
              className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs h-10 px-5 shrink-0"
            >
              <Link href="/?auth=show">Start Studying Track (Free)</Link>
            </Button>
          </CardContent>
        </Card>

        {/* Cross-links to other Specialized Tracks */}
        <div className="space-y-4 pt-2 border-t border-border/60">
          <h2 className="text-base font-bold text-foreground">
            Explore Other Specialized Vocabulary Tracks
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {otherTopics.map((other) => (
              <Link
                key={other.topicSlug}
                prefetch={false}
                href={`/dictionary/topics/${other.topicSlug}`}
                className="block"
              >
                <Card className="border border-border/60 bg-card hover:border-blue-500/30 hover:bg-muted/30 transition-all p-3 h-full">
                  <CardContent className="p-0 space-y-1">
                    <span className="text-xs font-bold text-foreground block">
                      {other.title}
                    </span>
                    {other.titleAr && (
                      <span dir="rtl" className="text-[11px] text-muted-foreground block">
                        {other.titleAr}
                      </span>
                    )}
                    <span className="text-[10px] text-blue-600 dark:text-blue-400 block">
                      {other.totalWords} terms
                    </span>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
