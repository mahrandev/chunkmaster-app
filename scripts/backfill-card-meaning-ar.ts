/**
 * Safe, Idempotent PostgreSQL `Card.meaningAr` Backfill Script.
 *
 * Populates missing `meaningAr` values (`null` or `""`) on legacy cards
 * without modifying FSRS review state, English `meaning`, `example`, or `wordType`.
 *
 * Lookup priority:
 *   1. Legacy embedded Arabic extracted via `splitLegacyBilingualMeaning(card.meaning, null)`.
 *   2. Curated corpus lookup keyed by `normalizeChunkKey()`:
 *      - `src/data/4000-essential-words.json` + `src/data/essential-words-ar.json` (main, then extra)
 *      - `8` Specialized Career JSONs (`meaning_ar`)
 *      - `src/data/listening-tracks.ts` (`keyChunks[].meaningAr`)
 *      - `src/data/shadowing-clips.ts` (`cues[].keyChunks[].meaningAr`)
 *      - Cached `AiExplanation` rows (`action: "translation_ar"`)
 *
 * Usage:
 *   npx tsx scripts/backfill-card-meaning-ar.ts --dry-run
 *   npx tsx scripts/backfill-card-meaning-ar.ts --apply
 */

import fs from "node:fs";
import path from "node:path";
import { sanitizeArabicTranslation } from "../src/lib/ai-translation";
import {
  normalizeChunkKey,
  splitLegacyBilingualMeaning,
} from "../src/lib/chunk-normalizer";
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

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;

function cleanArabicValue(raw?: string | null): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || !ARABIC_CHAR_REGEX.test(trimmed)) return null;
  const sanitized = sanitizeArabicTranslation(trimmed).trim();
  if (!sanitized || !ARABIC_CHAR_REGEX.test(sanitized)) return null;
  return sanitized.slice(0, 500);
}

interface CorpusEntry {
  id?: string;
  word: string;
  type?: string;
  meaning_ar?: string;
}

function buildStaticArabicMap(): Map<string, string> {
  const map = new Map<string, string>();

  const register = (rawChunk: string, rawAr?: string | null) => {
    const key = normalizeChunkKey(rawChunk);
    const cleaned = cleanArabicValue(rawAr);
    if (key && cleaned && !map.has(key)) {
      map.set(key, cleaned);
    }
  };

  // 1. Core Essential Words joined with essential-words-ar.json
  const essentialPath = path.resolve(process.cwd(), "src/data/4000-essential-words.json");
  const essentialArPath = path.resolve(process.cwd(), "src/data/essential-words-ar.json");
  const essentialRaw = JSON.parse(fs.readFileSync(essentialPath, "utf8")) as CorpusEntry[];
  const essentialArMap = fs.existsSync(essentialArPath)
    ? (JSON.parse(fs.readFileSync(essentialArPath, "utf8")) as Record<string, string>)
    : {};

  for (const entry of essentialRaw.filter((e) => e.type === "main")) {
    register(entry.word, (entry.id ? essentialArMap[entry.id] : undefined) ?? entry.meaning_ar);
  }
  for (const entry of essentialRaw.filter((e) => e.type !== "main")) {
    register(entry.word, (entry.id ? essentialArMap[entry.id] : undefined) ?? entry.meaning_ar);
  }

  // 2. Specialized Career JSONs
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
      register(entry.word, entry.meaning_ar);
    }
  }

  // 3. Guided Listening keyChunks
  for (const track of LISTENING_TRACKS) {
    for (const kc of track.keyChunks ?? []) {
      register(kc.chunk, kc.meaningAr);
    }
  }

  // 4. Shadowing keyChunks
  for (const clip of SHADOWING_CLIPS) {
    for (const cue of clip.cues ?? []) {
      for (const kc of cue.keyChunks ?? []) {
        register(kc.chunk, kc.meaningAr);
      }
    }
  }

  return map;
}

async function main() {
  loadEnvFile(path.resolve(process.cwd(), ".env.local"));
  loadEnvFile(path.resolve(process.cwd(), ".env"));

  const apply = process.argv.includes("--apply");
  const corpusMap = buildStaticArabicMap();
  console.log(`Loaded ${corpusMap.size} static Arabic mappings.`);

  const { prisma } = await import("../src/lib/prisma");

  try {
    // 5. Enrich lookup map from cached AiExplanation translation_ar rows
    const cachedRows = await prisma.aiExplanation.findMany({
      where: { action: "translation_ar" },
      select: { chunk: true, response: true },
    });
    let addedFromAiCache = 0;
    for (const row of cachedRows) {
      const key = normalizeChunkKey(row.chunk);
      if (!key || corpusMap.has(key)) continue;
      try {
        const parsed = JSON.parse(row.response) as { translationAr?: string };
        const cleaned = cleanArabicValue(parsed?.translationAr);
        if (cleaned) {
          corpusMap.set(key, cleaned);
          addedFromAiCache++;
        }
      } catch {
        // Skip malformed cache entries
      }
    }
    console.log(
      `Added ${addedFromAiCache} Arabic mappings from AiExplanation cache (${corpusMap.size} total).`
    );

    const missingCards = await prisma.card.findMany({
      where: {
        OR: [{ meaningAr: null }, { meaningAr: "" }],
      },
      select: {
        id: true,
        chunk: true,
        meaning: true,
        meaningAr: true,
      },
    });

    const updates: Array<{ id: string; chunk: string; meaningAr: string; source: string }> = [];
    let unmatched = 0;
    let fromLegacyMeaning = 0;
    let fromCorpus = 0;

    for (const card of missingCards) {
      const legacySplit = splitLegacyBilingualMeaning(card.meaning, null);
      const legacyAr = cleanArabicValue(legacySplit.meaningAr);
      if (legacyAr) {
        updates.push({
          id: card.id,
          chunk: card.chunk,
          meaningAr: legacyAr,
          source: "legacy_meaning",
        });
        fromLegacyMeaning++;
        continue;
      }

      const corpusAr = corpusMap.get(normalizeChunkKey(card.chunk));
      if (corpusAr) {
        updates.push({
          id: card.id,
          chunk: card.chunk,
          meaningAr: corpusAr,
          source: "corpus",
        });
        fromCorpus++;
      } else {
        unmatched++;
      }
    }

    const thoughSample = updates.filter(
      (u) => u.chunk.trim().toLowerCase() === "though"
    );

    console.log("\n=== Card.meaningAr Backfill Report ===");
    console.log(`Total missing      : ${missingCards.length}`);
    console.log(`Matched to upgrade : ${updates.length} (legacy_meaning: ${fromLegacyMeaning}, corpus: ${fromCorpus})`);
    console.log(`Unmatched (keep)   : ${unmatched}`);
    if (thoughSample.length > 0) {
      console.log(`"though" match     :`, thoughSample);
    }
    if (updates.length > 0) {
      console.log("Sample (first 10)  :", updates.slice(0, 10));
    }

    if (!apply) {
      console.log("\nDry-run only. Pass --apply to write changes to PostgreSQL.");
      return;
    }

    // Group IDs sharing the exact same meaningAr to minimize round-trips (no 5s $transaction timeout)
    const idsByMeaningAr = new Map<string, string[]>();
    for (const item of updates) {
      const list = idsByMeaningAr.get(item.meaningAr) ?? [];
      list.push(item.id);
      idsByMeaningAr.set(item.meaningAr, list);
    }

    const groups = Array.from(idsByMeaningAr.entries());
    const concurrency = 15;
    let cursor = 0;
    let updated = 0;

    async function worker() {
      while (cursor < groups.length) {
        const idx = cursor++;
        const [meaningAr, ids] = groups[idx];
        const result = await prisma.card.updateMany({
          where: { id: { in: ids } },
          data: { meaningAr },
        });
        updated += result.count;
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(concurrency, Math.max(1, groups.length)) }, () => worker())
    );

    console.log(
      `\nSuccessfully updated ${updated} cards in PostgreSQL (${groups.length} grouped updateMany calls).`
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Backfill error:", err);
  process.exit(1);
});
