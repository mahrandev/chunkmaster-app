import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PodcastShowClient } from "@/components/podcasts/podcast-show-client";
import {
  PODCAST_SHOWS,
  getPodcastEpisodesByShow,
  getPodcastShowById,
  type PodcastShowId,
} from "@/data/podcasts";
import { getPodcastAccentMeta } from "@/lib/podcast-loader";
import { getSiteUrl } from "@/lib/seo";

export const dynamicParams = false;
export const revalidate = false;

export async function generateStaticParams() {
  return PODCAST_SHOWS.map((show) => ({ showId: show.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ showId: string }>;
}): Promise<Metadata> {
  const { showId } = await params;
  const show = getPodcastShowById(showId as PodcastShowId);
  if (!show) {
    return { title: "Show Not Found" };
  }

  const siteUrl = getSiteUrl();
  const accent = getPodcastAccentMeta(show.accent);

  return {
    title: `${show.titleEn} (${accent.shortEn}) — Podcasts`,
    description: `${show.descriptionEn} Narrated by ${show.narratorName}.`,
    alternates: {
      canonical: `${siteUrl}/podcasts/shows/${show.id}`,
    },
    openGraph: {
      title: `${show.titleEn} (${accent.shortEn}) — ChunkMaster Podcasts`,
      description: show.descriptionEn,
      url: `${siteUrl}/podcasts/shows/${show.id}`,
      type: "website",
    },
  };
}

export default async function PodcastShowPage({
  params,
}: {
  params: Promise<{ showId: string }>;
}) {
  const { showId } = await params;
  const show = getPodcastShowById(showId as PodcastShowId);
  if (!show) notFound();

  const episodes = getPodcastEpisodesByShow(show.id);

  return <PodcastShowClient show={show} episodes={episodes} />;
}
