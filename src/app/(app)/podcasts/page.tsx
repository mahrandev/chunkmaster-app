import type { Metadata } from "next";
import { PODCAST_EPISODES, PODCAST_SHOWS } from "@/data/podcasts";
import { PodcastGalleryClient } from "@/components/podcasts/podcast-gallery-client";
import { getSiteUrl } from "@/lib/seo";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  title: "Podcasts & Audio Stories",
  description:
    "Listen to long-form narrated English documentary shows built for offline commutes — light 32 kbps downloads, US & UK accent badges, distinct narrators, and an on-demand synced script.",
  alternates: {
    canonical: `${siteUrl}/podcasts`,
  },
  openGraph: {
    title: "Podcasts & Audio Stories | ChunkMaster",
    description:
      "Light offline-ready English audio documentaries across Mind Traps (US) and Cold Files (UK) with synced transcripts.",
    url: `${siteUrl}/podcasts`,
    type: "website",
  },
};

export default function PodcastsPage() {
  return (
    <PodcastGalleryClient
      shows={PODCAST_SHOWS}
      episodes={PODCAST_EPISODES}
    />
  );
}
