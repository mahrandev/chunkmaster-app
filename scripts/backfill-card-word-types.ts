/**
 * Safe, Idempotent PostgreSQL `Card.wordType` Backfill Script.
 *
 * Upgrades existing user cards whose `wordType` is `"N/A"`, empty, `"Word"`,
 * or non-canonical (e.g. `"noun phrase"` -> `"Phrase"`), using:
 *   1. Direct normalization via `normalizeWordType()` if the row already has a non-empty raw tag.
 *   2. Exact `normalizeChunkKey()` lookup against our curated 100%-covered datasets:
 *      - `src/data/4000-essential-words.json` (3,871 entries)
 *      - `8` Specialized Career JSONs (1,600 entries)
 *      - `src/data/listening-tracks.ts` (881 keyChunks)
 *      - `src/data/shadowing-clips.ts` (216 keyChunks)
 *
 * NEVER modifies FSRS review state, meanings, examples, or timestamps.
 *
 * Usage:
 *   npx tsx scripts/backfill-card-word-types.ts --dry-run
 *   npx tsx scripts/backfill-card-word-types.ts --apply
 */

import fs from "node:fs";
import path from "node:path";
import { normalizeChunkKey } from "../src/lib/chunk-normalizer";
import {
  isCanonicalWordType,
  normalizeWordType,
  type CanonicalWordType,
} from "../src/lib/word-type";
import { LISTENING_TRACKS } from "../src/data/listening-tracks";
import { SHADOWING_CLIPS } from "../src/data/shadowing-clips";

function loadEnvFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = line.slice(0, eqIndex).trim();
    let value = line.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

interface CorpusEntry {
  word: string;
  wordType?: string;
}

function buildCorpusWordTypeMap(): Map<string, CanonicalWordType> {
  const map = new Map<string, CanonicalWordType>();

  const register = (rawChunk: string, rawType?: string | null) => {
    const key = normalizeChunkKey(rawChunk);
    const normalized = normalizeWordType(rawType);
    if (key && normalized !== "N/A" && !map.has(key)) {
      map.set(key, normalized);
    }
  };

  // 1. Core Essential Words (3,871 entries; main entries first)
  const essentialPath = path.resolve(process.cwd(), "src/data/4000-essential-words.json");
  const essentialRaw = JSON.parse(fs.readFileSync(essentialPath, "utf8")) as Array<
    CorpusEntry & { type?: string }
  >;
  for (const entry of essentialRaw.filter((e) => e.type === "main")) {
    register(entry.word, entry.wordType);
  }
  for (const entry of essentialRaw.filter((e) => e.type !== "main")) {
    register(entry.word, entry.wordType);
  }

  // 2. Specialized Career JSONs (1,600 entries)
  const specializedFiles = [
    "academic-words.json",
    "business-words.json",
    "conversational-words.json",
    "customer-words.json",
    "legal-words.json",
    "medicine-words.json",
    "tech-words.json",
    "tourism-words.json",
  ];
  for (const file of specializedFiles) {
    const filePath = path.resolve(process.cwd(), "src/data", file);
    if (!fs.existsSync(filePath)) continue;
    const entries = JSON.parse(fs.readFileSync(filePath, "utf8")) as CorpusEntry[];
    for (const entry of entries) {
      register(entry.word, entry.wordType);
    }
  }

  // 3. Guided Listening keyChunks
  for (const track of LISTENING_TRACKS) {
    for (const kc of track.keyChunks ?? []) {
      register(kc.chunk, kc.wordType);
    }
  }

  // 4. Shadowing keyChunks
  for (const clip of SHADOWING_CLIPS) {
    for (const cue of clip.cues ?? []) {
      for (const kc of cue.keyChunks ?? []) {
        register(kc.chunk, kc.wordType);
      }
    }
  }

  return map;
}

async function main() {
  loadEnvFile(path.resolve(process.cwd(), ".env.local"));
  loadEnvFile(path.resolve(process.cwd(), ".env"));

  const apply = process.argv.includes("--apply");
  const corpusMap = buildCorpusWordTypeMap();
  console.log(`Loaded ${corpusMap.size} unique normalized word->wordType mappings.`);

  const { prisma } = await import("../src/lib/prisma");

  try {
    const cards = await prisma.card.findMany({
      select: {
        id: true,
        chunk: true,
        wordType: true,
      },
    });

    const updates: Array<{ id: string; chunk: string; from: string; to: CanonicalWordType }> = [];
    let alreadyCanonical = 0;
    let unmatched = 0;

    for (const card of cards) {
      if (isCanonicalWordType(card.wordType)) {
        alreadyCanonical++;
        continue;
      }

      const directNormalized = normalizeWordType(card.wordType);
      const target =
        directNormalized !== "N/A"
          ? directNormalized
          : corpusMap.get(normalizeChunkKey(card.chunk));

      if (target) {
        updates.push({
          id: card.id,
          chunk: card.chunk,
          from: card.wordType || "",
          to: target,
        });
      } else {
        unmatched++;
      }
    }

    const byTarget: Record<string, number> = {};
    for (const u of updates) {
      byTarget[u.to] = (byTarget[u.to] ?? 0) + 1;
    }

    console.log("\n=== Card.wordType Backfill Report ===");
    console.log(`Total DB cards     : ${cards.length}`);
    console.log(`Already canonical  : ${alreadyCanonical}`);
    console.log(`To upgrade         : ${updates.length}`);
    console.log(`Unmatched (keep)   : ${unmatched}`);
    console.log("Target breakdown   :", byTarget);
    if (updates.length > 0) {
      console.log("Sample (first 10)  :", updates.slice(0, 10));
    }

    if (!apply) {
      console.log("\nDry-run only. Pass --apply to write changes to PostgreSQL.");
      return;
    }

    let updated = 0;
    const idsByTarget = new Map<CanonicalWordType, string[]>();
    for (const item of updates) {
      const list = idsByTarget.get(item.to) ?? [];
      list.push(item.id);
      idsByTarget.set(item.to, list);
    }

    const batchSize = 500;
    for (const [targetType, ids] of idsByTarget.entries()) {
      for (let i = 0; i < ids.length; i += batchSize) {
        const idSlice = ids.slice(i, i + batchSize);
        const result = await prisma.card.updateMany({
          where: { id: { in: idSlice } },
          data: { wordType: targetType },
        });
        updated += result.count;
      }
      console.log(`  Updated ${targetType}: ${ids.length} cards`);
    }

    console.log(`\nSuccessfully updated ${updated} cards in PostgreSQL.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Backfill error:", err);
  process.exit(1);
});
