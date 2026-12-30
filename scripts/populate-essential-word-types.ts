/**
 * Resumable $0 AI Batch Classification Script for `src/data/4000-essential-words.json`.
 *
 * Populates canonical `wordType` (part of speech) on all 3,871 entries
 * (3,600 `main` + 271 `extra`) using each entry's exact `word + meaning_clean + example_clean`
 * so homographs (e.g. `present`, `record`, `close`, `object`) receive the exact POS used.
 *
 * Usage:
 *   npx tsx scripts/populate-essential-word-types.ts --dry-run --limit=60
 *   npx tsx scripts/populate-essential-word-types.ts --apply --resume --batch-size=60 --concurrency=2
 *   npx tsx scripts/populate-essential-word-types.ts --verify-only
 */

import fs from "node:fs";
import path from "node:path";
import { generateContentWithFallback } from "../src/lib/ai-orchestrator";
import { getGeminiModelForTask, hasAnyLlmProviderConfigured } from "../src/lib/ai-models";
import { extractJsonFromText } from "../src/lib/extract-json";
import {
  CANONICAL_WORD_TYPES,
  isCanonicalWordType,
  normalizeWordType,
  type CanonicalWordType,
} from "../src/lib/word-type";

interface EssentialEntry {
  id: string;
  word: string;
  type: "main" | "extra" | string;
  book?: number;
  unit?: number;
  meaning_clean?: string;
  meaning?: string;
  example_clean?: string;
  example?: string;
  wordType?: string;
  [key: string]: unknown;
}

interface CheckpointData {
  updatedAt: string;
  results: Record<string, CanonicalWordType>;
  verifiedFlaggedIds: string[];
}

const DATA_PATH = path.resolve(process.cwd(), "src/data/4000-essential-words.json");
const CHECKPOINT_PATH = path.resolve(process.cwd(), "scripts/.word-type-checkpoint.json");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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

function parseArgs(argv: string[]) {
  const args = {
    apply: false,
    dryRun: false,
    resume: false,
    verifyOnly: false,
    batchSize: 60,
    concurrency: 2,
    limit: 0,
  };

  for (const arg of argv) {
    if (arg === "--apply") args.apply = true;
    else if (arg === "--dry-run") args.dryRun = true;
    else if (arg === "--resume") args.resume = true;
    else if (arg === "--verify-only") args.verifyOnly = true;
    else if (arg.startsWith("--batch-size=")) {
      args.batchSize = Math.max(10, Math.min(100, Number(arg.split("=")[1]) || 60));
    } else if (arg.startsWith("--concurrency=")) {
      args.concurrency = Math.max(1, Math.min(4, Number(arg.split("=")[1]) || 2));
    } else if (arg.startsWith("--limit=")) {
      args.limit = Math.max(0, Number(arg.split("=")[1]) || 0);
    }
  }

  return args;
}

function loadCheckpoint(): CheckpointData {
  if (!fs.existsSync(CHECKPOINT_PATH)) {
    return { updatedAt: new Date().toISOString(), results: {}, verifiedFlaggedIds: [] };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(CHECKPOINT_PATH, "utf8")) as Partial<CheckpointData>;
    return {
      updatedAt: raw.updatedAt ?? new Date().toISOString(),
      results: raw.results && typeof raw.results === "object" ? raw.results : {},
      verifiedFlaggedIds: Array.isArray(raw.verifiedFlaggedIds) ? raw.verifiedFlaggedIds : [],
    };
  } catch {
    return { updatedAt: new Date().toISOString(), results: {}, verifiedFlaggedIds: [] };
  }
}

function saveCheckpoint(data: CheckpointData) {
  data.updatedAt = new Date().toISOString();
  fs.writeFileSync(CHECKPOINT_PATH, JSON.stringify(data, null, 2), "utf8");
}

function buildPrompt(entries: EssentialEntry[], isReverify = false): string {
  const compact = entries.map((e) => ({
    id: e.id,
    word: e.word,
    meaning: (e.meaning_clean || e.meaning || "").trim().slice(0, 180),
    example: (e.example_clean || e.example || "").trim().slice(0, 180),
    ...(isReverify && e.wordType ? { current: e.wordType } : {}),
  }));

  return `You are an expert English lexicographer.
Classify each vocabulary entry's part of speech based strictly on its exact given "meaning" and "example" (critical for homographs like "present", "record", "close", "lead", "object").
${isReverify ? "NOTE: A linguistic check flagged these entries as possible mismatches. Re-check carefully against their exact meaning and example!\n" : ""}
Allowed values (use ONLY these exact strings, never "N/A"):
${CANONICAL_WORD_TYPES.map((t) => `"${t}"`).join(", ")}

Rules:
- Single verb (definition often starts with "To ...") -> "Verb"
- Multi-word verb + particle with idiomatic meaning (e.g. "give up", "look after") -> "Phrasal Verb"
- Concrete/abstract thing, person, month, place, state -> "Noun"
- Describes a noun (e.g. "Having...", "Feeling...", "Very...") -> "Adjective"
- Modifies a verb/adjective (often ends in -ly) -> "Adverb"
- Preposition ("above", "between", "through" when relating nouns) -> "Preposition"
- Conjunction ("although", "because", "unless") -> "Conjunction"
- Pronoun ("someone", "themselves") -> "Pronoun"
- Determiner/quantifier ("several", "neither", "each") -> "Determiner"
- Interjection/exclamation ("alas", "cheers", "wow") -> "Interjection"
- Idiom -> "Idiom"
- Multi-word non-idiomatic expression/collocation -> "Phrase"

Return ONLY a valid JSON object of the exact form:
{ "results": { "<id>": "<AllowedValue>", ... } }
Include every single id from the input (${entries.length} ids).

Entries:
${JSON.stringify(compact)}`;
}

async function classifyBatch(
  entries: EssentialEntry[],
  apiKey: string,
  model: string,
  isReverify = false
): Promise<Record<string, CanonicalWordType>> {
  const prompt = buildPrompt(entries, isReverify);
  const validIds = new Set(entries.map((e) => e.id));

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await generateContentWithFallback(apiKey, model, prompt, {
        responseMimeType: "application/json",
        tier: "light",
      });
      const rawText = response.text ?? "";
      const parsed = extractJsonFromText(rawText) as Record<string, unknown> | null;
      if (!parsed || typeof parsed !== "object") {
        throw new Error("Invalid JSON response");
      }

      const rawMap =
        parsed.results && typeof parsed.results === "object" && !Array.isArray(parsed.results)
          ? (parsed.results as Record<string, unknown>)
          : parsed;

      const accepted: Record<string, CanonicalWordType> = {};
      for (const [id, rawType] of Object.entries(rawMap)) {
        if (!validIds.has(id) || typeof rawType !== "string") continue;
        const normalized = normalizeWordType(rawType);
        if (normalized !== "N/A") {
          accepted[id] = normalized;
        }
      }

      if (Object.keys(accepted).length >= Math.floor(entries.length * 0.85)) {
        return accepted;
      }
      throw new Error(
        `Incomplete batch response (${Object.keys(accepted).length}/${entries.length})`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[Attempt ${attempt}/3] Batch failed (${entries.length} items): ${msg}`);
      if (attempt < 3) {
        await sleep(1500 * attempt);
      } else {
        throw err;
      }
    }
  }

  return {};
}

function findSuspiciousEntries(entries: EssentialEntry[]): EssentialEntry[] {
  const suspicious: EssentialEntry[] = [];
  for (const entry of entries) {
    const wt = entry.wordType;
    const word = entry.word.trim();
    const meaning = (entry.meaning_clean || entry.meaning || "").trim();

    if (!wt || !isCanonicalWordType(wt)) {
      suspicious.push(entry);
      continue;
    }

    const startsWithToVerb = /^To\s+[a-z]{2,}\b/.test(meaning);
    const startsWithArticle = /^(A|An|The)\s+[a-z]/i.test(meaning);
    const hasSpaces = /\s+/.test(word);

    if (startsWithToVerb && (wt === "Noun" || wt === "Adjective" || wt === "Adverb")) {
      suspicious.push(entry);
    } else if (
      startsWithArticle &&
      !meaning.toLowerCase().includes("action of") &&
      !meaning.toLowerCase().includes("way of") &&
      wt === "Verb"
    ) {
      suspicious.push(entry);
    } else if (hasSpaces && (wt === "Verb" || wt === "Adjective" || wt === "Adverb")) {
      suspicious.push(entry);
    }
  }
  return suspicious;
}

function printSummary(entries: EssentialEntry[]) {
  let mainTotal = 0;
  let mainValid = 0;
  let extraTotal = 0;
  let extraValid = 0;
  const dist: Record<string, number> = {};
  const invalidIds: string[] = [];

  for (const e of entries) {
    const valid = isCanonicalWordType(e.wordType);
    if (e.type === "main") {
      mainTotal++;
      if (valid) mainValid++;
    } else {
      extraTotal++;
      if (valid) extraValid++;
    }
    if (valid) {
      dist[e.wordType as string] = (dist[e.wordType as string] ?? 0) + 1;
    } else {
      invalidIds.push(`${e.id} (${e.word}): ${String(e.wordType)}`);
    }
  }

  console.log("\n=== Word Type Coverage Summary ===");
  console.log(`Main entries : ${mainValid} / ${mainTotal} valid`);
  console.log(`Extra entries: ${extraValid} / ${extraTotal} valid`);
  console.log(`Total entries: ${mainValid + extraValid} / ${entries.length} valid`);
  console.log("Distribution :", dist);
  if (invalidIds.length > 0) {
    console.log(`Missing/Invalid (${invalidIds.length}):`, invalidIds.slice(0, 20));
  }
  return { mainValid, mainTotal, extraValid, extraTotal, invalidCount: invalidIds.length };
}

async function main() {
  loadEnvFile(path.resolve(process.cwd(), ".env.local"));
  loadEnvFile(path.resolve(process.cwd(), ".env"));

  const args = parseArgs(process.argv.slice(2));
  const entries = JSON.parse(fs.readFileSync(DATA_PATH, "utf8")) as EssentialEntry[];

  if (args.verifyOnly) {
    const stats = printSummary(entries);
    if (stats.mainValid !== stats.mainTotal || stats.extraValid !== stats.extraTotal) {
      process.exit(1);
    }
    return;
  }

  if (!hasAnyLlmProviderConfigured()) {
    console.error("No LLM provider configured in .env.local / .env");
    process.exit(1);
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const model = getGeminiModelForTask("light");
  const checkpoint = args.resume
    ? loadCheckpoint()
    : { updatedAt: new Date().toISOString(), results: {}, verifiedFlaggedIds: [] };

  // Seed checkpoint from any already-valid values in JSON
  for (const e of entries) {
    if (isCanonicalWordType(e.wordType) && !checkpoint.results[e.id]) {
      checkpoint.results[e.id] = e.wordType;
    }
  }

  const missing = entries.filter((e) => !isCanonicalWordType(checkpoint.results[e.id]));
  const targets = args.limit > 0 ? missing.slice(0, args.limit) : missing;

  console.log(
    `Loaded ${entries.length} entries (${entries.filter((e) => e.type === "main").length} main).` +
      ` Already classified: ${entries.length - missing.length}. Remaining: ${missing.length}. Processing: ${targets.length}.`
  );

  // Batch process remaining entries
  const batches: EssentialEntry[][] = [];
  for (let i = 0; i < targets.length; i += args.batchSize) {
    batches.push(targets.slice(i, i + args.batchSize));
  }

  let cursor = 0;
  let completedBatches = 0;
  async function worker() {
    while (cursor < batches.length) {
      const idx = cursor++;
      const batch = batches[idx];
      const mapped = await classifyBatch(batch, apiKey, model, false);
      let added = 0;
      for (const [id, wt] of Object.entries(mapped)) {
        checkpoint.results[id] = wt;
        added++;
      }
      completedBatches++;
      console.log(
        `[Batch ${completedBatches}/${batches.length}] Classified ${added}/${batch.length} entries.`
      );
      if (args.apply) {
        saveCheckpoint(checkpoint);
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(args.concurrency, Math.max(1, batches.length)) }, () => worker())
  );

  // Apply classified results in memory
  for (const e of entries) {
    if (isCanonicalWordType(checkpoint.results[e.id])) {
      e.wordType = checkpoint.results[e.id];
    }
  }

  // Catch stragglers missed by partial batch responses (e.g. 55/60)
  const stragglers =
    args.limit > 0
      ? []
      : entries.filter((e) => !isCanonicalWordType(e.wordType));
  if (stragglers.length > 0) {
    console.log(`\nRunning straggler pass for ${stragglers.length} missing entries...`);
    for (let i = 0; i < stragglers.length; i += 30) {
      const slice = stragglers.slice(i, i + 30);
      const mapped = await classifyBatch(slice, apiKey, model, false);
      for (const [id, wt] of Object.entries(mapped)) {
        checkpoint.results[id] = wt;
      }
      if (args.apply) saveCheckpoint(checkpoint);
    }
    for (const e of entries) {
      if (isCanonicalWordType(checkpoint.results[e.id])) {
        e.wordType = checkpoint.results[e.id];
      }
    }
  }

  // Linguistic sanity cross-check pass (once per entry)
  if (args.apply && args.limit === 0) {
    const flagged = findSuspiciousEntries(entries).filter(
      (e) => !checkpoint.verifiedFlaggedIds.includes(e.id)
    );
    if (flagged.length > 0) {
      console.log(`\nLinguistic cross-check flagged ${flagged.length} entries for re-verification...`);
      for (let i = 0; i < flagged.length; i += 40) {
        const slice = flagged.slice(i, i + 40);
        try {
          const mapped = await classifyBatch(slice, apiKey, model, true);
          let changed = 0;
          for (const entry of slice) {
            const nextWt = mapped[entry.id];
            if (nextWt && nextWt !== entry.wordType) {
              console.log(`  Updated ${entry.word} (${entry.id}): ${entry.wordType} -> ${nextWt}`);
              entry.wordType = nextWt;
              checkpoint.results[entry.id] = nextWt;
              changed++;
            }
            checkpoint.verifiedFlaggedIds.push(entry.id);
          }
          console.log(`  Re-verified ${slice.length} flagged items (${changed} corrected).`);
          saveCheckpoint(checkpoint);
        } catch (err) {
          console.warn("Re-verification slice failed:", err);
        }
      }
    }
  }

  const stats = printSummary(entries);

  if (args.apply && !args.dryRun) {
    fs.writeFileSync(DATA_PATH, `${JSON.stringify(entries, null, 2)}\n`, "utf8");
    console.log(`\nWrote updated dataset to ${DATA_PATH}`);
    if (stats.invalidCount === 0 && fs.existsSync(CHECKPOINT_PATH)) {
      fs.unlinkSync(CHECKPOINT_PATH);
      console.log("Removed temporary checkpoint file (100% complete).");
    }
  } else {
    console.log("\nDry-run mode: JSON file not modified.");
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
