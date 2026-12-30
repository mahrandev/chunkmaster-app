import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SPECIALIZED_BOOKS, findSpecializedBookBySlug } from "@/data/specialized-books";
import {
  getCareerTrackSummaries,
  getCareerUnitWords,
} from "@/lib/career-server";
import {
  CAREER_UNITS_PER_TRACK,
  buildCareerUnitId,
  getCareerUnitTopic,
} from "@/lib/career-units";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";
import { CareerUnitClient } from "./career-unit-client";

export const dynamicParams = false;
export const revalidate = false;

interface CareerUnitPageProps {
  params: Promise<{ trackSlug: string; unitNum: string }>;
}

function parseUnitNum(raw: string): number | null {
  if (!/^[1-8]$/.test(raw)) return null;
  return Number(raw);
}

export async function generateStaticParams() {
  const params: Array<{ trackSlug: string; unitNum: string }> = [];
  for (const book of SPECIALIZED_BOOKS) {
    for (let unitNum = 1; unitNum <= CAREER_UNITS_PER_TRACK; unitNum += 1) {
      params.push({
        trackSlug: book.topicSlug,
        unitNum: String(unitNum),
      });
    }
  }
  return params;
}

export async function generateMetadata({
  params,
}: CareerUnitPageProps): Promise<Metadata> {
  const { trackSlug, unitNum: rawUnit } = await params;
  const book = findSpecializedBookBySlug(trackSlug);
  const unitNum = parseUnitNum(rawUnit);
  if (!book || !unitNum) {
    return {
      title: "Career Unit Not Found",
      robots: { index: false, follow: false },
    };
  }

  const words = await getCareerUnitWords(book.topicSlug, unitNum);
  const topic = getCareerUnitTopic(book.topicSlug, unitNum, words[0]?.tags);

  return {
    title: `${book.title} · Unit ${unitNum}: ${topic.en}`,
    description: `Study ${words.length} specialized ${book.title} English words for ${topic.en} with US/UK pronunciation, Arabic hints, quick FSRS saving, and a unit quiz.`,
    alternates: {
      canonical: `/journey/${book.topicSlug}/${unitNum}`,
    },
  };
}

export default async function CareerUnitPage({ params }: CareerUnitPageProps) {
  const { trackSlug, unitNum: rawUnit } = await params;
  const book = findSpecializedBookBySlug(trackSlug);
  const unitNum = parseUnitNum(rawUnit);
  if (!book || !unitNum) {
    notFound();
  }

  const [summaries, words] = await Promise.all([
    getCareerTrackSummaries(),
    getCareerUnitWords(book.topicSlug, unitNum),
  ]);
  const track = summaries.find((item) => item.topicSlug === book.topicSlug);
  if (!track || words.length === 0) {
    notFound();
  }

  const topic = getCareerUnitTopic(book.topicSlug, unitNum, words[0]?.tags);
  const unitId = buildCareerUnitId(book.topicSlug, unitNum);
  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl(`/journey/${book.topicSlug}/${unitNum}`, siteUrl);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "DefinedTermSet",
        "@id": canonicalUrl,
        name: `${track.title} — Unit ${unitNum}: ${topic.en}`,
        description: `${words.length} specialized English vocabulary terms in ${track.title}, Unit ${unitNum} (${topic.en}).`,
        url: canonicalUrl,
        inLanguage: ["en", "ar"],
        hasDefinedTerm: words.map((w) => ({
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
            name: "Home",
            item: absoluteUrl("/", siteUrl),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Career Tracks",
            item: absoluteUrl("/journey", siteUrl),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: track.title,
            item: absoluteUrl(`/journey/${track.topicSlug}`, siteUrl),
          },
          {
            "@type": "ListItem",
            position: 4,
            name: `Unit ${unitNum}: ${topic.en}`,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <CareerUnitClient
        track={track}
        unitNum={unitNum}
        unitId={unitId}
        topic={topic}
        words={words}
      />
    </>
  );
}
