import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/error-handler";
import { splitLegacyBilingualMeaning } from "@/lib/chunk-normalizer";
import { getArabicMeaning } from "@/lib/dictionary-data";

// GET /api/cards/due — Fetch due cards for review
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");
    const wordType = searchParams.get("wordType");
    const tense = searchParams.get("tense");
    const mode = searchParams.get("mode") ?? "due"; // "due" | "all" | "rescue"
    const rawLimit = searchParams.get("limit");
    const parsedLimit = rawLimit !== null ? Number(rawLimit) : 100;
    const takeLimit =
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(Math.trunc(parsedLimit), 200)
        : 200;

    const where: Record<string, unknown> = { userId: session.user.id };

    if (mode === "due") {
      where.due = { lte: new Date() };
    } else if (mode === "rescue") {
      where.OR = [
        { lapses: { gt: 0 } },
        { difficulty: { gte: 7 } },
        { AND: [{ reps: { gt: 0 } }, { stability: { lt: 10 } }] },
      ];
    }

    if (category && category !== "All") where.category = category;
    if (wordType && wordType !== "All") where.wordType = wordType;
    if (tense && tense !== "All") where.tense = tense;

    const orderBy =
      mode === "rescue"
        ? [{ lapses: "desc" as const }, { difficulty: "desc" as const }, { due: "asc" as const }]
        : { due: "asc" as const };

    const rawCards = await prisma.card.findMany({
      where,
      orderBy,
      take: takeLimit,
    });

    const cards = rawCards.map((card) => {
      const explicitAr =
        typeof (card as { meaningAr?: string | null }).meaningAr === "string"
          ? (card as { meaningAr?: string | null }).meaningAr
          : null;
      const legacy = splitLegacyBilingualMeaning(card.meaning, explicitAr);
      const resolvedAr = legacy.meaningAr ?? getArabicMeaning(card.chunk) ?? null;
      return {
        ...card,
        meaningAr: resolvedAr,
      };
    });

    return NextResponse.json({ cards, count: cards.length });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve due cards");
  }
}
