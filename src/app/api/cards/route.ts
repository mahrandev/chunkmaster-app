import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { findSavedCards } from "@/lib/card-lookup";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { createNewCardFields } from "@/lib/srs";
import { handleApiError } from "@/lib/error-handler";
import { normalizeCategory } from "@/lib/category-normalizer";
import { cardCreateSchema } from "@/lib/card-validation";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import { normalizeWordType } from "@/lib/word-type";

// GET /api/cards — Fetch paginated cards for the authenticated user
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");
    const wordType = searchParams.get("wordType");
    const tense = searchParams.get("tense");
    const due = searchParams.get("due");
    const search = searchParams.get("search")?.trim().slice(0, 200) ?? "";
    const parsedPage = Number.parseInt(searchParams.get("page") ?? "1", 10);
    const page = Number.isFinite(parsedPage)
      ? Math.min(Math.max(parsedPage, 1), 10000)
      : 1;
    // Clamp limit: min 1, max 100 — prevents unbounded queries
    const parsedLimit = Number.parseInt(searchParams.get("limit") ?? "12", 10);
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(Math.max(parsedLimit, 1), 100)
      : 12;

    const where: Record<string, unknown> = { userId: session.user.id };

    if (category && category !== "All") where.category = category;
    if (wordType && wordType !== "All") where.wordType = wordType;
    if (tense && tense !== "All") where.tense = tense;
    if (due === "Due") where.due = { lte: new Date() };
    if (due === "New") where.reps = 0;
    if (search) {
      where.OR = [
        { chunk: { contains: search, mode: "insensitive" } },
        { meaning: { contains: search, mode: "insensitive" } },
      ];
    }

    // Fetch limit + 1 to determine hasMore without an expensive COUNT query
    const rows = await prisma.card.findMany({
      where,
      orderBy: [
        { chunk: "asc" },
        { id: "asc" },
      ],
      skip: (page - 1) * limit,
      take: limit + 1,
    });

    const hasMore = rows.length > limit;
    const cards = hasMore ? rows.slice(0, limit) : rows;

    return NextResponse.json({ cards, hasMore, page, limit });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve word cards");
  }
}

// POST /api/cards — Create a new card
export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await readApiJson(req);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = cardCreateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid card data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const normalizedData = {
      ...parsed.data,
      category: normalizeCategory(parsed.data.category),
      wordType: normalizeWordType(parsed.data.wordType),
    };

    // Check if card with the same normalized chunk already exists for this user
    // without overwriting user edits or FSRS progress.
    const targetKey = normalizeChunkKey(normalizedData.chunk);
    const [matched] = targetKey ? await findSavedCards(session.user.id, new Set([targetKey])) : [];
    const existing = matched
      ? await prisma.card.findUnique({ where: { id: matched.id, userId: session.user.id } })
      : await prisma.card.findUnique({
          where: { userId_chunk: { userId: session.user.id, chunk: normalizedData.chunk } },
        });

    if (existing) {
      return NextResponse.json(
        { card: existing, alreadyExists: true },
        { status: 200 }
      );
    }

    const card = await prisma.card.create({
      data: {
        ...normalizedData,
        userId: session.user.id,
        ...createNewCardFields(),
      },
    });

    return NextResponse.json(
      { card, alreadyExists: false },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to create word card");
  }
}
