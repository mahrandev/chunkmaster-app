import { ImageResponse } from "next/og";
import { blogPosts } from "@/data/blog-posts";
import { OgBrandCard, getOgSiteHost, toOgSafeText } from "@/lib/og-theme";

export const alt = "ChunkMaster Learning Science & Vocabulary Guide";
export const dynamicParams = false;

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export async function generateStaticParams() {
  return blogPosts.map((post) => ({
    slug: post.slug,
  }));
}

export default async function Image({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = blogPosts.find((p) => p.slug === slug);

  if (!post) {
    return new ImageResponse(
      (
        <OgBrandCard
          badge="CHUNKMASTER BLOG"
          title="FSRS Spaced Repetition & English Vocabulary Guides"
          subtitle="Scientific memory strategies, collocations, and career vocabulary guides on ChunkMaster."
          pills={[
            "FSRS Science",
            "Collocations",
            "Career English",
            "Bilingual Guides",
          ]}
          footerRight={`${getOgSiteHost()}/blog`}
        />
      ),
      size
    );
  }

  const safeTitle = toOgSafeText(
    post.ogTitleEn || post.title,
    "FSRS Spaced Repetition & English Vocabulary Guide",
    95
  );
  const safeDesc = toOgSafeText(
    post.ogSubtitleEn || post.description,
    "Scientific vocabulary learning strategies, collocations, and active recall guides on ChunkMaster.",
    155
  );

  return new ImageResponse(
    (
      <OgBrandCard
        badge="CHUNKMASTER BLOG"
        title={safeTitle}
        subtitle={safeDesc}
        pills={[
          toOgSafeText(post.category, "Learning Guide", 26),
          toOgSafeText(post.readTime, "6 min read", 20),
          post.date,
          "ChunkMaster Editorial",
        ]}
        footerRight={`${getOgSiteHost()}/blog/${post.slug}`}
      />
    ),
    size
  );
}
