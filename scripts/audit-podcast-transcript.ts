import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { generateContentWithFallback } from "../src/lib/ai-orchestrator";
import { getGeminiModelForTask, hasAnyLlmProviderConfigured } from "../src/lib/ai-models";
import { extractJsonFromText } from "../src/lib/extract-json";
import type { PodcastTranscript } from "../src/lib/podcast-loader";
import {
  applyDeterministicFixes,
  extractBibleKeyterms,
  lintPodcastTranscript,
  reconcileCueWords,
  validateProofreadEdit,
  type PodcastFixChange,
} from "../src/lib/podcast-transcript-audit";

const TRANSCRIPTS_DIR = join(process.cwd(), "src", "data", "podcast-transcripts");
const SOURCES_DIR = join(process.cwd(), "scripts", "podcast-sources");
const AI_BATCH_SIZE = 25;

const aiCorrectionSchema = z.object({
  corrections: z
    .array(
      z.object({
        id: z.string().min(1),
        text: z.string().min(1),
        reason: z.string().optional().default("AI proofread fix"),
      })
    )
    .default([]),
});

function loadDotEnv(): void {
  const allowedKeys = new Set([
    "GEMINI_API_KEY",
    "GEMINI_MODEL",
    "GROQ_API_KEY",
    "OPENROUTER_API_KEY",
    "OPENROUTER_MODEL",
    "CLOUDFLARE_ACCOUNT_ID",
    "CLOUDFLARE_API_TOKEN",
    "CEREBRAS_API_KEY",
    "MISTRAL_API_KEY",
  ]);
  for (const file of [".env.local", ".env"]) {
    const filePath = join(process.cwd(), file);
    if (!existsSync(filePath)) continue;
    const raw = readFileSync(filePath, "utf8");
    for (const lineRaw of raw.split(/\r?\n/)) {
      const line = lineRaw.trim();
      if (!line || line.startsWith("#")) continue;
      const eq = line.indexOf("=");
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      if (!allowedKeys.has(key) || key in process.env) continue;
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
}

function parseArgs(argv: string[]): Record<string, string | boolean> {
  const parsed: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const eqIdx = token.indexOf("=");
    if (eqIdx > 0) {
      parsed[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
      continue;
    }
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith("--")) {
      parsed[key] = next;
      i += 1;
    } else {
      parsed[key] = true;
    }
  }
  return parsed;
}

function findBibleKeytermsForSlug(slug: string): string[] {
  if (!existsSync(SOURCES_DIR)) return [];
  const stopWords = new Set(["the", "and", "your", "for", "with", "from", "into", "of", "in", "on", "to", "a", "an"]);
  const slugTokens = slug
    .toLowerCase()
    .split("-")
    .filter((t) => t.length >= 3 && !stopWords.has(t));
  if (slugTokens.length === 0) return [];

  let bestFile: string | null = null;
  let bestScore = 0;
  for (const file of readdirSync(SOURCES_DIR)) {
    if (!file.endsWith(".md")) continue;
    const lower = file.toLowerCase();
    const score = slugTokens.reduce((acc, tok) => acc + (lower.includes(tok) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      bestFile = join(SOURCES_DIR, file);
    }
  }
  if (!bestFile || bestScore === 0) return [];
  return extractBibleKeyterms(readFileSync(bestFile, "utf8"), 50);
}

async function runAiProofreadPass(
  transcript: PodcastTranscript,
  keyterms: string[]
): Promise<{ transcript: PodcastTranscript; changes: PodcastFixChange[]; rejected: number }> {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const model = getGeminiModelForTask("light");
  const changes: PodcastFixChange[] = [];
  let rejected = 0;

  const cueMap = new Map(transcript.cues.map((c) => [c.id, c]));
  const updatedCues = [...transcript.cues];
  const cueIndexMap = new Map(updatedCues.map((c, idx) => [c.id, idx]));

  const referenceBlock =
    keyterms.length > 0
      ? `\nReference proper nouns & target phrases from the episode Documentary Bible (use only to fix clear ASR spelling errors):\n- ${keyterms.join("\n- ")}\n`
      : "";

  for (let start = 0; start < transcript.cues.length; start += AI_BATCH_SIZE) {
    const batch = transcript.cues.slice(start, start + AI_BATCH_SIZE);
    const payload = batch.map((c) => ({ id: c.id, text: c.text }));

    const prompt = `You are a strict forensic transcript proofreader for an English documentary podcast.
Review these ASR transcript cues for ONLY concrete errors:
1. Malformed times/numbers or letter-digit glues (e.g., "A9:00 AM" -> "9:00 AM", "at9:00" -> "at 9:00").
2. Clearly misspelled proper nouns, names, or places (check the reference list below).
3. Missing or broken punctuation inside run-on sentences (e.g., missing periods/commas between sentences).
4. Clear ASR homophone/spelling typos or accidental duplicate words ("the the").

STRICT RULES:
- NEVER rephrase, improve style, summarize, or change valid spoken phrasing.
- NEVER drop or add spoken content.
- NEVER alter the podcast brand name "ChunkMaster" (or "Chunkmaster") or show titles "Mind Traps" and "Cold Files" or host names "Enzo" and "Arthur".
- Keep cue word counts nearly identical so word-level audio timestamps stay aligned.
- Only include cues in "corrections" that ACTUALLY contain an objective error. If a cue is fine, omit it.
${referenceBlock}
Return ONLY valid JSON:
{"corrections":[{"id":"c1","text":"corrected cue text","reason":"brief reason"}]}

Cues:
${JSON.stringify(payload)}`;

    try {
      const response = await generateContentWithFallback(apiKey, model, prompt, {
        responseMimeType: "application/json",
        tier: "light",
      });
      const rawJson = extractJsonFromText(response.text ?? "");
      const parsed = aiCorrectionSchema.safeParse(rawJson);
      if (!parsed.success) {
        console.warn(
          `[ai] Batch ${start + 1}-${start + batch.length} returned invalid JSON schema; skipping.`
        );
        continue;
      }

      for (const corr of parsed.data.corrections) {
        const origCue = cueMap.get(corr.id);
        const idx = cueIndexMap.get(corr.id);
        if (!origCue || idx === undefined) continue;

        const cleanedText = corr.text.replace(/\s+/g, " ").trim();
        const verdict = validateProofreadEdit(origCue.text, cleanedText);
        if (!verdict.accepted) {
          if (verdict.reason !== "unchanged") {
            rejected += 1;
            console.log(
              `  [ai-rejected] ${corr.id}: ${verdict.reason} | "${origCue.text}" -> "${cleanedText}"`
            );
          }
          continue;
        }

        const reconciledWords = origCue.words
          ? reconcileCueWords(origCue.words, cleanedText, origCue.startSec, origCue.endSec)
          : undefined;

        updatedCues[idx] = {
          ...origCue,
          text: cleanedText,
          ...(reconciledWords ? { words: reconciledWords } : {}),
        };
        changes.push({
          cueId: corr.id,
          before: origCue.text,
          after: cleanedText,
          reason: `ai: ${corr.reason}`,
        });
      }
      console.log(
        `[ai] Reviewed batch ${start + 1}-${start + batch.length} (${transcript.slug})`
      );
    } catch (err) {
      console.warn(
        `[ai] Batch ${start + 1}-${start + batch.length} failed: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  return {
    transcript: {
      ...transcript,
      cueCount: updatedCues.length,
      cues: updatedCues,
    },
    changes,
    rejected,
  };
}

async function main(): Promise<void> {
  loadDotEnv();
  const args = parseArgs(process.argv.slice(2));

  const slugArg = typeof args.slug === "string" ? args.slug.trim() : "";
  const runAll = Boolean(args.all) || !slugArg;
  const strict = Boolean(args.strict);
  const requireWords = Boolean(args["require-words"]);
  const useAi = Boolean(args.ai);
  const apply = Boolean(args.apply);

  if (useAi && !hasAnyLlmProviderConfigured()) {
    throw new Error("--ai requires at least one LLM provider API key in .env.local or .env.");
  }

  const targetFiles = runAll
    ? readdirSync(TRANSCRIPTS_DIR)
        .filter((f) => f.endsWith(".json"))
        .sort()
    : [`${slugArg}.json`];

  let totalRemainingErrors = 0;

  for (const fileName of targetFiles) {
    const filePath = join(TRANSCRIPTS_DIR, fileName);
    if (!existsSync(filePath)) {
      throw new Error(`Transcript file not found: ${filePath}`);
    }

    const originalRaw = readFileSync(filePath, "utf8");
    const initial = JSON.parse(originalRaw) as PodcastTranscript;
    console.log(`\n=== Audit: ${initial.slug} (${initial.cues.length} cues) ===`);

    const initialIssues = lintPodcastTranscript(initial, { requireWords });
    console.log(
      `Initial lint: ${initialIssues.filter((i) => i.severity === "error").length} error(s), ${initialIssues.filter((i) => i.severity === "warning").length} warning(s)`
    );

    const detResult = applyDeterministicFixes(initial);
    let current = detResult.transcript;
    const allChanges: PodcastFixChange[] = [...detResult.changes];

    if (useAi) {
      const keyterms = findBibleKeytermsForSlug(initial.slug);
      if (keyterms.length > 0) {
        console.log(`Loaded ${keyterms.length} reference keyterms from Bible.`);
      }
      const aiResult = await runAiProofreadPass(current, keyterms);
      current = aiResult.transcript;
      allChanges.push(...aiResult.changes);
      if (aiResult.rejected > 0) {
        console.log(`Rejected ${aiResult.rejected} AI edit(s) that violated strict alignment guards.`);
      }
    }

    // Re-run deterministic spacing check in case AI added spacing glitches
    const finalDet = applyDeterministicFixes(current);
    current = finalDet.transcript;
    allChanges.push(...finalDet.changes);

    if (allChanges.length > 0) {
      console.log(`Proposed changes (${allChanges.length}):`);
      for (const ch of allChanges) {
        console.log(`  [${ch.cueId}] (${ch.reason})`);
        console.log(`    - ${ch.before}`);
        console.log(`    + ${ch.after}`);
      }
    } else {
      console.log("No text changes proposed.");
    }

    const finalIssues = lintPodcastTranscript(current, { requireWords });
    const errorCount = finalIssues.filter((i) => i.severity === "error").length;
    const warningCount = finalIssues.filter((i) => i.severity === "warning").length;
    totalRemainingErrors += errorCount;

    console.log(`Final lint: ${errorCount} error(s), ${warningCount} warning(s)`);
    for (const issue of finalIssues) {
      console.log(`  - [${issue.severity}] ${issue.cueId} (${issue.code}): ${issue.message}`);
    }

    if (apply && allChanges.length > 0) {
      writeFileSync(filePath, JSON.stringify(current), "utf8");
      const kb = (statSync(filePath).size / 1024).toFixed(1);
      console.log(`[apply] Wrote ${filePath} (${kb} KB)`);
    } else if (!apply && allChanges.length > 0) {
      console.log(`[dry-run] Pass --apply to save ${allChanges.length} change(s).`);
    }
  }

  if (strict && totalRemainingErrors > 0) {
    console.error(`\n[audit:podcasts] FAILED (--strict): ${totalRemainingErrors} error(s) remaining.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("[audit-podcast-transcript] ERROR:", err instanceof Error ? err.message : err);
  process.exit(1);
});
