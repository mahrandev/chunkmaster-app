import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findListeningTrack } from "@/data/listening-tracks";
import { isLevelUnlocked } from "@/lib/active-level";
import { getServerLevelAccess } from "@/lib/level-access";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";
import { CourseSeoPreview } from "@/components/courses/course-seo-preview";
import { ListeningStudioClient } from "@/components/listening/listening-studio-client";
import { discordConfig } from "@/lib/discord/config";

interface ListeningTrackPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ListeningTrackPageProps): Promise<Metadata> {
  const { id } = await params;
  const track = findListeningTrack(id);
  if (!track) {
    return {
      title: "Listening Lesson Not Found",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `${track.shortTopicEn} (${track.level} #${track.orderInLevel}) — Guided Listening`,
    description: `Guided ${track.level} ear-training dialogue lesson #${track.orderInLevel} with Grammar in Context, lexical chunks, and a focused comprehension quiz on ChunkMaster.`,
    alternates: {
      canonical: `/listening/${encodeURIComponent(track.id)}`,
    },
  };
}

export default async function ListeningTrackPage({
  params,
}: ListeningTrackPageProps) {
  const { id } = await params;
  const track = findListeningTrack(id);
  if (!track) {
    notFound();
  }

  const session = await auth();
  const isGuest = !session?.user?.id;
  const access = await getServerLevelAccess({
    userId: session?.user?.id,
    email: session?.user?.email,
    checkPromotionForTarget: track.level,
  });

  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl(`/listening/${encodeURIComponent(track.id)}`, siteUrl);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "LearningResource",
        "@id": canonicalUrl,
        name: track.grammarFocus.topicEn,
        alternateName: track.grammarFocus.topicAr,
        description: `Guided ${track.level} listening dialogue lesson focusing on ${track.grammarFocus.topicEn} with Grammar in Context, lexical chunks, and comprehension quiz.`,
        educationalLevel: `CEFR ${track.level}`,
        teaches: track.grammarFocus.topicEn,
        inLanguage: ["en", "ar"],
        isAccessibleForFree: true,
        url: canonicalUrl,
        provider: {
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
            name: "Guided Listening Course",
            item: absoluteUrl("/listening", siteUrl),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: track.grammarFocus.topicEn,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  if (!isLevelUnlocked(track.level, access.maxUnlockedLevel)) {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <CourseSeoPreview
          kind="listening"
          track={track}
          requiredLevel={track.level}
          maxUnlockedLevel={access.maxUnlockedLevel}
          backHref={`/listening?level=${access.maxUnlockedLevel}`}
        />
      </>
    );
  }

  let initialCompleted = false;
  let initialSavedChunks: string[] = [];

  if (session?.user?.id) {
    const chunkList = Array.from(
      new Set([
        ...track.keyChunks.map((k) => k.chunk),
        ...track.segments.map((s) => s.text.trim()),
      ])
    ).filter(Boolean);
    const [existingCompletion, existingCards] = await Promise.all([
      prisma.userLessonCompletion.findUnique({
        where: {
          userId_contentType_contentId: {
            userId: session.user.id,
            contentType: "LISTENING",
            contentId: track.id,
          },
        },
        select: { score: true },
      }),
      chunkList.length > 0
        ? prisma.card.findMany({
            where: {
              userId: session.user.id,
              OR: chunkList.map((chunk) => ({
                chunk: { equals: chunk, mode: "insensitive" },
              })),
            },
            select: { chunk: true },
          })
        : Promise.resolve([]),
    ]);

    initialCompleted = Boolean(
      existingCompletion &&
        typeof existingCompletion.score === "number" &&
        existingCompletion.score >= 80
    );
    initialSavedChunks = existingCards.map((row) => row.chunk.toLowerCase());
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <ListeningStudioClient
        speakingEnabled={discordConfig()?.drain === false}
        key={track.id}
        track={track}
        isGuest={isGuest}
        isStaff={access.isStaff}
        initialCompleted={initialCompleted}
        initialSavedChunks={initialSavedChunks}
      />
    </>
  );
}
