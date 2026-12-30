import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { findSavedCards } from "@/lib/card-lookup";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import { SPECIALIZED_BOOKS, findSpecializedBookBySlug } from "@/data/specialized-books";
import { getCareerTrackWords } from "@/lib/career-server";
import { CAREER_UNITS_PER_TRACK } from "@/lib/career-units";

// GET /api/career/progress?trackSlug=... — Authenticated progress for Career Tracks
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const { searchParams } = new URL(req.url);
    const rawTrackSlug = searchParams.get("trackSlug")?.trim() ?? "";

    if (!rawTrackSlug) {
      const categoryToSlug = new Map<string, string>();
      for (const book of SPECIALIZED_BOOKS) {
        categoryToSlug.set(book.categoryName, book.topicSlug);
      }

      const [completions, cardGroups] = await Promise.all([
        prisma.userLessonCompletion.findMany({
          where: {
            userId,
            contentType: "CAREER_UNIT",
          },
          select: { contentId: true },
        }),
        prisma.card.groupBy({
          by: ["category"],
          where: {
            userId,
            category: { in: Array.from(categoryToSlug.keys()) },
          },
          _count: { _all: true },
        }),
      ]);

      const savedCountsByTrack: Record<string, number> = {};
      for (const book of SPECIALIZED_BOOKS) {
        savedCountsByTrack[book.topicSlug] = 0;
      }
      for (const row of cardGroups) {
        if (!row.category) continue;
        const slug = categoryToSlug.get(row.category);
        if (slug) {
          savedCountsByTrack[slug] = row._count._all;
        }
      }

      return NextResponse.json({
        completedUnitIds: completions.map((row) => row.contentId),
        savedCountsByTrack,
      });
    }

    const book = findSpecializedBookBySlug(rawTrackSlug);
    if (!book) {
      return NextResponse.json({ error: "Unknown career track" }, { status: 400 });
    }

    const [completions, trackWords] = await Promise.all([
      prisma.userLessonCompletion.findMany({
        where: {
          userId,
          contentType: "CAREER_UNIT",
          contentId: { startsWith: `career:${book.topicSlug}:` },
        },
        select: { contentId: true },
      }),
      getCareerTrackWords(book.topicSlug),
    ]);

    const keySet = new Set<string>();
    const unitByKey = new Map<string, number[]>();
    for (const entry of trackWords) {
      const key = normalizeChunkKey(entry.word);
      if (!key) continue;
      keySet.add(key);
      const list = unitByKey.get(key) ?? [];
      if (!list.includes(entry.unit)) {
        list.push(entry.unit);
      }
      unitByKey.set(key, list);
    }

    const savedCards = await findSavedCards(userId, keySet);
    const savedKeys = new Set(
      savedCards.map((card) => normalizeChunkKey(card.chunk)).filter(Boolean)
    );

    const savedCountByUnit: Record<number, number> = {};
    for (let u = 1; u <= CAREER_UNITS_PER_TRACK; u += 1) {
      savedCountByUnit[u] = 0;
    }

    let totalSaved = 0;
    for (const key of savedKeys) {
      const units = unitByKey.get(key);
      if (!units || units.length === 0) continue;
      totalSaved += 1;
      for (const u of units) {
        savedCountByUnit[u] = (savedCountByUnit[u] ?? 0) + 1;
      }
    }

    return NextResponse.json({
      completedUnitIds: completions.map((row) => row.contentId),
      savedCountByUnit,
      totalSaved,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load career progress");
  }
}
