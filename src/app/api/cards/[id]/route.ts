import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/error-handler";
import { normalizeCategory } from "@/lib/category-normalizer";
import { normalizeWordType } from "@/lib/word-type";
import { safeOptionalUrl } from "@/lib/card-validation";

type Params = { params: Promise<{ id: string }> };

const cardUpdateSchema = z.object({
  chunk: z.string().trim().min(1).max(300).optional(),
  ipa: z.string().max(300).nullable().optional(),
  meaning: z.string().trim().min(1).max(1000).optional(),
  meaningAr: z.string().trim().max(500).nullable().optional(),
  example: z.string().max(2000).nullable().optional(),
  category: z.string().max(100).nullable().optional(),
  wordType: z.string().max(60).optional(),
  tense: z.string().max(60).optional(),
  conclusions: z.string().max(4000).nullable().optional(),
  language: z.string().max(20).optional(),
  imageRef: z.string().max(500).nullable().optional(),
  imageUrl: safeOptionalUrl,
  audioUrl: safeOptionalUrl,
});

async function getCardOrForbid(cardId: string, userId: string) {
  const card = await prisma.card.findUnique({ where: { id: cardId } });
  if (!card) return { error: "Not found", status: 404, card: null };
  if (card.userId !== userId) return { error: "Forbidden", status: 403, card: null };
  return { error: null, status: 200, card };
}

// GET /api/cards/[id]
export async function GET(_req: NextRequest, { params }: Params) {
  try {
    const session = await auth();
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const { error, status, card } = await getCardOrForbid(id, session.user.id);
    if (error) return NextResponse.json({ error }, { status });
    return NextResponse.json({ card });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve word card");
  }
}

// PUT /api/cards/[id]
export async function PUT(req: NextRequest, { params }: Params) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const { error, status } = await getCardOrForbid(id, session.user.id);
    if (error) return NextResponse.json({ error }, { status });

    let body: unknown;
    try {
      body = await readApiJson(req);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = cardUpdateSchema.safeParse(body);
    if (!parsed.success)
      return NextResponse.json({ error: "Invalid data", details: parsed.error.flatten() }, { status: 400 });

    const updatePayload = {
      ...parsed.data,
      ...(parsed.data.category !== undefined && {
        category: normalizeCategory(parsed.data.category),
      }),
      ...(parsed.data.wordType !== undefined && {
        wordType: normalizeWordType(parsed.data.wordType),
      }),
      updatedAt: new Date(),
    };

    const updated = await prisma.card.update({
      where: { id },
      data: updatePayload,
    });

    return NextResponse.json({ card: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update word card");
  }
}

// DELETE /api/cards/[id]
export async function DELETE(_req: NextRequest, { params }: Params) {
  const rejection = rejectUnsafeWrite(_req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { id } = await params;
    const { card, error, status } = await getCardOrForbid(id, session.user.id);
    if (error || !card) return NextResponse.json({ error: error || "Card not found" }, { status });

    const wasDue = new Date(card.due).getTime() <= Date.now();
    await prisma.card.delete({ where: { id } });
    return NextResponse.json({ success: true, wasDue });
  } catch (error) {
    return handleApiError(error, "Failed to delete word card");
  }
}
