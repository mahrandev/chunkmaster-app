import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PodcastPlayerClient } from "@/components/podcasts/podcast-player-client";
import { PODCAST_EPISODES, getPodcastEpisodeBySlug } from "@/data/podcasts";
import { formatFileSizeMb, getPodcastAccentMeta } from "@/lib/podcast-loader";
import { getSiteUrl } from "@/lib/seo";

export const dynamicParams = false;
export const revalidate = false;

export async function generateStaticParams() {
  return PODCAST_EPISODES.map((ep) => ({ slug: ep.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const episode = getPodcastEpisodeBySlug(slug);
  if (!episode) {
    return { title: "Episode Not Found" };
  }

  const siteUrl = getSiteUrl();
  const accent = getPodcastAccentMeta(episode.accent);
  const size = formatFileSizeMb(episode.fileSizeBytes);

  return {
    title: `${episode.titleEn} (${accent.shortEn}) — Podcasts`,
    description: `${episode.descriptionEn} Listen online or download offline (${size}).`,
    alternates: {
      canonical: `${siteUrl}/podcasts/${episode.slug}`,
    },
    openGraph: {
      title: `${episode.titleEn} (${accent.shortEn}) — ChunkMaster Podcasts`,
      description: episode.descriptionEn,
      url: `${siteUrl}/podcasts/${episode.slug}`,
      type: "article",
    },
  };
}

export default async function PodcastEpisodePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const episode = getPodcastEpisodeBySlug(slug);
  if (!episode) notFound();

  return <PodcastPlayerClient episode={episode} />;
}
