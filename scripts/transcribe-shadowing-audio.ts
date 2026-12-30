import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import ffmpegPath from "ffmpeg-static";
import { SHADOWING_CLIPS, type ShadowingClip } from "../src/data/shadowing-clips";
import { normalizeWordForAlign } from "../src/lib/shadowing-sync-audit";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env.local"), override: true });

export interface GroundTruthWord {
  text: string;
  punctuated: string;
  norm: string;
  start: number;
  end: number;
  confidence: number;
  speaker: number;
}

export interface GroundTruthUtterance {
  start: number;
  end: number;
  speaker: number;
  transcript: string;
}

export interface GroundTruthTranscript {
  clipId: string;
  videoId: string;
  provider: "deepgram-nova-3";
  extractStart: number;
  extractEnd: number;
  clipStart: number;
  clipEnd: number;
  transcribedAt: string;
  words: GroundTruthWord[];
  utterances: GroundTruthUtterance[];
}

const CACHE_ROOT = path.resolve(process.cwd(), ".cache/shadowing-audio");
const TRANSCRIPTS_DIR = path.join(CACHE_ROOT, "transcripts");
const TMP_DIR = path.join(CACHE_ROOT, "tmp");

interface DeepgramWordRaw {
  word?: string;
  punctuated_word?: string;
  start?: number;
  end?: number;
  confidence?: number;
  speaker?: number;
}

interface DeepgramUtteranceRaw {
  start?: number;
  end?: number;
  speaker?: number;
  transcript?: string;
}

interface DeepgramResponse {
  results?: {
    channels?: Array<{
      alternatives?: Array<{
        transcript?: string;
        words?: DeepgramWordRaw[];
      }>;
    }>;
    utterances?: DeepgramUtteranceRaw[];
  };
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function parseArgs(argv: string[]) {
  let clipFilter: Set<string> | null = null;
  let missingOnly = false;
  let force = false;
  let concurrency = 3;
  let keepAudio = false;

  for (const arg of argv) {
    if (arg.startsWith("--clip=")) {
      clipFilter = new Set(
        arg
          .slice("--clip=".length)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      );
    } else if (arg === "--missing") {
      missingOnly = true;
    } else if (arg === "--force") {
      force = true;
    } else if (arg.startsWith("--concurrency=")) {
      const val = Number(arg.slice("--concurrency=".length));
      if (Number.isFinite(val) && val >= 1 && val <= 8) {
        concurrency = Math.floor(val);
      }
    } else if (arg === "--keep-audio") {
      keepAudio = true;
    }
  }

  return { clipFilter, missingOnly, force, concurrency, keepAudio };
}

function resolveYtDlpBinary(): string {
  const candidates: string[] = [];
  if (process.env.YTDLP_PATH) candidates.push(process.env.YTDLP_PATH);

  const localAppData = process.env.LOCALAPPDATA ?? "";
  if (localAppData) {
    const wingetPkgDir = path.join(localAppData, "Microsoft/WinGet/Packages");
    if (fs.existsSync(wingetPkgDir)) {
      for (const entry of fs.readdirSync(wingetPkgDir)) {
        if (entry.toLowerCase().startsWith("yt-dlp.yt-dlp")) {
          candidates.push(path.join(wingetPkgDir, entry, "yt-dlp.exe"));
        }
      }
    }
    candidates.push(
      path.join(localAppData, "Microsoft/WinGet/Links/yt-dlp.exe")
    );
  }

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }

  return "yt-dlp";
}

function runProcess(
  bin: string,
  args: string[],
  timeoutMs = 180_000
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, {
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill("SIGKILL");
      reject(new Error(`Process timed out after ${timeoutMs}ms: ${bin}`));
    }, timeoutMs);

    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (timedOut) return;
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        const tail = (stderr || stdout).slice(-600);
        reject(new Error(`${bin} exited with code ${code}: ${tail}`));
      }
    });
  });
}

async function getVideoDurationSec(
  ytDlpBin: string,
  videoUrl: string
): Promise<number | null> {
  try {
    const { stdout } = await runProcess(
      ytDlpBin,
      ["--no-playlist", "--no-warnings", "--print", "duration", videoUrl],
      45_000
    );
    const val = Number(stdout.trim().split(/\s+/).pop());
    return Number.isFinite(val) && val > 0 ? val : null;
  } catch {
    return null;
  }
}

function findDownloadedFile(clipId: string): string | null {
  if (!fs.existsSync(TMP_DIR)) return null;
  const prefix = `${clipId}.raw.`;
  const matches = fs
    .readdirSync(TMP_DIR)
    .filter((name) => name.startsWith(prefix) && !name.endsWith(".part"));
  if (matches.length === 0) return null;
  return path.join(TMP_DIR, matches[0]);
}

function cleanupClipTmp(clipId: string) {
  if (!fs.existsSync(TMP_DIR)) return;
  for (const name of fs.readdirSync(TMP_DIR)) {
    if (name.startsWith(`${clipId}.`)) {
      try {
        fs.unlinkSync(path.join(TMP_DIR, name));
      } catch {
        // Ignore cleanup race
      }
    }
  }
}

async function callDeepgramNova3(
  mp3Buffer: Buffer,
  apiKey: string
): Promise<DeepgramResponse> {
  const url =
    "https://api.deepgram.com/v1/listen?model=nova-3&language=en&smart_format=true&punctuate=true&diarize=true&utterances=true&utt_split=0.55";
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Token ${apiKey}`,
      "Content-Type": "audio/mpeg",
    },
    body: new Uint8Array(mp3Buffer),
    signal: AbortSignal.timeout(90_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Deepgram HTTP ${res.status}: ${body.slice(0, 400)}`);
  }

  return (await res.json()) as DeepgramResponse;
}

async function transcribeOneClip(
  clip: ShadowingClip,
  ytDlpBin: string,
  ffmpegBin: string,
  apiKey: string,
  keepAudio: boolean
): Promise<GroundTruthTranscript> {
  if (clip.source.type !== "youtube") {
    throw new Error(`Unsupported non-YouTube source for ${clip.id}`);
  }

  const clipStart = clip.source.startSeconds;
  const clipEnd = clip.source.endSeconds;
  const extractStart = Math.max(0, clipStart - 1);
  const extractEnd = clipEnd + 2;
  const extractDur = extractEnd - extractStart;
  const videoUrl = `https://www.youtube.com/watch?v=${clip.source.videoId}`;
  const outTemplate = path.join(TMP_DIR, `${clip.id}.raw.%(ext)s`);
  const sliceMp3 = path.join(TMP_DIR, `${clip.id}.slice.mp3`);

  try {
    let rawPath: string | null = null;
    let sliceOffsetSec = extractStart;

    const durationSec = await getVideoDurationSec(ytDlpBin, videoUrl);
    const isLongVideo = durationSec !== null && durationSec > 600;

    if (isLongVideo) {
      // Download only the relevant section for long videos (>10 min)
      const secStart = Math.max(0, Math.floor(extractStart - 2));
      const secEnd = Math.ceil(extractEnd + 2);
      await runProcess(ytDlpBin, [
        "--no-playlist",
        "--no-warnings",
        "--ffmpeg-location",
        ffmpegBin,
        "-f",
        "bestaudio[ext=m4a]/bestaudio/best",
        "--download-sections",
        `*${secStart}-${secEnd}`,
        "--force-keyframes-at-cuts",
        "-o",
        outTemplate,
        videoUrl,
      ]);
      rawPath = findDownloadedFile(clip.id);
      if (!rawPath) {
        throw new Error(`yt-dlp produced no audio file for ${clip.id}`);
      }
      sliceOffsetSec = extractStart - secStart;
    } else {
      await runProcess(ytDlpBin, [
        "--no-playlist",
        "--no-warnings",
        "-f",
        "bestaudio[ext=m4a]/bestaudio/best",
        "-o",
        outTemplate,
        videoUrl,
      ]);
      rawPath = findDownloadedFile(clip.id);
      if (!rawPath) {
        throw new Error(`yt-dlp produced no audio file for ${clip.id}`);
      }
      sliceOffsetSec = extractStart;
    }

    // Accurate decoded-audio seek (-ss before -i on decoded audio via -ss after -i guarantees exact timestamps)
    await runProcess(ffmpegBin, [
      "-y",
      "-i",
      rawPath,
      "-ss",
      sliceOffsetSec.toFixed(3),
      "-t",
      extractDur.toFixed(3),
      "-vn",
      "-ac",
      "1",
      "-ar",
      "16000",
      "-b:a",
      "64k",
      sliceMp3,
    ]);

    const mp3Buffer = fs.readFileSync(sliceMp3);
    if (mp3Buffer.length < 1024) {
      throw new Error(`Sliced audio too small (${mp3Buffer.length} bytes) for ${clip.id}`);
    }

    const dg = await callDeepgramNova3(mp3Buffer, apiKey);
    const alt = dg.results?.channels?.[0]?.alternatives?.[0];
    const rawWords = alt?.words ?? [];
    const rawUtterances = dg.results?.utterances ?? [];

    const words: GroundTruthWord[] = rawWords
      .filter(
        (w): w is Required<Pick<DeepgramWordRaw, "word" | "start" | "end">> & DeepgramWordRaw =>
          typeof w.word === "string" &&
          typeof w.start === "number" &&
          typeof w.end === "number"
      )
      .map((w) => {
        const punctuated = w.punctuated_word ?? w.word;
        return {
          text: w.word,
          punctuated,
          norm: normalizeWordForAlign(punctuated || w.word),
          start: round3(extractStart + w.start),
          end: round3(extractStart + w.end),
          confidence: round3(w.confidence ?? 1),
          speaker: typeof w.speaker === "number" ? w.speaker : 0,
        };
      });

    const utterances: GroundTruthUtterance[] = rawUtterances
      .filter(
        (u): u is DeepgramUtteranceRaw & { start: number; end: number; transcript: string } =>
          typeof u.start === "number" &&
          typeof u.end === "number" &&
          typeof u.transcript === "string"
      )
      .map((u) => ({
        start: round3(extractStart + u.start),
        end: round3(extractStart + u.end),
        speaker: typeof u.speaker === "number" ? u.speaker : 0,
        transcript: u.transcript.trim(),
      }));

    const result: GroundTruthTranscript = {
      clipId: clip.id,
      videoId: clip.source.videoId,
      provider: "deepgram-nova-3",
      extractStart: round3(extractStart),
      extractEnd: round3(extractEnd),
      clipStart,
      clipEnd,
      transcribedAt: new Date().toISOString(),
      words,
      utterances,
    };

    const outPath = path.join(TRANSCRIPTS_DIR, `${clip.id}.json`);
    fs.writeFileSync(outPath, JSON.stringify(result, null, 2) + "\n", "utf8");
    return result;
  } finally {
    if (!keepAudio) {
      cleanupClipTmp(clip.id);
    }
  }
}

async function runWithRetry(
  clip: ShadowingClip,
  ytDlpBin: string,
  ffmpegBin: string,
  apiKey: string,
  keepAudio: boolean
): Promise<GroundTruthTranscript> {
  try {
    return await transcribeOneClip(clip, ytDlpBin, ffmpegBin, apiKey, keepAudio);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    // Do not retry auth/quota errors from Deepgram
    if (/Deepgram HTTP (401|402|403)/.test(msg)) {
      throw err;
    }
    console.warn(`  [RETRY] ${clip.id}: ${msg}`);
    await new Promise((r) => setTimeout(r, 3000));
    return await transcribeOneClip(clip, ytDlpBin, ffmpegBin, apiKey, keepAudio);
  }
}

async function main() {
  const { clipFilter, missingOnly, force, concurrency, keepAudio } = parseArgs(
    process.argv.slice(2)
  );

  const apiKey = process.env.DEEPGRAM_API_KEY?.trim();
  if (!apiKey) {
    console.error("Missing DEEPGRAM_API_KEY in .env / .env.local");
    process.exit(1);
  }

  if (!ffmpegPath || !fs.existsSync(ffmpegPath)) {
    console.error(`ffmpeg-static binary not found: ${ffmpegPath}`);
    process.exit(1);
  }

  const ytDlpBin = resolveYtDlpBinary();
  fs.mkdirSync(TRANSCRIPTS_DIR, { recursive: true });
  fs.mkdirSync(TMP_DIR, { recursive: true });

  let targets = clipFilter
    ? SHADOWING_CLIPS.filter((c) => clipFilter.has(c.id))
    : SHADOWING_CLIPS;

  if (missingOnly && !force) {
    targets = targets.filter(
      (c) => !fs.existsSync(path.join(TRANSCRIPTS_DIR, `${c.id}.json`))
    );
  }

  if (targets.length === 0) {
    console.log("No clips to transcribe (all requested transcripts already exist).");
    return;
  }

  console.log(
    `Transcribing ${targets.length} clip(s) using yt-dlp=${ytDlpBin} | ffmpeg=${ffmpegPath} | concurrency=${concurrency}`
  );

  const failures: Array<{ id: string; error: string }> = [];
  let done = 0;

  let nextIdx = 0;
  async function worker() {
    while (nextIdx < targets.length) {
      const idx = nextIdx++;
      const clip = targets[idx];
      try {
        const res = await runWithRetry(clip, ytDlpBin, ffmpegPath!, apiKey!, keepAudio);
        done++;
        console.log(
          `[${done + failures.length}/${targets.length}] OK   | ${clip.difficulty} | ${clip.id.padEnd(32)} | words:${res.words.length} | utt:${res.utterances.length}`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        failures.push({ id: clip.id, error: msg });
        console.error(
          `[${done + failures.length}/${targets.length}] FAIL | ${clip.difficulty} | ${clip.id.padEnd(32)} | ${msg}`
        );
        if (/Deepgram HTTP (401|402|403)/.test(msg)) {
          nextIdx = targets.length; // Stop immediately on auth/billing failure
        }
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, targets.length) }, () => worker())
  );

  console.log(`\nDone: ${done} OK, ${failures.length} FAIL`);
  if (failures.length > 0) {
    console.error("\nFailures:");
    for (const f of failures) {
      console.error(`  - ${f.id}: ${f.error}`);
    }
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
