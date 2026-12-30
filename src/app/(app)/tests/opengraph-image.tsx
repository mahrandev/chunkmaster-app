import { ImageResponse } from "next/og";
import { OgBrandCard, getOgSiteHost } from "@/lib/og-theme";

export const alt = "ChunkMaster Free CEFR English Placement Test & 14 Track Exams";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <OgBrandCard
        badge="FREE AI LEVEL ASSESSMENT"
        title="Discover Your Real English CEFR Level (A1-B2) in 10 Minutes"
        subtitle="35 calibrated questions across Grammar, Reading, Recorded Conversations & AI-Graded Writing + 14 Track Exams with Verified Certificates."
        pills={[
          "Grammar & Vocab",
          "Reading",
          "Recorded Conversations",
          "AI Writing",
        ]}
        footerRight={`${getOgSiteHost()}/tests`}
      />
    ),
    size
  );
}
