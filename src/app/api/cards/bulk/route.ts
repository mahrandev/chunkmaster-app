import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { findSavedCards } from "@/lib/card-lookup";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createNewCardFields } from "@/lib/srs";
import { handleApiError } from "@/lib/error-handler";
import { normalizeCategory } from "@/lib/category-normalizer";
import { cardCreateSchema } from "@/lib/card-validation";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import { normalizeWordType } from "@/lib/word-type";

const bulkCreateCardsSchema = z.object({
  cards: z.array(cardCreateSchema).min(1).max(30),
});

// POST /api/cards/bulk — Bulk insert up to 30 cards without overwriting existing cards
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

    const parsed = bulkCreateCardsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid bulk cards payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const userId = session.user.id;
    const baseSrs = createNewCardFields();

    const keys = new Set(parsed.data.cards.map(card => normalizeChunkKey(card.chunk)).filter(Boolean));
    const saved = await findSavedCards(userId, keys);
    const existingNormalizedSet = new Set(saved.map(row => normalizeChunkKey(row.chunk)));

    const seenBatchKeys = new Set<string>();
    const toInsert = [];

    for (const card of parsed.data.cards) {
      const key = normalizeChunkKey(card.chunk);
      if (key && (existingNormalizedSet.has(key) || seenBatchKeys.has(key))) {
        continue;
      }
      if (key) seenBatchKeys.add(key);

      toInsert.push({
        ...card,
        category: normalizeCategory(card.category),
        wordType: normalizeWordType(card.wordType),
        userId,
        ...baseSrs,
      });
    }

    let addedCount = 0;
    if (toInsert.length > 0) {
      const result = await prisma.card.createMany({
        data: toInsert,
        skipDuplicates: true,
      });
      addedCount = result.count;
    }

    const skippedCount = Math.max(0, parsed.data.cards.length - addedCount);

    return NextResponse.json({ addedCount, skippedCount }, { status: 201 });
  } catch (error) {
    return handleApiError(error, "Failed to bulk create word cards");
  }
}
