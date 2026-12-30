import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  buildVocabUnitId,
  getBookCefrLevel,
  type EssentialBookNumber,
} from "@/data/curriculum-levels";
import { isLevelUnlocked } from "@/lib/active-level";
import { getUserCompletionSnapshot } from "@/lib/completions";
import { getServerLevelAccess } from "@/lib/level-access";
import { getEssentialUnitWords } from "@/lib/vocabulary-server";
import { absoluteUrl, getSiteUrl, serializeJsonLd } from "@/lib/seo";
import { CourseSeoPreview } from "@/components/courses/course-seo-preview";
import { VocabUnitClient } from "./vocab-unit-client";

interface VocabUnitPageProps {
  params: Promise<{ bookNum: string; unitNum: string }>;
}

function parseBookAndUnit(rawBook: string, rawUnit: string): {
  bookNum: EssentialBookNumber;
  unitNum: number;
} | null {
  if (!/^[1-6]$/.test(rawBook)) return null;
  if (!/^([1-9]|[12][0-9]|30)$/.test(rawUnit)) return null;
  return {
    bookNum: Number(rawBook) as EssentialBookNumber,
    unitNum: Number(rawUnit),
  };
}

export async function generateMetadata({
  params,
}: VocabUnitPageProps): Promise<Metadata> {
  const { bookNum: rawBook, unitNum: rawUnit } = await params;
  const parsed = parseBookAndUnit(rawBook, rawUnit);
  if (!parsed) {
    return {
      title: "Vocabulary Unit Not Found",
      robots: { index: false, follow: false },
    };
  }
  const level = getBookCefrLevel(parsed.bookNum);
  return {
    title: `Book ${parsed.bookNum} · Unit ${parsed.unitNum} (${level}) — Core Vocabulary`,
    description: `Study 20 essential English words in Book ${parsed.bookNum}, Unit ${parsed.unitNum} (${level}) with Neural TTS, examples, quiz, and FSRS flashcards.`,
    alternates: {
      canonical: `/vocabulary/${parsed.bookNum}/${parsed.unitNum}`,
    },
  };
}

export default async function VocabUnitPage({ params }: VocabUnitPageProps) {
  const { bookNum: rawBook, unitNum: rawUnit } = await params;
  const parsed = parseBookAndUnit(rawBook, rawUnit);
  if (!parsed) {
    notFound();
  }

  const words = getEssentialUnitWords(parsed.bookNum, parsed.unitNum);
  if (words.length === 0) {
    notFound();
  }

  const session = await auth();
  const isGuest = !session?.user?.id;
  const level = getBookCefrLevel(parsed.bookNum);
  const access = await getServerLevelAccess({
    userId: session?.user?.id,
    email: session?.user?.email,
    checkPromotionForTarget: level,
  });

  const siteUrl = getSiteUrl();
  const canonicalUrl = absoluteUrl(`/vocabulary/${parsed.bookNum}/${parsed.unitNum}`, siteUrl);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "DefinedTermSet",
        "@id": canonicalUrl,
        name: `Core Essential English Words — Book ${parsed.bookNum}, Unit ${parsed.unitNum} (${level})`,
        description: `20 core English vocabulary words in Book ${parsed.bookNum}, Unit ${parsed.unitNum} (${level}) with definitions, IPA pronunciation, and examples.`,
        educationalLevel: `CEFR ${level}`,
        url: canonicalUrl,
        inLanguage: ["en", "ar"],
        hasDefinedTerm: words.map((w) => ({
          "@type": "DefinedTerm",
          name: w.word,
          description: w.meaning_clean,
          url: absoluteUrl(`/dictionary/${encodeURIComponent(w.word.toLowerCase())}`, siteUrl),
        })),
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
            name: "Core Vocabulary Course",
            item: absoluteUrl("/vocabulary", siteUrl),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: `Book ${parsed.bookNum} · Unit ${parsed.unitNum}`,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  if (!isLevelUnlocked(level, access.maxUnlockedLevel)) {
    return (
      <>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
        />
        <CourseSeoPreview
          kind="vocabulary"
          bookNum={parsed.bookNum}
          unitNum={parsed.unitNum}
          words={words}
          requiredLevel={level}
          maxUnlockedLevel={access.maxUnlockedLevel}
          backHref={`/vocabulary?level=${access.maxUnlockedLevel}`}
        />
      </>
    );
  }

  const unitId = buildVocabUnitId(parsed.bookNum, parsed.unitNum);
  let initialSavedChunks: string[] = [];
  let initialCompleted = false;

  if (session?.user?.id) {
    const [existingCards, completionSnapshot] = await Promise.all([
      prisma.card.findMany({
        where: {
          userId: session.user.id,
          OR: words.map((w) => ({
            chunk: { equals: w.word, mode: "insensitive" },
          })),
        },
        select: { chunk: true },
      }),
      getUserCompletionSnapshot(session.user.id),
    ]);
    initialSavedChunks = existingCards.map((row) => row.chunk.toLowerCase());
    initialCompleted = completionSnapshot.completions.some(
      (item) => item.contentType === "VOCAB_UNIT" && item.contentId === unitId
    );
  }

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <VocabUnitClient
        bookNum={parsed.bookNum}
        unitNum={parsed.unitNum}
        level={level}
        words={words}
        initialSavedChunks={initialSavedChunks}
        initialCompleted={initialCompleted}
        isGuest={isGuest}
      />
    </>
  );
}
