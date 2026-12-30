import { ImageResponse } from "next/og";
import { OgBrandCard } from "@/lib/og-theme";
import { ESSENTIAL_MAIN_WORDS_COUNT } from "@/lib/curriculum-stats";

export const alt = "ChunkMaster spaced repetition English vocabulary app";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <OgBrandCard
        badge="FREE • NO SIGNUP REQUIRED"
        title="Master English Vocabulary Forever with FSRS & Neural TTS"
        subtitle="Scientific spaced repetition flashcards, CEFR A1-B2 placement test, 8 specialized career tracks, and 30s animation shadowing."
        pills={[
          "CEFR Placement Test",
          `${ESSENTIAL_MAIN_WORDS_COUNT.toLocaleString("en-US")} Essential Words`,
          "8 Career Tracks",
          "30s Shadowing",
        ]}
      />
    ),
    size
  );
}
