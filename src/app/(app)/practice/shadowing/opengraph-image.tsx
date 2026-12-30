import { ImageResponse } from "next/og";
import { OgBrandCard, getOgSiteHost } from "@/lib/og-theme";

export const alt = "ChunkMaster 30-Second Animation Shadowing English Practice";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <OgBrandCard
        badge="INTERACTIVE PRONUNCIATION"
        title="30-Second Animation Shadowing Practice"
        subtitle="Train native English rhythm and listening with switchable No-Subtitle, English, and English + Arabic captions plus 1-click FSRS card saving."
        pills={[
          "30s Animated Clips",
          "Dual EN/AR Captions",
          "Slow Playback",
          "1-Click FSRS Save",
        ]}
        footerRight={`${getOgSiteHost()}/practice/shadowing`}
      />
    ),
    size
  );
}
