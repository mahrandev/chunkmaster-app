import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SPECIALIZED_BOOKS, findSpecializedBookBySlug } from "@/data/specialized-books";
import {
  getCareerTrackSummaries,
  getCareerTrackUnitsSummary,
} from "@/lib/career-server";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";
import { CareerTrackClient } from "./career-track-client";

export const dynamicParams = false;
export const revalidate = false;

export async function generateStaticParams() {
  return SPECIALIZED_BOOKS.map((book) => ({ trackSlug: book.topicSlug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ trackSlug: string }>;
}): Promise<Metadata> {
  const { trackSlug } = await params;
  const book = findSpecializedBookBySlug(trackSlug);
  if (!book) {
    return { title: "Career Track Not Found" };
  }

  return {
    title: `${book.title} — 8 Thematic Units (200 Words)`,
    description:
      book.description ??
      `Study 200 specialized ${book.title} English words organized into 8 thematic 25-word units with US/UK audio, Arabic hints, quizzes, and FSRS flashcards.`,
    alternates: {
      canonical: `/journey/${book.topicSlug}`,
    },
  };
}

export default async function CareerTrackPage({
  params,
}: {
  params: Promise<{ trackSlug: string }>;
}) {
  const { trackSlug } = await params;
  const book = findSpecializedBookBySlug(trackSlug);
  if (!book) {
    notFound();
  }

  const [summaries, units] = await Promise.all([
    getCareerTrackSummaries(),
    getCareerTrackUnitsSummary(book.topicSlug),
  ]);
  const track = summaries.find((item) => item.topicSlug === book.topicSlug);
  if (!track) {
    notFound();
  }

  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl(`/journey/${track.topicSlug}`, siteUrl);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Course",
        "@id": canonicalUrl,
        name: `${track.title} — Career Vocabulary Track`,
        description: track.description,
        url: canonicalUrl,
        inLanguage: ["en", "ar"],
        hasCourseInstance: units.map((u) => ({
          "@type": "CourseInstance",
          name: `Unit ${u.unitNum}: ${u.topicEn}`,
          url: absoluteUrl(`/journey/${track.topicSlug}/${u.unitNum}`, siteUrl),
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
      <CareerTrackClient track={track} units={units} />
    </>
  );
}
