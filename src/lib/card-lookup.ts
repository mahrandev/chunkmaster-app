import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { normalizeChunkKey } from "./chunk-key";

type Match = { id: string; chunk: string; due: Date; fsrsState: number };

// The index deliberately ignores separators. Always verify exact keys in JS
// so "re-sign" and "resign" cannot be mistaken for the same card.
export async function findSavedCards(userId: string, keys: ReadonlySet<string>, client: Prisma.TransactionClient = prisma) {
  if (!keys.size) return [];
  const candidates = Array.from(keys, key => key.replace(/[^a-z0-9\u0600-\u06ff]/g, "").slice(0, 128));
  const rows = await client.$queryRaw<Match[]>`
    SELECT "id", "chunk", "due", "fsrsState" FROM "Card"
    WHERE "userId" = ${userId}
      AND left(regexp_replace(lower(translate("chunk" COLLATE "C", U&'\\212A', 'k')), U&'[^a-z0-9\\0600-\\06FF]', '', 'g'), 128)
        = ANY(${candidates}::text[])
  `;
  return rows.filter(row => keys.has(normalizeChunkKey(row.chunk)));
}
