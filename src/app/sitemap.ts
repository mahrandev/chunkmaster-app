import type { MetadataRoute } from "next";
import { blogPosts } from "@/data/blog-posts";
import { CEFR_LEVELS } from "@/data/cefr-words";
import { LISTENING_TRACKS } from "@/data/listening-tracks";
import { PODCAST_EPISODES, PODCAST_SHOWS } from "@/data/podcasts";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";
import { COMMON_COMPARISON_PAIRS } from "@/lib/dictionary-data";
import { getSiteUrl } from "@/lib/seo";

const APP_URL = getSiteUrl();

const STATIC_DICTIONARY_LASTMOD = new Date("2026-12-13T00:00:00.000Z");
const SITE_CONTENT_LASTMOD = new Date("2026-12-13T00:00:00.000Z");

/**
 * Single sitemap using Next.js Metadata API.
 * Generates a valid XML sitemap at /sitemap.xml automatically.
 *
 * High-value sitemap using Next.js Metadata API (~430 URLs).
 * Individual /dictionary/[word] leaf pages (5,200) remain live, indexable, and
 * internally linked via levels/books/letters/topics hubs so bots crawl them
 * organically without triggering massive post-deploy ISR write bursts.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  // ── Static pages ──────────────────────────────────────────────
  const staticEntries: MetadataRoute.Sitemap = [
    { url: APP_URL, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "weekly", priority: 1.0 },
    { url: `${APP_URL}/tests`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "weekly", priority: 0.9 },
    { url: `${APP_URL}/practice/shadowing`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "weekly", priority: 0.85 },
    { url: `${APP_URL}/listening`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "weekly", priority: 0.85 },
    { url: `${APP_URL}/vocabulary`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "weekly", priority: 0.85 },
    { url: `${APP_URL}/journey`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "weekly", priority: 0.85 },
    { url: `${APP_URL}/podcasts`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "weekly", priority: 0.85 },
    { url: `${APP_URL}/dictionary`, lastModified: STATIC_DICTIONARY_LASTMOD, changeFrequency: "weekly", priority: 0.9 },
    { url: `${APP_URL}/reading`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "weekly", priority: 0.8 },
    { url: `${APP_URL}/blog`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "weekly", priority: 0.8 },
    { url: `${APP_URL}/whats-new`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "weekly", priority: 0.7 },
    { url: `${APP_URL}/about`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "monthly", priority: 0.6 },
    { url: `${APP_URL}/contact`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "monthly", priority: 0.6 },
    { url: `${APP_URL}/privacy`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "monthly", priority: 0.5 },
    { url: `${APP_URL}/terms`, lastModified: SITE_CONTENT_LASTMOD, changeFrequency: "monthly", priority: 0.5 },
  ];

  // ── CEFR Level pages ──────────────────────────────────────────
  const levelEntries: MetadataRoute.Sitemap = CEFR_LEVELS.map((level) => ({
    url: `${APP_URL}/dictionary/levels/${level.toLowerCase()}`,
    lastModified: STATIC_DICTIONARY_LASTMOD,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // ── Specialized Career Track pages (8 tracks) ─────────────────
  const careerTrackEntries: MetadataRoute.Sitemap = SPECIALIZED_BOOKS.map((book) => ({
    url: `${APP_URL}/journey/${book.topicSlug}`,
    lastModified: STATIC_DICTIONARY_LASTMOD,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // ── Specialized Topic pages (8 tracks) ────────────────────────
  const topicEntries: MetadataRoute.Sitemap = SPECIALIZED_BOOKS.map((book) => ({
    url: `${APP_URL}/dictionary/topics/${book.topicSlug}`,
    lastModified: STATIC_DICTIONARY_LASTMOD,
    changeFrequency: "monthly",
    priority: 0.85,
  }));

  // ── Blog pages ────────────────────────────────────────────────
  const blogEntries: MetadataRoute.Sitemap = blogPosts.map((post) => ({
    url: `${APP_URL}/blog/${post.slug}`,
    lastModified: new Date(post.date),
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // ── Guided Listening tracks ───────────────────────────────────
  const listeningEntries: MetadataRoute.Sitemap = LISTENING_TRACKS.map((track) => ({
    url: `${APP_URL}/listening/${encodeURIComponent(track.id)}`,
    lastModified: SITE_CONTENT_LASTMOD,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // ── Podcasts & Audio Stories ──────────────────────────────────
  const podcastShowEntries: MetadataRoute.Sitemap = PODCAST_SHOWS.map((show) => ({
    url: `${APP_URL}/podcasts/shows/${encodeURIComponent(show.id)}`,
    lastModified: SITE_CONTENT_LASTMOD,
    changeFrequency: "weekly",
    priority: 0.8,
  }));
  const podcastEntries: MetadataRoute.Sitemap = PODCAST_EPISODES.map((ep) => ({
    url: `${APP_URL}/podcasts/${encodeURIComponent(ep.slug)}`,
    lastModified: SITE_CONTENT_LASTMOD,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // ── Public Reading Library books & articles ───────────────────
  const readingEntries: MetadataRoute.Sitemap = READING_LIBRARY_METADATA.filter(
    (item) => !isHiddenReadingItemId(item.id)
  ).map((item) => ({
    url: `${APP_URL}/reading/${encodeURIComponent(item.id)}`,
    lastModified: SITE_CONTENT_LASTMOD,
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  // ── Animation Shadowing scenes ────────────────────────────────
  const shadowingEntries: MetadataRoute.Sitemap = SHADOWING_CLIPS.map((clip) => ({
    url: `${APP_URL}/practice/shadowing/${encodeURIComponent(clip.id)}`,
    lastModified: SITE_CONTENT_LASTMOD,
    changeFrequency: "monthly",
    priority: 0.75,
  }));

  // ── Book pages ────────────────────────────────────────────────
  const bookEntries: MetadataRoute.Sitemap = [1, 2, 3, 4, 5, 6].map((num) => ({
    url: `${APP_URL}/dictionary/books/${num}`,
    lastModified: STATIC_DICTIONARY_LASTMOD,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  // ── Letter pages ──────────────────────────────────────────────
  const alphabet = "abcdefghijklmnopqrstuvwxyz".split("");
  const letterEntries: MetadataRoute.Sitemap = alphabet.map((letter) => ({
    url: `${APP_URL}/dictionary/letters/${letter}`,
    lastModified: STATIC_DICTIONARY_LASTMOD,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  // ── Comparison pages ──────────────────────────────────────────
  const compareEntries: MetadataRoute.Sitemap = COMMON_COMPARISON_PAIRS.map((pair) => ({
    url: `${APP_URL}/dictionary/compare/${pair.w1}-vs-${pair.w2}`,
    lastModified: STATIC_DICTIONARY_LASTMOD,
    changeFrequency: "monthly",
    priority: 0.7,
  }));

  return [
    ...staticEntries,
    ...levelEntries,
    ...careerTrackEntries,
    ...topicEntries,
    ...blogEntries,
    ...listeningEntries,
    ...podcastShowEntries,
    ...podcastEntries,
    ...readingEntries,
    ...shadowingEntries,
    ...bookEntries,
    ...letterEntries,
    ...compareEntries,
  ];
}
