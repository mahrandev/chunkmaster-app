import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStaticReadingItem } from "@/lib/reading-static";
import { notFound } from "next/navigation";
import { isLevelUnlocked } from "@/lib/active-level";
import { getServerLevelAccess } from "@/lib/level-access";
import { CourseSeoPreview } from "@/components/courses/course-seo-preview";
import { ReaderClient } from "./reader-client";
import type { Metadata } from "next";
import type { ReadingItem } from "@/types";
import { cache } from "react";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";

interface ReaderPageProps {
  params: Promise<{ id: string }>;
}

const getReadingItem = cache(async function getReadingItem(id: string): Promise<ReadingItem | null> {
  return getStaticReadingItem(id);
});

export async function generateMetadata({ params }: ReaderPageProps): Promise<Metadata> {
  const { id } = await params;
  const item = await getReadingItem(id);
  if (!item) {
    return {
      title: "Reading Item Not Found",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `${item.title} (${item.difficulty}) — Graded English Reader`,
    description: `${item.description ? `${item.description} ` : ""}Read ${item.title} by ${item.author} in ChunkMaster's interactive reader with instant translation and FSRS flashcard creation.`,
    alternates: {
      canonical: `/reading/${encodeURIComponent(item.id)}`,
    },
  };
}

export default async function ReaderPage({ params }: ReaderPageProps) {
  const { id } = await params;
  const item = await getReadingItem(id);

  if (!item) {
    notFound();
  }

  const session = await auth();
  const userId = session?.user?.id;
  const isGuest = !userId;

  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl(`/reading/${encodeURIComponent(item.id)}`, siteUrl);

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      item.type === "ARTICLE"
        ? {
            "@type": "Article",
            "@id": canonicalUrl,
            headline: item.title,
            alternativeHeadline: item.titleAr,
            author: {
              "@type": "Organization",
              name: item.author,
            },
            description: item.description,
            inLanguage: "en",
            articleSection: item.category,
            educationalLevel: `CEFR ${item.difficulty}`,
            url: canonicalUrl,
            isAccessibleForFree: true,
            publisher: {
              "@type": "Organization",
              name: "ChunkMaster",
              url: siteUrl,
            },
          }
        : {
            "@type": item.type === "STORY" ? "ShortStory" : "Book",
            "@id": canonicalUrl,
            name: item.title,
            alternateName: item.titleAr,
            author: {
              "@type": "Person",
              name: item.author,
            },
            description: item.description,
            inLanguage: "en",
            educationalLevel: `CEFR ${item.difficulty}`,
            genre: item.genre,
            url: canonicalUrl,
            ...(item.pagesCount ? { numberOfPages: item.pagesCount } : {}),
            isAccessibleForFree: true,
            publisher: {
              "@type": "Organization",
              name: "ChunkMaster",
              url: siteUrl,
            },
          },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Home",
            item: absoluteUrl("/", siteUrl),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: "Reading Library",
            item: absoluteUrl("/reading", siteUrl),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: item.title,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  const access = await getServerLevelAccess({
    userId,
    email: session?.user?.email,
    checkPromotionForTarget: item.difficulty,
  });
  if (!isLevelUnlocked(item.difficulty, access.maxUnlockedLevel)) {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <CourseSeoPreview
          kind="reading"
          item={item}
          requiredLevel={item.difficulty}
          maxUnlockedLevel={access.maxUnlockedLevel}
          backHref={`/reading?level=${access.maxUnlockedLevel}`}
        />
      </>
    );
  }

  let initialProgress = null;
  const initialPassedQuizScores: Record<string, number> = {};

  if (userId) {
    const [progressRecord, completionRows] = await Promise.all([
      prisma.readingProgress.findUnique({
        where: {
          userId_itemId: { userId, itemId: id },
        },
      }),
      prisma.userLessonCompletion.findMany({
        where: {
          userId,
          OR: [
            { contentType: "READING", contentId: id },
            { contentType: "READING_CHAPTER", contentId: { startsWith: `${id}:ch:` } },
          ],
        },
        select: {
          contentType: true,
          contentId: true,
          score: true,
        },
      }),
    ]);

    if (progressRecord) {
      initialProgress = {
        chapterIndex: progressRecord.chapterIndex,
        paragraphIndex: progressRecord.paragraphIndex,
        progressPercentage: progressRecord.progressPercentage,
        maxProgressPercentage: progressRecord.maxProgressPercentage,
      };
    }

    for (const row of completionRows) {
      if (typeof row.score !== "number" || row.score < 80) continue;
      if (row.contentType === "READING") {
        initialPassedQuizScores.book = Math.max(
          initialPassedQuizScores.book ?? 0,
          row.score
        );
      } else if (row.contentType === "READING_CHAPTER") {
        const chMatch = /:ch:(\d+)$/.exec(row.contentId);
        if (chMatch) {
          const chKey = `ch:${chMatch[1]}`;
          initialPassedQuizScores[chKey] = Math.max(
            initialPassedQuizScores[chKey] ?? 0,
            row.score
          );
        }
      }
    }
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <ReaderClient
        item={item}
        initialProgress={initialProgress}
        initialPassedQuizScores={initialPassedQuizScores}
        isGuest={isGuest}
      />
    </>
  );
}
