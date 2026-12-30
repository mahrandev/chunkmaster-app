/**
 * Resumable AI Refinement Script for `src/data/4000-essential-words.json`.
 *
 * Targets ONLY `type === "main"` entries (3,600 core Essential words).
 * Updates `meaning`, `meaning_clean`, `example`, `example_clean`, and clears `image`.
 * Never modifies `type === "extra"` entries, `id`, `word`, `arabic`, `book`, `unit`, or `ipa`.
 * Never touches user cards in PostgreSQL or IndexedDB.
 *
 * Usage:
 *   npx tsx scripts/refine-words-data.ts --limit=50 --dry-run
 *   npx tsx scripts/refine-words-data.ts --apply --resume --batch-size=30 --concurrency=2
 *   npx tsx scripts/refine-words-data.ts --only-book=1 --apply
 */

import fs from "node:fs";
import path from "node:path";
import { generateContentWithFallback } from "../src/lib/ai-orchestrator";
import { extractJsonFromText } from "../src/lib/extract-json";
import {
  validateRefinedWordEntry,
  type RefinedWordCandidate,
} from "../src/lib/word-refinement-validator";

interface EssentialWordEntry {
  word: string;
  ipa?: string;
  meaning: string;
  meaning_clean?: string;
  example: string;
  example_clean?: string;
  image?: string;
  book: number;
  unit: number;
  type: "main" | "extra" | string;
  arabic?: string;
}

interface CheckpointFile {
  updatedAt: string;
  processedKeys: string[];
  updatedKeys: string[];
  failedValidations: Array<{ key: string; word: string; reasons: string[] }>;
}

interface SamplePreviewEntry {
  key: string;
  book: number;
  unit: number;
  word: string;
  before: {
    meaning: string;
    example: string;
  };
  after: {
    meaning_clean: string;
    example_clean: string;
  };
  valid: boolean;
  reasons: string[];
}

const DATA_FILE_PATH = path.resolve(process.cwd(), "src/data/4000-essential-words.json");
const CHECKPOINT_PATH = path.resolve(process.cwd(), "scripts/.refine-words-checkpoint.json");
const SAMPLE_OUTPUT_PATH = path.resolve(process.cwd(), "scripts/.refine-words-sample.json");

const FAST_REFINEMENT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
] as const;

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

function getEntryKey(entry: EssentialWordEntry): string {
  return `${entry.book}:${entry.unit}:${entry.word.trim().toLowerCase()}`;
}

function stripHtmlTags(raw: string): string {
  return raw.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}

function parseArgs(argv: string[]) {
  let limit: number | null = null;
  let batchSize = 25;
  let onlyBook: number | null = null;
  let dryRun = true;
  let apply = false;
  let resume = false;
  let concurrency = 2;
  let delayMs = 1500;

  for (const arg of argv) {
    if (arg === "--apply") {
      apply = true;
      dryRun = false;
    } else if (arg === "--dry-run") {
      dryRun = true;
      apply = false;
    } else if (arg === "--resume") {
      resume = true;
    } else if (arg.startsWith("--limit=")) {
      const parsed = Number.parseInt(arg.slice("--limit=".length), 10);
      if (Number.isFinite(parsed) && parsed > 0) limit = parsed;
    } else if (arg.startsWith("--batch-size=")) {
      const parsed = Number.parseInt(arg.slice("--batch-size=".length), 10);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 50) batchSize = parsed;
    } else if (arg.startsWith("--only-book=")) {
      const parsed = Number.parseInt(arg.slice("--only-book=".length), 10);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 6) onlyBook = parsed;
    } else if (arg.startsWith("--concurrency=")) {
      const parsed = Number.parseInt(arg.slice("--concurrency=".length), 10);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 5) concurrency = parsed;
    } else if (arg.startsWith("--delay-ms=")) {
      const parsed = Number.parseInt(arg.slice("--delay-ms=".length), 10);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 30000) delayMs = parsed;
    }
  }

  return { limit, batchSize, onlyBook, dryRun, apply, resume, concurrency, delayMs };
}

function buildRefinementPrompt(entries: EssentialWordEntry[]): string {
  const payload = entries.map((e) => ({
    word: e.word.trim(),
    original_meaning: stripHtmlTags(e.meaning),
    original_example: stripHtmlTags(e.example),
  }));

  return `You are a lexicographer refining English learner flashcard definitions and examples for CEFR A1-B2 Arab learners.

For EACH word in the input array below, output an item with:
- "word": the exact input "word" unchanged
- "meaning_clean": a clear, short, natural English definition (3 to 14 words, plain text, NO HTML tags, NO Arabic, and MUST NOT contain the target word itself)
- "example_clean": ONE modern, natural everyday English sentence (6 to 16 words, plain text, NO HTML tags, NO Arabic, single sentence only) that naturally includes the exact target word (case-insensitive exact match).

Return ONLY a valid JSON object with an "items" array matching the input order:
{
  "items": [
    {
      "word": "agree",
      "meaning_clean": "To share the same opinion or decision with someone else.",
      "example_clean": "Both managers quickly agree on the new budget plan for next year."
    }
  ]
}

Input words:
${JSON.stringify(payload, null, 2)}`;
}

function extractRefinedItems(rawText: string): unknown[] | null {
  const trimmed = rawText.trim();
  const tryParse = (candidate: string): unknown[] | null => {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (Array.isArray(parsed)) return parsed;
      if (
        parsed &&
        typeof parsed === "object" &&
        "items" in parsed &&
        Array.isArray((parsed as { items?: unknown }).items)
      ) {
        return (parsed as { items: unknown[] }).items;
      }
    } catch {
      // ignore
    }
    return null;
  };

  const direct = tryParse(trimmed);
  if (direct) return direct;

  const codeBlockMatch = trimmed.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/i);
  if (codeBlockMatch) {
    const fenced = tryParse(codeBlockMatch[1].trim());
    if (fenced) return fenced;
  }

  const obj = extractJsonFromText(trimmed);
  if (obj && "items" in obj && Array.isArray(obj.items)) {
    return obj.items;
  }

  const arrStart = trimmed.indexOf("[");
  const arrEnd = trimmed.lastIndexOf("]");
  if (arrStart !== -1 && arrEnd > arrStart) {
    const sliced = tryParse(trimmed.slice(arrStart, arrEnd + 1));
    if (sliced) return sliced;
  }

  return null;
}

async function run() {
  loadEnvFile(path.resolve(process.cwd(), ".env.local"));
  loadEnvFile(path.resolve(process.cwd(), ".env"));

  const args = parseArgs(process.argv.slice(2));
  const geminiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim() || "";

  if (!geminiKey && !openRouterKey) {
    console.error("Missing GEMINI_API_KEY and OPENROUTER_API_KEY in environment.");
    process.exit(1);
  }

  const rawContent = fs.readFileSync(DATA_FILE_PATH, "utf8");
  const allEntries = JSON.parse(rawContent) as EssentialWordEntry[];

  let checkpoint: CheckpointFile = {
    updatedAt: new Date().toISOString(),
    processedKeys: [],
    updatedKeys: [],
    failedValidations: [],
  };
  if (args.resume && fs.existsSync(CHECKPOINT_PATH)) {
    checkpoint = JSON.parse(fs.readFileSync(CHECKPOINT_PATH, "utf8")) as CheckpointFile;
  }
  const processedSet = new Set(checkpoint.processedKeys);
  const updatedSet = new Set(checkpoint.updatedKeys);

  const candidateIndices: number[] = [];
  for (let i = 0; i < allEntries.length; i++) {
    const entry = allEntries[i];
    if (entry.type !== "main") continue;
    if (args.onlyBook !== null && entry.book !== args.onlyBook) continue;
    if (args.resume && processedSet.has(getEntryKey(entry))) continue;
    candidateIndices.push(i);
    if (args.limit !== null && candidateIndices.length >= args.limit) break;
  }

  console.log(
    `[refine-words] mode=${args.apply ? "APPLY" : "DRY-RUN"} total=${candidateIndices.length} batchSize=${args.batchSize} concurrency=${args.concurrency} delayMs=${args.delayMs} onlyBook=${args.onlyBook ?? "all"}`
  );

  if (candidateIndices.length === 0) {
    console.log("[refine-words] Nothing to process.");
    return;
  }

  const batches: Array<{ batchIdx: number; sliceIndices: number[] }> = [];
  for (let offset = 0; offset < candidateIndices.length; offset += args.batchSize) {
    batches.push({
      batchIdx: Math.floor(offset / args.batchSize),
      sliceIndices: candidateIndices.slice(offset, offset + args.batchSize),
    });
  }

  const samples: SamplePreviewEntry[] = [];
  let updatedCount = 0;
  let invalidCount = 0;
  let errorBatches = 0;
  let writeChain = Promise.resolve();

  const enqueuePersist = () => {
    if (!args.apply) return Promise.resolve();
    writeChain = writeChain.then(() => {
      checkpoint.processedKeys = Array.from(processedSet);
      checkpoint.updatedKeys = Array.from(updatedSet);
      checkpoint.updatedAt = new Date().toISOString();
      fs.writeFileSync(DATA_FILE_PATH, JSON.stringify(allEntries, null, 2) + "\n", "utf8");
      fs.writeFileSync(CHECKPOINT_PATH, JSON.stringify(checkpoint, null, 2) + "\n", "utf8");
    });
    return writeChain;
  };

  let nextBatchCursor = 0;
  const workerCount = Math.min(args.concurrency, batches.length);

  await Promise.all(
    Array.from({ length: workerCount }, async (_, workerIdx) => {
      while (true) {
        const cursor = nextBatchCursor++;
        if (cursor >= batches.length) break;

        const { batchIdx, sliceIndices } = batches[cursor];
        const batchEntries = sliceIndices.map((idx) => allEntries[idx]);
        const primaryModel = FAST_REFINEMENT_MODELS[batchIdx % FAST_REFINEMENT_MODELS.length];

        console.log(
          `[refine-words] [w${workerIdx + 1}] Batch ${batchIdx + 1}/${batches.length} (${batchEntries.length} words) via ${primaryModel}`
        );

        try {
          const prompt = buildRefinementPrompt(batchEntries);
          const { text } = await generateContentWithFallback(geminiKey, primaryModel, prompt, {
            responseMimeType: "application/json",
            tier: "light",
          });

          if (!text) {
            throw new Error("AI service returned empty response");
          }

          const parsed = extractRefinedItems(text);
          if (!parsed) {
            throw new Error("AI response did not contain a valid items array");
          }

          const byWord = new Map<string, RefinedWordCandidate>();
          for (const item of parsed) {
            if (
              item &&
              typeof item === "object" &&
              typeof (item as RefinedWordCandidate).word === "string" &&
              typeof (item as RefinedWordCandidate).meaning_clean === "string" &&
              typeof (item as RefinedWordCandidate).example_clean === "string"
            ) {
              const cand = item as RefinedWordCandidate;
              byWord.set(cand.word.trim().toLowerCase(), cand);
            }
          }

          for (let j = 0; j < sliceIndices.length; j++) {
            const entryIndex = sliceIndices[j];
            const entry = allEntries[entryIndex];
            const key = getEntryKey(entry);
            const cand = byWord.get(entry.word.trim().toLowerCase());

            if (!cand) {
              invalidCount++;
              checkpoint.failedValidations.push({
                key,
                word: entry.word,
                reasons: ["missing_from_ai_batch"],
              });
              continue;
            }

            const meaningClean = stripHtmlTags(cand.meaning_clean);
            const exampleClean = stripHtmlTags(cand.example_clean);
            const validation = validateRefinedWordEntry(entry.word, meaningClean, exampleClean);

            if (args.dryRun) {
              samples.push({
                key,
                book: entry.book,
                unit: entry.unit,
                word: entry.word,
                before: {
                  meaning: entry.meaning,
                  example: entry.example,
                },
                after: {
                  meaning_clean: meaningClean,
                  example_clean: exampleClean,
                },
                valid: validation.valid,
                reasons: validation.reasons,
              });
            }

            if (!validation.valid) {
              invalidCount++;
              checkpoint.failedValidations.push({
                key,
                word: entry.word,
                reasons: validation.reasons,
              });
              continue;
            }

            updatedCount++;
            if (args.apply) {
              entry.meaning = meaningClean;
              entry.meaning_clean = meaningClean;
              entry.example = exampleClean;
              entry.example_clean = exampleClean;
              entry.image = "";
              updatedSet.add(key);
            }
            processedSet.add(key);
          }

          await enqueuePersist();
          console.log(
            `[refine-words] Batch ${batchIdx + 1}/${batches.length} committed (processed=${processedSet.size}/3600)`
          );
        } catch (err) {
          errorBatches++;
          console.error(
            `[refine-words] Batch ${batchIdx + 1} failed:`,
            err instanceof Error ? err.message : String(err)
          );
        }

        if (args.delayMs > 0) {
          await sleep(args.delayMs);
        }
      }
    })
  );

  await writeChain;

  if (args.dryRun) {
    fs.writeFileSync(
      SAMPLE_OUTPUT_PATH,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          totalTargeted: candidateIndices.length,
          validCount: updatedCount,
          invalidCount,
          errorBatches,
          samples,
        },
        null,
        2
      ) + "\n",
      "utf8"
    );
    console.log(`[refine-words] Dry-run sample saved to ${SAMPLE_OUTPUT_PATH}`);
  }

  console.log(
    `[refine-words] Done. valid=${updatedCount} invalid=${invalidCount} errorBatches=${errorBatches} totalProcessed=${processedSet.size}`
  );
}

run().catch((err) => {
  console.error("[refine-words] Fatal error:", err);
  process.exit(1);
});
