import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { findSavedCards } from "@/lib/card-lookup";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { handleApiError } from "@/lib/error-handler";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";

const checkChunksSchema = z.object({
  chunks: z.array(z.string().trim().min(1).max(300)).min(1).max(30),
});

export interface CheckedCardInfo {
  id: string;
  chunk: string;
  due: string;
  fsrsState: number;
}

// POST /api/cards/check — Check which of the given chunks exist in user's FSRS deck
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

    const parsed = checkChunksSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid chunks payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const targetKeys = new Set<string>();
    for (const raw of parsed.data.chunks) {
      const key = normalizeChunkKey(raw);
      if (key) targetKeys.add(key);
    }

    const saved: Record<string, CheckedCardInfo> = Object.create(null);
    if (targetKeys.size === 0) {
      return NextResponse.json({ saved });
    }

    const userCards = await findSavedCards(session.user.id, targetKeys);

    for (const card of userCards) {
      const key = normalizeChunkKey(card.chunk);
      if (!saved[key]) {
        saved[key] = {
          id: card.id,
          chunk: card.chunk,
          due: card.due instanceof Date ? card.due.toISOString() : String(card.due),
          fsrsState: card.fsrsState,
        };
      }
    }

    return NextResponse.json({ saved });
  } catch (error) {
    return handleApiError(error, "Failed to check saved cards");
  }
}
