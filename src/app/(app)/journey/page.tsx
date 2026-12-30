import type { Metadata } from "next";
import { getCareerTrackSummaries } from "@/lib/career-server";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";
import { CareerGalleryClient } from "./journey-client";

export const revalidate = false;

export const metadata: Metadata = {
  title: "Career Tracks (1,600 Specialized Words) | المسارات المهنية",
  description:
    "Master 1,600 specialized English words organized across 8 career tracks and 64 thematic 25-word units with US/UK audio, Arabic hints, unit quizzes, and FSRS flashcards.",
  alternates: {
    canonical: "/journey",
  },
};

export default async function JourneyPage() {
  const tracks = await getCareerTrackSummaries();
  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl("/journey", siteUrl);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": canonicalUrl,
        name: "ChunkMaster Career Tracks — 1,600 Specialized English Words",
        description:
          "8 specialized English vocabulary tracks (64 thematic units, 1,600 words) covering Business, Tech, Medicine, Law, Travel, Academic, Customer Service, and Idioms.",
        url: canonicalUrl,
        inLanguage: ["en", "ar"],
        hasPart: tracks.map((track) => ({
          "@type": "Course",
          name: track.title,
          description: track.description,
          url: absoluteUrl(`/journey/${track.topicSlug}`, siteUrl),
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
      <CareerGalleryClient tracks={tracks} />
    </>
  );
}
