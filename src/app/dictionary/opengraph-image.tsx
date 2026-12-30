import { ImageResponse } from "next/og";
import { TOTAL_CURATED_WORDS_COUNT } from "@/lib/curriculum-stats";
import { OgBrandCard, getOgSiteHost } from "@/lib/og-theme";

export const alt = "ChunkMaster Bilingual English Dictionary";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function Image() {
  const formattedTotal = `${TOTAL_CURATED_WORDS_COUNT.toLocaleString("en-US")}+`;
  return new ImageResponse(
    (
      <OgBrandCard
        badge="CHUNKMASTER DICTIONARY"
        title="ChunkMaster English Dictionary"
        subtitle={`Browse ${formattedTotal} English words and lexical chunks with definitions, Arabic meanings, IPA pronunciation, and FSRS flashcards.`}
        pills={[
          `${formattedTotal} Terms`,
          "IPA & Neural TTS",
          "Arabic Meanings",
          "FSRS Flashcards",
        ]}
        footerRight={`${getOgSiteHost()}/dictionary`}
      />
    ),
    size
  );
}
