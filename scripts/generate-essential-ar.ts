/**
 * Offline script to populate Arabic meanings across:
 *   1. All 8 Specialized Career Track JSON files (`meaning_ar` on `type === "main"` entries)
 *   2. `src/data/essential-words-ar.json` (keyed by `EssentialWord.id` for `type === "main"`)
 *
 * Uses multi-model Gemini quota rotation (`gemini-3.5-flash-lite`, `gemini-3.8-flash`,
 * `gemini-helium`, `gemini-3.1-flash-lite`) via `GEMINI_BATCH_ROTATION_MODELS`
 * with OpenRouter free-tier fallback.
 *
 * Usage:
 *   npx tsx scripts/generate-essential-ar.ts --target=specialized
 *   npx tsx scripts/generate-essential-ar.ts --target=essential
 *   npx tsx scripts/generate-essential-ar.ts --target=all
 */

import fs from "node:fs";
import path from "node:path";
import { extractJsonFromText } from "@/lib/extract-json";
import { generateContentWithGemini } from "@/lib/gemini";
import { GEMINI_BATCH_ROTATION_MODELS } from "@/lib/ai-models";
import { generateContentWithOpenRouter } from "@/lib/openrouter";
import type { EssentialWord, SpecializedWordEntry } from "@/types";

const DATA_DIR = path.join(process.cwd(), "src", "data");
const ESSENTIAL_PATH = path.join(DATA_DIR, "4000-essential-words.json");
const ESSENTIAL_AR_PATH = path.join(DATA_DIR, "essential-words-ar.json");

const SPECIALIZED_FILES: Array<{ filename: string; domainGuide: string }> = [
  {
    filename: "legal-words.json",
    domainGuide:
      "Legal English (contracts, litigation, courts, compliance). Use established formal Arabic legal terminology (e.g., breach of contract = الإخلال بالعقد, due diligence = العناية الواجبة, plaintiff = المدعي).",
  },
  {
    filename: "medicine-words.json",
    domainGuide:
      "Medicine & Healthcare (anatomy, symptoms, nursing, clinical diagnosis, treatments). Use clear standard Arabic medical terminology understood by doctors, nurses, and patients.",
  },
  {
    filename: "tech-words.json",
    domainGuide:
      "Software Engineering, Cloud, Networking & IT. Use accurate Arabic technical terminology and keep standard industry acronyms in parentheses only where helpful (e.g., source code = الشيفرة المصدرية, pull request = طلب دمج التعديلات البرمجية).",
  },
  {
    filename: "business-words.json",
    domainGuide:
      "Business, Management, Finance & Meetings. Use polished corporate Arabic equivalents (e.g., stakeholder = صاحب مصلحة / طرف معني, return on investment = العائد على الاستثمار).",
  },
  {
    filename: "customer-words.json",
    domainGuide:
      "Customer Service, Call Center & Hospitality. Use polite, natural professional Arabic phrasing used in support teams and client care.",
  },
  {
    filename: "academic-words.json",
    domainGuide:
      "Academic English, Research, IELTS & University Writing. Use precise scholarly Arabic terms.",
  },
  {
    filename: "tourism-words.json",
    domainGuide:
      "Tourism, Travel, Airports & Hotels. Use clear standard Arabic travel and hospitality terms.",
  },
  {
    filename: "conversational-words.json",
    domainGuide:
      "Everyday Conversational Idioms, Phrasal Verbs & Spoken Chunks. Give the natural idiomatic Arabic equivalent meaning, NOT a literal word-for-word translation.",
  },
];

const ARABIC_CHAR_REGEX = /[\u0600-\u06FF]/;
const PLACEHOLDER_REGEX = /\b(todo|tbd|n\/a|null|undefined|placeholder|unknown)\b|\?\?\?/i;
const SPECIALIZED_BATCH_SIZE = 50;
const ESSENTIAL_BATCH_SIZE = 60;
const INTER_BATCH_PAUSE_MS = 800;

const exhaustedGeminiModels = new Set<string>();

function loadDotEnvIntoProcess() {
  for (const file of [".env.local", ".env"]) {
    try {
      const content = fs.readFileSync(path.join(process.cwd(), file), "utf8");
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith("#")) continue;
        const eqIdx = line.indexOf("=");
        if (eqIdx <= 0) continue;
        const key = line.slice(0, eqIdx).trim();
        let value = line.slice(eqIdx + 1).trim();
        if (
          (value.startsWith('"') && value.endsWith('"')) ||
          (value.startsWith("'") && value.endsWith("'"))
        ) {
          value = value.slice(1, -1);
        }
        if (!(key in process.env)) {
          process.env[key] = value;
        }
      }
    } catch {
      // Optional env file
    }
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeArabicMeaning(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw
    .replace(/\u06CC/g, "\u064A")
    .replace(/\u06A9/g, "\u0643")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || cleaned.length > 140) return null;
  if (!ARABIC_CHAR_REGEX.test(cleaned)) return null;
  if (PLACEHOLDER_REGEX.test(cleaned)) return null;
  return cleaned;
}

function parseTargetArg(): "specialized" | "essential" | "all" {
  const arg = process.argv.find((item) => item.startsWith("--target="));
  const value = arg?.split("=")[1]?.trim();
  if (value === "specialized" || value === "essential" || value === "all") {
    return value;
  }
  return "all";
}

function isDailyOrMissingModelError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("perday") ||
    lower.includes("per_day") ||
    lower.includes("404") ||
    lower.includes("not_found") ||
    lower.includes("not found") ||
    lower.includes("limit: 0")
  );
}

async function callWithMultiModelRotation(
  apiKey: string,
  prompt: string
): Promise<string> {
  let lastError: unknown;

  if (apiKey) {
    for (const modelName of GEMINI_BATCH_ROTATION_MODELS) {
      if (exhaustedGeminiModels.has(modelName)) continue;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 75_000);
      try {
        console.log(`[DictGen] Calling Gemini model "${modelName}"...`);
        const res = await generateContentWithGemini(apiKey, modelName, prompt, {
          responseMimeType: "application/json",
          abortSignal: controller.signal,
        });
        clearTimeout(timer);
        if (res.text) return res.text;
      } catch (err) {
        clearTimeout(timer);
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`[DictGen] Model "${modelName}" failed:`, msg.slice(0, 220));
        if (isDailyOrMissingModelError(msg)) {
          exhaustedGeminiModels.add(modelName);
          console.warn(`[DictGen] Marking "${modelName}" exhausted for this run.`);
        } else if (msg.includes("429") || msg.toLowerCase().includes("quota")) {
          // Per-minute rate limit: try next model cleanly; brief pause only if needed
          await sleep(1500);
        }
      }
    }
  }

  // All Gemini rotation models failed or exhausted — fall back to OpenRouter free models
  if (process.env.OPENROUTER_API_KEY?.trim()) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 90_000);
    try {
      console.log("[DictGen] Falling back to OpenRouter free cascade...");
      const res = await generateContentWithOpenRouter(prompt, {
        responseMimeType: "application/json",
        abortSignal: controller.signal,
      });
      clearTimeout(timer);
      return res.text;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function translateBatch(
  apiKey: string,
  batch: Array<{ id: string; word: string; meaning: string }>,
  domainGuide: string
): Promise<Record<string, string>> {
  const itemsText = batch
    .map((entry) => `${entry.id} | ${entry.word} | ${entry.meaning}`)
    .join("\n");

  const prompt = `You are a professional English-to-Arabic lexicographer.
Domain guidance: ${domainGuide}

Translate each English vocabulary word or lexical chunk (strictly in the sense given) into 1-3 concise, natural standard Arabic equivalents separated by " / ".
Rules:
- Use modern standard Arabic that is clear to learners (always use standard Arabic letters, e.g., ي instead of Persian ی).
- No transliteration unless standard in the field.
- No English words inside "ar" unless a short standard acronym is strictly necessary.
- Never return placeholders or empty strings.
- Output ONLY a valid raw JSON object mapping each exact "id" to an object {"word": "<exact English word>", "ar": "<Arabic translation <= 100 chars>"}.

Items (id | word | English meaning):
${itemsText}`;

  const backoffsMs = [3000, 12000, 25000];
  let lastError: unknown;

  for (let attempt = 0; attempt <= backoffsMs.length; attempt += 1) {
    try {
      const rawText = await callWithMultiModelRotation(apiKey, prompt);
      const parsed = extractJsonFromText(rawText);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        const result: Record<string, string> = {};
        const record = parsed as Record<string, unknown>;
        for (const item of batch) {
          const entryVal = record[item.id];
          if (entryVal && typeof entryVal === "object" && !Array.isArray(entryVal)) {
            const obj = entryVal as Record<string, unknown>;
            const returnedWord =
              typeof obj.word === "string" ? obj.word.trim().toLowerCase() : "";
            const expectedWord = item.word.trim().toLowerCase();
            if (returnedWord && returnedWord !== expectedWord) {
              continue;
            }
            const valid = sanitizeArabicMeaning(obj.ar);
            if (valid) {
              result[item.id] = valid;
            }
          } else {
            const valid = sanitizeArabicMeaning(entryVal);
            if (valid) {
              result[item.id] = valid;
            }
          }
        }
        if (Object.keys(result).length > 0) {
          return result;
        }
      }
      throw new Error("Model returned empty or unparseable JSON translation map");
    } catch (err) {
      lastError = err;
      if (attempt < backoffsMs.length) {
        const waitMs = backoffsMs[attempt];
        console.warn(
          `[DictGen] Batch attempt ${attempt + 1} failed (${err instanceof Error ? err.message : String(err)}). Retrying in ${waitMs / 1000}s...`
        );
        await sleep(waitMs);
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function processSpecializedTracks(apiKey: string) {
  console.log("=== Priority 1: Specialized Tracks (8 files / 1,600 main terms) ===");

  for (const spec of SPECIALIZED_FILES) {
    const filePath = path.join(DATA_DIR, spec.filename);
    const entries = JSON.parse(
      fs.readFileSync(filePath, "utf8")
    ) as SpecializedWordEntry[];

    const mainEntries = entries.filter((entry) => entry.type === "main");
    let pending = mainEntries.filter(
      (entry) => !sanitizeArabicMeaning(entry.meaning_ar)
    );

    console.log(
      `[${spec.filename}] Total main: ${mainEntries.length} | Already valid: ${mainEntries.length - pending.length} | Pending: ${pending.length}`
    );

    if (pending.length === 0) continue;

    for (let pass = 1; pass <= 3 && pending.length > 0; pass += 1) {
      const totalBatches = Math.ceil(pending.length / SPECIALIZED_BATCH_SIZE);
      for (let i = 0; i < pending.length; i += SPECIALIZED_BATCH_SIZE) {
        const batch = pending.slice(i, i + SPECIALIZED_BATCH_SIZE);
        const translated = await translateBatch(
          apiKey,
          batch.map((entry) => ({
            id: entry.id,
            word: entry.word,
            meaning: entry.meaning_clean,
          })),
          spec.domainGuide
        );

        let updatedCount = 0;
        for (const entry of entries) {
          if (entry.type === "main" && translated[entry.id]) {
            entry.meaning_ar = translated[entry.id];
            updatedCount += 1;
          }
        }

        fs.writeFileSync(
          filePath,
          `${JSON.stringify(entries, null, 2)}\n`,
          "utf8"
        );
        console.log(
          `[${spec.filename}] Pass ${pass} batch ${Math.floor(i / SPECIALIZED_BATCH_SIZE) + 1}/${totalBatches}: saved ${updatedCount} meanings`
        );
        await sleep(INTER_BATCH_PAUSE_MS);
      }

      pending = mainEntries.filter(
        (entry) => !sanitizeArabicMeaning(entry.meaning_ar)
      );
    }

    if (pending.length > 0) {
      throw new Error(
        `[${spec.filename}] ${pending.length} entries still missing valid Arabic meaning after retries`
      );
    }
  }
}

async function processEssentialWords(apiKey: string) {
  console.log("=== Priority 2: 4000 Essential English Words (3,600 main entries) ===");

  const rawWords = JSON.parse(
    fs.readFileSync(ESSENTIAL_PATH, "utf8")
  ) as EssentialWord[];
  const mainWords = rawWords.filter((entry) => entry.type === "main");

  let existingMap: Record<string, string> = {};
  if (fs.existsSync(ESSENTIAL_AR_PATH)) {
    try {
      const parsed = JSON.parse(
        fs.readFileSync(ESSENTIAL_AR_PATH, "utf8")
      ) as Record<string, unknown>;
      for (const [k, v] of Object.entries(parsed)) {
        const valid = sanitizeArabicMeaning(v);
        if (valid) {
          existingMap[k] = valid;
        }
      }
    } catch {
      existingMap = {};
    }
  }

  let pending = mainWords.filter((entry) => !sanitizeArabicMeaning(existingMap[entry.id]));

  console.log(
    `[essential-words-ar.json] Total main: ${mainWords.length} | Already valid: ${mainWords.length - pending.length} | Pending: ${pending.length}`
  );

  for (let pass = 1; pass <= 3 && pending.length > 0; pass += 1) {
    const totalBatches = Math.ceil(pending.length / ESSENTIAL_BATCH_SIZE);
    for (let i = 0; i < pending.length; i += ESSENTIAL_BATCH_SIZE) {
      const batch = pending.slice(i, i + ESSENTIAL_BATCH_SIZE);
      const translated = await translateBatch(
        apiKey,
        batch.map((entry) => ({
          id: entry.id,
          word: entry.word,
          meaning: entry.meaning_clean,
        })),
        "General & Academic Core English Vocabulary (CEFR A1-B2). Provide clear, accurate Arabic equivalents matching the exact definition."
      );

      let updatedCount = 0;
      for (const entry of batch) {
        if (translated[entry.id]) {
          existingMap[entry.id] = translated[entry.id];
          updatedCount += 1;
        }
      }

      const orderedMap: Record<string, string> = {};
      for (const entry of mainWords) {
        if (existingMap[entry.id]) {
          orderedMap[entry.id] = existingMap[entry.id];
        }
      }
      existingMap = orderedMap;

      fs.writeFileSync(
        ESSENTIAL_AR_PATH,
        `${JSON.stringify(existingMap, null, 2)}\n`,
        "utf8"
      );
      console.log(
        `[essential-words-ar.json] Pass ${pass} batch ${Math.floor(i / ESSENTIAL_BATCH_SIZE) + 1}/${totalBatches}: saved ${updatedCount} meanings (total ${Object.keys(existingMap).length}/${mainWords.length})`
      );
      await sleep(INTER_BATCH_PAUSE_MS);
    }

    pending = mainWords.filter((entry) => !sanitizeArabicMeaning(existingMap[entry.id]));
  }

  if (pending.length > 0) {
    throw new Error(
      `[essential-words-ar.json] ${pending.length} entries still missing valid Arabic meaning after retries`
    );
  }
}

async function main() {
  loadDotEnvIntoProcess();

  const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim() || "";
  if (!apiKey && !openRouterKey) {
    console.error("Missing GEMINI_API_KEY and OPENROUTER_API_KEY in environment.");
    process.exit(1);
  }

  const target = parseTargetArg();

  if (target === "specialized" || target === "all") {
    await processSpecializedTracks(apiKey);
  }
  if (target === "essential" || target === "all") {
    await processEssentialWords(apiKey);
  }

  console.log("Arabic dictionary generation finished successfully.");
}

main().catch((err) => {
  console.error("Failed to generate Arabic dictionary:", err);
  process.exit(1);
});
