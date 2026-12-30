/**
 * Generates static bilingual comprehension quiz JSON files under `src/data/reading-quizzes/<bookId>.json`.
 *
 * Rules:
 * - A1, A2, and single-chapter Articles -> mode: "book" (10 MCQs at end of work)
 * - Multi-chapter B1 & B2 books -> mode: "chapter" (5 MCQs per chapter 0..N-1)
 * - Skips HIDDEN_READING_ITEM_IDS.
 *
 * Usage:
 *   npx -y tsx scripts/generate-reading-quizzes.ts --only=ali_baba,legal_english_in_action --apply
 *   npx -y tsx scripts/generate-reading-quizzes.ts --apply --resume --concurrency=3
 */

import fs from "node:fs";
import path from "node:path";
import { READING_LIBRARY_METADATA, CHAPTERS_FILE_BY_ID } from "../src/data/reading-library";
import { isHiddenReadingItemId } from "../src/features/reading/library-visibility";
import { generateContentWithFallback } from "../src/lib/ai-orchestrator";
import { extractJsonFromText } from "../src/lib/extract-json";
import {
  getReadingChapterCount,
  getReadingQuizMode,
  validateReadingQuizFile,
  type ReadingQuizFile,
  type ReadingQuizQuestion,
} from "../src/lib/reading-quizzes";

interface RawChapter {
  index: number;
  title: string;
  titleAr?: string;
  paragraphs: Array<{ index: number; text: string }>;
}

const QUIZZES_DIR = path.resolve(process.cwd(), "src/data/reading-quizzes");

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
  let onlyIds: Set<string> | null = null;
  let apply = false;
  let resume = false;
  let concurrency = 3;

  for (const arg of argv) {
    if (arg === "--apply") {
      apply = true;
    } else if (arg === "--dry-run") {
      apply = false;
    } else if (arg === "--resume") {
      resume = true;
    } else if (arg.startsWith("--only=")) {
      const items = arg
        .slice("--only=".length)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      if (items.length > 0) {
        onlyIds = new Set(items);
      }
    } else if (arg.startsWith("--concurrency=")) {
      const parsed = Number.parseInt(arg.slice("--concurrency=".length), 10);
      if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 6) {
        concurrency = parsed;
      }
    }
  }

  return { onlyIds, apply, resume, concurrency };
}

function summarizeChapterText(chapter: RawChapter, maxChars: number): string {
  const full = chapter.paragraphs.map((p) => p.text.trim()).filter(Boolean).join("\n");
  if (full.length <= maxChars) return full;
  const headSize = Math.floor(maxChars * 0.55);
  const tailSize = maxChars - headSize;
  return `${full.slice(0, headSize)}\n[...]\n${full.slice(full.length - tailSize)}`;
}

function isValidSingleQuestion(q: unknown): q is ReadingQuizQuestion {
  if (!q || typeof q !== "object") return false;
  const item = q as Record<string, unknown>;
  if (typeof item.id !== "string" || !item.id.trim()) return false;
  if (typeof item.questionEn !== "string" || !item.questionEn.trim()) return false;
  if (typeof item.questionAr !== "string" || !item.questionAr.trim()) return false;
  if (!Array.isArray(item.options) || item.options.length !== 4) return false;
  const cleaned = item.options.map((o) => (typeof o === "string" ? o.trim() : ""));
  if (cleaned.some((o) => !o) || new Set(cleaned.map((o) => o.toLowerCase())).size !== 4) {
    return false;
  }
  if (
    typeof item.correctIndex !== "number" ||
    !Number.isInteger(item.correctIndex) ||
    item.correctIndex < 0 ||
    item.correctIndex > 3
  ) {
    return false;
  }
  if (typeof item.explanationEn !== "string" || !item.explanationEn.trim()) return false;
  if (typeof item.explanationAr !== "string" || !item.explanationAr.trim()) return false;
  return true;
}

function sanitizeQuestions(
  rawList: unknown,
  prefixId: string,
  expectedCount: number
): ReadingQuizQuestion[] | null {
  if (!Array.isArray(rawList) || rawList.length < expectedCount) return null;
  const slice = rawList.slice(0, expectedCount);
  const out: ReadingQuizQuestion[] = [];

  for (let i = 0; i < slice.length; i += 1) {
    const q = slice[i];
    if (!q || typeof q !== "object") return null;
    const obj = { ...(q as Record<string, unknown>) };
    if (typeof obj.id !== "string" || !obj.id.trim()) {
      obj.id = `${prefixId}_q${i + 1}`;
    } else {
      obj.id = `${prefixId}_q${i + 1}`;
    }
    if (Array.isArray(obj.options)) {
      obj.options = obj.options.map((o) => String(o ?? "").trim());
    }
    if (!isValidSingleQuestion(obj)) {
      return null;
    }
    out.push(obj);
  }
  return out;
}

const FAST_QUIZ_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.8-flash",
] as const;

let modelRotationCounter = 0;
function nextModel(): string {
  const model = FAST_QUIZ_MODELS[modelRotationCounter % FAST_QUIZ_MODELS.length];
  modelRotationCounter += 1;
  return model;
}

async function generateBookQuiz(
  apiKey: string,
  bookId: string,
  title: string,
  difficulty: string,
  chapters: RawChapter[]
): Promise<ReadingQuizFile> {
  const perChapterBudget = Math.max(900, Math.floor(11000 / Math.max(1, chapters.length)));
  const contextText = chapters
    .map(
      (ch) =>
        `=== Chapter ${ch.index + 1}: ${ch.title} ===\n${summarizeChapterText(ch, perChapterBudget)}`
    )
    .join("\n\n");

  const prompt = `You are creating a bilingual reading comprehension quiz for ChunkMaster learners (CEFR ${difficulty}).
Work title: "${title}" (ID: ${bookId}).

Read the full text excerpt below and generate EXACTLY 10 multiple-choice comprehension questions testing real understanding of plot/events, main ideas, character motivations, or key vocabulary in context.

Requirements for EACH of the 10 items:
- "id": "${bookId}_q1" .. "${bookId}_q10"
- "questionEn": concise English question at CEFR ${difficulty} level
- "questionAr": natural Arabic translation of the question
- "options": array of EXACTLY 4 distinct plausible English answers (no A/B/C/D prefixes)
- "correctIndex": integer 0, 1, 2, or 3 (vary positions naturally)
- "explanationEn": brief 1-sentence English explanation referencing the text
- "explanationAr": brief 1-sentence Arabic explanation referencing the text

Return ONLY valid JSON:
{
  "questions": [ ...10 objects... ]
}

Reading Content:
${contextText}`;

  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const model = nextModel();
    const { text } = await generateContentWithFallback(apiKey, model, prompt, {
      responseMimeType: "application/json",
      tier: "light",
    });
    const parsed = extractJsonFromText(text ?? "");
    const sanitized = sanitizeQuestions(parsed?.questions, bookId, 10);
    if (sanitized) {
      const file: ReadingQuizFile = { bookId, mode: "book", questions: sanitized };
      const check = validateReadingQuizFile(file, bookId);
      if (check.valid) return file;
    }
    console.warn(`[generate-reading-quizzes] Retrying book quiz for ${bookId} (attempt ${attempt})`);
  }
  throw new Error(`Failed to generate valid 10-question book quiz for ${bookId}`);
}

async function generateSingleChapterQuestions(
  apiKey: string,
  bookId: string,
  title: string,
  difficulty: string,
  chapter: RawChapter
): Promise<ReadingQuizQuestion[]> {
  const context = summarizeChapterText(chapter, 6500);
  const prefixId = `${bookId}_ch${chapter.index}`;

  const prompt = `You are creating a bilingual chapter comprehension quiz for ChunkMaster learners (CEFR ${difficulty}).
Book: "${title}" | Chapter ${chapter.index + 1}: "${chapter.title}"

Read the chapter below and generate EXACTLY 5 focused multiple-choice comprehension questions specifically about events, arguments, concepts, or vocabulary in THIS chapter.

Requirements for EACH of the 5 items:
- "id": "${prefixId}_q1" .. "${prefixId}_q5"
- "questionEn": clear English question at CEFR ${difficulty} level
- "questionAr": clear Arabic translation of the question
- "options": array of EXACTLY 4 distinct plausible English options (no A/B/C/D prefixes)
- "correctIndex": integer 0, 1, 2, or 3 (vary positions naturally)
- "explanationEn": concise 1-sentence English explanation based on the chapter
- "explanationAr": concise 1-sentence Arabic explanation based on the chapter

Return ONLY valid JSON:
{
  "questions": [ ...5 objects... ]
}

Chapter Text:
${context}`;

  for (let attempt = 1; attempt <= 4; attempt += 1) {
    const model = nextModel();
    try {
      const { text } = await generateContentWithFallback(apiKey, model, prompt, {
        responseMimeType: "application/json",
        tier: "light",
      });
      const parsed = extractJsonFromText(text ?? "");
      const sanitized = sanitizeQuestions(parsed?.questions, prefixId, 5);
      if (sanitized) return sanitized;
    } catch (err) {
      console.warn(
        `[generate-reading-quizzes] ${bookId} ch ${chapter.index} attempt ${attempt} error:`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }
  throw new Error(`Failed to generate 5 valid questions for ${bookId} chapter ${chapter.index}`);
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<void>
) {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      await worker(items[idx]);
    }
  });
  await Promise.all(runners);
}

async function main() {
  loadEnvFile(path.resolve(process.cwd(), ".env.local"));
  loadEnvFile(path.resolve(process.cwd(), ".env"));

  const args = parseArgs(process.argv.slice(2));
  const apiKey = process.env.GEMINI_API_KEY?.trim() || "";
  if (!apiKey && !process.env.OPENROUTER_API_KEY?.trim()) {
    console.error("Missing GEMINI_API_KEY and OPENROUTER_API_KEY in environment.");
    process.exit(1);
  }

  if (args.apply) {
    fs.mkdirSync(QUIZZES_DIR, { recursive: true });
  }

  const targets = READING_LIBRARY_METADATA.filter(
    (m) => !isHiddenReadingItemId(m.id) && (!args.onlyIds || args.onlyIds.has(m.id))
  );

  console.log(
    `[generate-reading-quizzes] targets=${targets.length} mode=${args.apply ? "APPLY" : "DRY-RUN"} resume=${args.resume} concurrency=${args.concurrency}`
  );

  const bookTargets: typeof targets = [];
  const chapterTargets: typeof targets = [];

  for (const meta of targets) {
    const outPath = path.join(QUIZZES_DIR, `${meta.id}.json`);
    const quizMode = getReadingQuizMode(meta.id);
    if (args.resume && fs.existsSync(outPath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(outPath, "utf8")) as ReadingQuizFile;
        if (validateReadingQuizFile(parsed, meta.id).valid) {
          console.log(`[skip] ${meta.id} (${quizMode}) already valid.`);
          continue;
        }
      } catch {
        // fall through to regenerate
      }
    }
    if (quizMode === "book") {
      bookTargets.push(meta);
    } else {
      chapterTargets.push(meta);
    }
  }

  await runWithConcurrency(bookTargets, args.concurrency, async (meta) => {
    const outPath = path.join(QUIZZES_DIR, `${meta.id}.json`);
    const expectedChapters = getReadingChapterCount(meta.id);
    const chaptersFileName = CHAPTERS_FILE_BY_ID[meta.id];
    const chaptersPath = path.resolve(process.cwd(), "src/data", chaptersFileName);
    const chapters = JSON.parse(fs.readFileSync(chaptersPath, "utf8")) as RawChapter[];
    if (chapters.length !== expectedChapters) {
      throw new Error(
        `Chapter count mismatch for ${meta.id}: registry=${expectedChapters} file=${chapters.length}`
      );
    }

    console.log(`[book] Generating 10 MCQs for ${meta.id} (${meta.difficulty})...`);
    const file = await generateBookQuiz(apiKey, meta.id, meta.title, meta.difficulty, chapters);
    if (args.apply) {
      fs.writeFileSync(outPath, JSON.stringify(file, null, 2) + "\n", "utf8");
      console.log(`[saved] ${outPath}`);
    } else {
      console.log(`[dry-run] Valid 10 MCQs generated for ${meta.id}`);
    }
  });

  for (const meta of chapterTargets) {
    const outPath = path.join(QUIZZES_DIR, `${meta.id}.json`);
    const expectedChapters = getReadingChapterCount(meta.id);

    let existingFile: ReadingQuizFile | null = null;
    if (fs.existsSync(outPath)) {
      try {
        existingFile = JSON.parse(fs.readFileSync(outPath, "utf8")) as ReadingQuizFile;
      } catch {
        existingFile = null;
      }
    }

    const chaptersFileName = CHAPTERS_FILE_BY_ID[meta.id];
    const chaptersPath = path.resolve(process.cwd(), "src/data", chaptersFileName);
    const chapters = JSON.parse(fs.readFileSync(chaptersPath, "utf8")) as RawChapter[];
    if (chapters.length !== expectedChapters) {
      throw new Error(
        `Chapter count mismatch for ${meta.id}: registry=${expectedChapters} file=${chapters.length}`
      );
    }

    // Chapter mode (B1/B2 multi-chapter books)
    const chapterMap: Record<string, ReadingQuizQuestion[]> =
      existingFile?.mode === "chapter" && existingFile.chapters
        ? { ...existingFile.chapters }
        : {};

    const missingChapters = chapters.filter((ch) => {
      const existingList = chapterMap[String(ch.index)];
      return !args.resume || !sanitizeQuestions(existingList, `${meta.id}_ch${ch.index}`, 5);
    });

    console.log(
      `[chapter] ${meta.id} (${meta.difficulty}): generating ${missingChapters.length}/${chapters.length} chapters...`
    );

    await runWithConcurrency(missingChapters, args.concurrency, async (ch) => {
      const qs = await generateSingleChapterQuestions(
        apiKey,
        meta.id,
        meta.title,
        meta.difficulty,
        ch
      );
      chapterMap[String(ch.index)] = qs;
      if (args.apply) {
        const partial: ReadingQuizFile = {
          bookId: meta.id,
          mode: "chapter",
          chapters: chapterMap,
        };
        fs.writeFileSync(outPath, JSON.stringify(partial, null, 2) + "\n", "utf8");
      }
      console.log(`  [${meta.id}] ch ${ch.index + 1}/${chapters.length} done`);
    });

    const finalFile: ReadingQuizFile = {
      bookId: meta.id,
      mode: "chapter",
      chapters: chapterMap,
    };
    const validation = validateReadingQuizFile(finalFile, meta.id);
    if (!validation.valid) {
      throw new Error(`Validation failed for ${meta.id}: ${validation.errors.join("; ")}`);
    }
    if (args.apply) {
      fs.writeFileSync(outPath, JSON.stringify(finalFile, null, 2) + "\n", "utf8");
      console.log(`[saved] ${outPath}`);
    }
  }

  console.log("[generate-reading-quizzes] Complete!");
}

main().catch((err) => {
  console.error("[generate-reading-quizzes] Fatal error:", err);
  process.exit(1);
});
