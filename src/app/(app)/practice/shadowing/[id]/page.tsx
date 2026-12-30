import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { findShadowingClip } from "@/data/shadowing-clips";
import { isLevelUnlocked } from "@/lib/active-level";
import { getServerLevelAccess } from "@/lib/level-access";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";
import { CourseSeoPreview } from "@/components/courses/course-seo-preview";
import { ShadowingStudioClient } from "./shadowing-studio-client";

interface ShadowingClipPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: ShadowingClipPageProps): Promise<Metadata> {
  const { id } = await params;
  const clip = findShadowingClip(id);
  if (!clip) {
    return {
      title: "Scene Not Found",
      robots: { index: false, follow: false },
    };
  }
  return {
    title: `${clip.titleEn} (${clip.difficulty}) — Animation Shadowing`,
    description: clip.descriptionEn,
    alternates: {
      canonical: `/practice/shadowing/${encodeURIComponent(clip.id)}`,
    },
  };
}

export default async function ShadowingClipPage({ params }: ShadowingClipPageProps) {
  const { id } = await params;
  const clip = findShadowingClip(id);
  if (!clip) {
    notFound();
  }

  const session = await auth();
  const isGuest = !session?.user?.id;
  const access = await getServerLevelAccess({
    userId: session?.user?.id,
    email: session?.user?.email,
    checkPromotionForTarget: clip.difficulty,
  });

  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl(`/practice/shadowing/${encodeURIComponent(clip.id)}`, siteUrl);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "LearningResource",
        "@id": canonicalUrl,
        name: clip.titleEn,
        alternateName: clip.titleAr,
        description: clip.descriptionEn,
        educationalLevel: `CEFR ${clip.difficulty}`,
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
            name: "Animation Shadowing",
            item: absoluteUrl("/practice/shadowing", siteUrl),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: clip.titleEn,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  if (!isLevelUnlocked(clip.difficulty, access.maxUnlockedLevel)) {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <CourseSeoPreview
          kind="shadowing"
          clip={clip}
          requiredLevel={clip.difficulty}
          maxUnlockedLevel={access.maxUnlockedLevel}
          backHref={`/practice/shadowing?level=${access.maxUnlockedLevel}`}
        />
      </>
    );
  }

  let initialCompleted = false;

  if (session?.user?.id) {
    const existing = await prisma.userLessonCompletion.findUnique({
      where: {
        userId_contentType_contentId: {
          userId: session.user.id,
          contentType: "SHADOWING",
          contentId: clip.id,
        },
      },
      select: { id: true },
    });
    initialCompleted = Boolean(existing);
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <ShadowingStudioClient
        key={clip.id}
        clip={clip}
        isGuest={isGuest}
        isStaff={access.isStaff}
        initialCompleted={initialCompleted}
        maxUnlockedLevel={access.maxUnlockedLevel}
      />
    </>
  );
}
