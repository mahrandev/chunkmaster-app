import { ImageResponse } from "next/og";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import { getWordsForSpecializedTopic } from "@/lib/dictionary-data";
import { OgBrandCard, getOgSiteHost, toOgSafeText } from "@/lib/og-theme";

export const runtime = "nodejs";
export const dynamicParams = false;
export const alt = "ChunkMaster Specialized English Career Vocabulary Track";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export async function generateStaticParams() {
  return SPECIALIZED_BOOKS.map((book) => ({
    topic: book.topicSlug,
  }));
}

export default async function Image({
  params,
}: {
  params: Promise<{ topic: string }>;
}) {
  const { topic } = await params;
  const data = getWordsForSpecializedTopic(topic);

  if (!data) {
    return new ImageResponse(
      (
        <OgBrandCard
          badge="SPECIALIZED CAREER TRACKS"
          title="8 Specialized English Vocabulary Tracks"
          subtitle="Master Legal, Business, Tech, Medical, Academic, Tourism, Customer Service & Idioms with FSRS spaced repetition."
          pills={[
            "Legal English",
            "Business English",
            "Technology & IT",
            "Customer Service",
          ]}
          footerRight={`${getOgSiteHost()}/dictionary`}
        />
      ),
      size
    );
  }

  const { book, words } = data;
  const safeTitle = toOgSafeText(
    `${book.title} Vocabulary & Chunks`,
    "Specialized Career English Track",
    72
  );
  const safeSubtitle = toOgSafeText(
    book.description ?? book.subtitle,
    "Essential career terminology with IPA phonetics, Arabic meanings, usage examples, and FSRS flashcards.",
    155
  );
  const sampleChunks = words
    .slice(0, 3)
    .map((w) => toOgSafeText(w.word, "", 24))
    .filter(Boolean);

  return new ImageResponse(
    (
      <OgBrandCard
        badge="SPECIALIZED CAREER TRACK"
        title={safeTitle}
        subtitle={safeSubtitle}
        pills={[`${words.length} Essential Terms`, ...sampleChunks]}
        footerRight={`${getOgSiteHost()}/dictionary/topics/${book.topicSlug}`}
      />
    ),
    size
  );
}
