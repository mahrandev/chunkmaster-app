import { NextResponse } from "next/server";
import { blogPosts } from "@/data/blog-posts";
import { getSiteUrl } from "@/lib/seo";

export const dynamic = "force-static";

export async function GET() {
  const siteUrl = getSiteUrl();
  const latestTimestamp = blogPosts.reduce((max, post) => {
    const ts = new Date(post.date).getTime();
    return Number.isFinite(ts) && ts > max ? ts : max;
  }, new Date("2026-11-24T00:00:00.000Z").getTime());
  const lastBuildDate = new Date(latestTimestamp).toUTCString();

  const itemsXml = blogPosts
    .map((post) => {
      return `
    <item>
      <title>${escapeXml(post.title)}</title>
      <link>${siteUrl}/blog/${post.slug}</link>
      <guid>${siteUrl}/blog/${post.slug}</guid>
      <description>${escapeXml(post.description)}</description>
      <pubDate>${new Date(post.date).toUTCString()}</pubDate>
      <dc:creator>${escapeXml(post.author)}</dc:creator>
    </item>`;
    })
    .join("");

  const rssXml = `<?xml version="1.0" encoding="UTF-8" ?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>ChunkMaster Blog</title>
    <link>${siteUrl}/blog</link>
    <description>Learn vocabulary, collocations, and spaced repetition science.</description>
    <language>en</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${siteUrl}/feed.xml" rel="self" type="application/rss+xml" />
    ${itemsXml}
  </channel>
</rss>`;

  return new NextResponse(rssXml, {
    headers: {
      "Content-Type": "application/xml",
      "Cache-Control": "public, max-age=3600, s-maxage=18000",
    },
  });
}

function escapeXml(unsafe: string) {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      case '"':
        return "&quot;";
      default:
        return c;
    }
  });
}
