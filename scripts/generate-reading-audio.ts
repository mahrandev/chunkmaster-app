import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";
import ffmpegStatic from "ffmpeg-static";
import {
  CHAPTERS_FILE_BY_ID,
  READING_LIBRARY_METADATA,
} from "@/data/reading-library";
import type {
  ReadingAudioParagraphCue,
  ReadingChapterAudio,
} from "@/data/reading-audio-manifest";

type AudioProvider = "deepgram" | "cloudflare";
type CefrLevel = "A1" | "A2" | "B1" | "B2";

interface RawParagraph {
  index: number;
  text: string;
}

interface RawChapter {
  index: number;
  title: string;
  titleAr?: string;
  paragraphs: RawParagraph[];
}

interface NormalizedWavMetrics {
  durationSec: number;
}

const DEFERRED_LONG_NOVELS = new Set<string>();

const BOOK_NARRATOR_VOICE: Record<string, string> = {
  // UK Male — classic British stories & detective fiction
  sherlock_holmes: "draco",
  jekyll_and_hyde: "draco",
  frankenstein: "draco",
  oliver_london_a1: "draco",
  oliver_twist_a2: "draco",
  christmas_carol_a2: "draco",
  around_the_world_80_days_a2: "draco",
  treasure_island_a2: "draco",
  mystery_silver_clock_a2: "draco",
  // US Male — adventure & folktales
  robinson_crusoe_a1: "atlas",
  new_city_new_start_a1: "atlas",
  call_of_the_wild: "atlas",
  great_gatsby: "atlas",
  sinbad: "atlas",
  ali_baba: "atlas",
  aladdin: "atlas",
  juha_funny_tales_a1: "atlas",
  fsrs_spaced_repetition: "atlas",
  // US Female — warm stories & classic fantasy
  cinderella: "thalia",
  morning_coffee_cairo_a1: "thalia",
  aesop_fables_a1: "thalia",
  alice_wonderland: "thalia",
  // US Female — crisp educational articles
  lexical_approach_chunks: "helena",
  habit_loops_spaced_repetition: "helena",
};

const TARGET_WPM_BY_LEVEL: Record<CefrLevel, number> = {
  A1: 138,
  A2: 152,
  B1: 160,
  B2: 165,
};

const POST_TEMPO_MIN = 0.78;
const POST_TEMPO_MAX = 1.12;
const PARAGRAPH_GAP_SEC = 0.55;
const SUBCHUNK_GAP_SEC = 0.25;
const MAX_CHUNK_CHARS = 1400;
const MIN_REQUEST_INTERVAL_MS = 250;
const MIN_AUDIBLE_WAV_RMS = 0.01;
let nextRequestSlotAt = 0;

async function waitForRequestSlot(): Promise<void> {
  const now = Date.now();
  const scheduledAt = Math.max(now, nextRequestSlotAt);
  nextRequestSlotAt = scheduledAt + MIN_REQUEST_INTERVAL_MS;
  const waitMs = scheduledAt - now;
  if (waitMs > 0) {
    await delay(waitMs);
  }
}

function loadDotEnv(): void {
  const allowedKeys = new Set([
    "DEEPGRAM_API_KEY",
    "CLOUDFLARE_ACCOUNT_ID",
    "CLOUDFLARE_API_TOKEN",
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
      // Never load GEMINI_API_KEY or GROQ_API_KEY in reading generator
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

function resolveFfmpegPath(): string {
  const staticPath =
    typeof ffmpegStatic === "string"
      ? ffmpegStatic
      : (ffmpegStatic as { default?: string } | null)?.default;
  if (staticPath && existsSync(staticPath)) {
    return staticPath;
  }
  return "ffmpeg";
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function countSpokenWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

function computePostTempo(currentWpm: number, level: CefrLevel): number {
  if (!Number.isFinite(currentWpm) || currentWpm <= 0) return 1;
  const needed = TARGET_WPM_BY_LEVEL[level] / currentWpm;
  if (Math.abs(needed - 1) < 0.04) return 1;
  return Number(Math.min(POST_TEMPO_MAX, Math.max(POST_TEMPO_MIN, needed)).toFixed(3));
}

function splitOversizedParagraph(text: string, maxChars = MAX_CHUNK_CHARS): string[] {
  const clean = text.trim();
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
  const chunks: string[] = [];
  let current = "";

  for (const sentence of sentences) {
    if (sentence.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      const words = sentence.split(/\s+/).filter(Boolean);
      let wordRun = "";
      for (const word of words) {
        const next = wordRun ? `${wordRun} ${word}` : word;
        if (next.length <= maxChars) {
          wordRun = next;
        } else {
          if (wordRun) chunks.push(wordRun);
          wordRun = word;
        }
      }
      if (wordRun) chunks.push(wordRun);
      continue;
    }

    const candidate = current ? `${current} ${sentence}` : sentence;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) chunks.push(current);
      current = sentence;
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

async function synthDeepgram(
  apiKey: string,
  voice: string,
  text: string
): Promise<Buffer> {
  const model = `aura-2-${voice}-en`;
  let lastError: unknown;

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    await waitForRequestSlot();

    try {
      const res = await fetch(
        `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(model)}&encoding=mp3`,
        {
          method: "POST",
          signal: AbortSignal.timeout(90_000),
          headers: {
            Authorization: `Token ${apiKey}`,
            "Content-Type": "application/json",
            Connection: "close",
          },
          body: JSON.stringify({ text }),
        }
      );

      if (res.ok) {
        return Buffer.from(await res.arrayBuffer());
      }

      const errText = await res.text().catch(() => "");
      lastError = new Error(`Deepgram HTTP ${res.status} (${model}): ${errText}`);
      if ((res.status === 429 || res.status >= 500) && attempt < 5) {
        await delay(1500 * attempt);
        continue;
      }
      break;
    } catch (err) {
      lastError = err;
      if (attempt < 5) {
        console.warn(
          `  ↻ Deepgram transient error (${model}, attempt ${attempt}/5): ${err instanceof Error ? err.message : err}`
        );
        await delay(1500 * attempt);
        continue;
      }
      break;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function synthCloudflare(
  accountId: string,
  apiToken: string,
  voice: string,
  text: string
): Promise<Buffer> {
  const model = "@cf/deepgram/aura-2-en";
  let lastError: unknown;

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    await waitForRequestSlot();

    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(90_000),
          headers: {
            Authorization: `Bearer ${apiToken}`,
            "Content-Type": "application/json",
            Connection: "close",
          },
          body: JSON.stringify({ text, speaker: voice, encoding: "mp3" }),
        }
      );

      if (res.ok) {
        const contentType = (res.headers.get("content-type") || "").toLowerCase();
        if (contentType.includes("application/json")) {
          const json = (await res.json()) as {
            success?: boolean;
            result?: { audio?: string };
          };
          const base64Audio = json?.result?.audio;
          if (json?.success === false || typeof base64Audio !== "string" || !base64Audio) {
            throw new Error(`Cloudflare Aura-2 invalid JSON audio payload (${voice})`);
          }
          return Buffer.from(base64Audio, "base64");
        }
        return Buffer.from(await res.arrayBuffer());
      }

      const errText = await res.text().catch(() => "");
      lastError = new Error(`Cloudflare HTTP ${res.status} (${voice}): ${errText}`);
      if ((res.status === 429 || res.status >= 500) && attempt < 5) {
        await delay(1500 * attempt);
        continue;
      }
      break;
    } catch (err) {
      lastError = err;
      if (attempt < 5) {
        console.warn(
          `  ↻ Cloudflare transient error (${voice}, attempt ${attempt}/5): ${err instanceof Error ? err.message : err}`
        );
        await delay(1500 * attempt);
        continue;
      }
      break;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

function computeWavRms(wavPath: string): number {
  const buf = readFileSync(wavPath);
  if (
    buf.length < 44 ||
    buf.subarray(0, 4).toString("ascii") !== "RIFF" ||
    buf.subarray(8, 12).toString("ascii") !== "WAVE"
  ) {
    throw new Error(`Invalid WAV header in ${wavPath}`);
  }

  let bitsPerSample = 16;
  let dataOffset = 0;
  let dataBytes = 0;
  let offset = 12;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.subarray(offset, offset + 4).toString("ascii");
    const chunkSize = buf.readUInt32LE(offset + 4);
    const bodyStart = offset + 8;

    if (chunkId === "fmt " && bodyStart + 16 <= buf.length) {
      bitsPerSample = buf.readUInt16LE(bodyStart + 14);
    } else if (chunkId === "data") {
      dataOffset = bodyStart;
      dataBytes = Math.min(chunkSize, buf.length - bodyStart);
      break;
    }

    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (dataBytes <= 0 || bitsPerSample !== 16) {
    throw new Error(`Unsupported or empty PCM data in ${wavPath}`);
  }

  let sumSquares = 0;
  let samples = 0;
  for (let i = dataOffset; i + 1 < dataOffset + dataBytes; i += 2) {
    const value = buf.readInt16LE(i) / 32768;
    sumSquares += value * value;
    samples += 1;
  }

  return Math.sqrt(sumSquares / Math.max(1, samples));
}

function isAudibleWav(wavPath: string): boolean {
  try {
    return computeWavRms(wavPath) >= MIN_AUDIBLE_WAV_RMS;
  } catch {
    return false;
  }
}

function inspectWavMetrics(wavPath: string): NormalizedWavMetrics {
  const buf = readFileSync(wavPath);
  if (
    buf.length < 44 ||
    buf.subarray(0, 4).toString("ascii") !== "RIFF" ||
    buf.subarray(8, 12).toString("ascii") !== "WAVE"
  ) {
    throw new Error(`Invalid WAV header in ${wavPath}`);
  }

  let sampleRate = 24000;
  let channels = 1;
  let bitsPerSample = 16;
  let dataBytes = 0;
  let offset = 12;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.subarray(offset, offset + 4).toString("ascii");
    const chunkSize = buf.readUInt32LE(offset + 4);
    const bodyStart = offset + 8;

    if (chunkId === "fmt " && bodyStart + 16 <= buf.length) {
      channels = buf.readUInt16LE(bodyStart + 2);
      sampleRate = buf.readUInt32LE(bodyStart + 4);
      bitsPerSample = buf.readUInt16LE(bodyStart + 14);
    } else if (chunkId === "data") {
      dataBytes = chunkSize;
      break;
    }

    offset = bodyStart + chunkSize + (chunkSize % 2);
  }

  if (dataBytes <= 0) {
    throw new Error(`No audio data chunk found in ${wavPath}`);
  }

  const bytesPerSecond = sampleRate * channels * (bitsPerSample / 8);
  return { durationSec: dataBytes / bytesPerSecond };
}

function normalizeMp3ToWav(
  ffmpegBin: string,
  mp3Bytes: Buffer,
  destWavPath: string
): void {
  const tmpMp3 = `${destWavPath}.tmp.mp3`;
  writeFileSync(tmpMp3, mp3Bytes);
  try {
    execFileSync(
      ffmpegBin,
      [
        "-y",
        "-i",
        tmpMp3,
        "-af",
        "loudnorm=I=-16:TP=-1.5:LRA=11",
        "-ac",
        "1",
        "-ar",
        "24000",
        "-c:a",
        "pcm_s16le",
        destWavPath,
      ],
      { stdio: "pipe" }
    );
    if (!isAudibleWav(destWavPath)) {
      throw new Error(`Silent audio output detected in ${basename(destWavPath)}`);
    }
  } catch (err) {
    if (existsSync(destWavPath)) unlinkSync(destWavPath);
    throw err;
  } finally {
    if (existsSync(tmpMp3)) unlinkSync(tmpMp3);
  }
}

function ensureSilenceWav(
  ffmpegBin: string,
  cacheRoot: string,
  durationSec: number,
  filename: string
): string {
  const silencePath = join(cacheRoot, filename);
  if (!existsSync(silencePath)) {
    execFileSync(
      ffmpegBin,
      [
        "-y",
        "-f",
        "lavfi",
        "-i",
        "anullsrc=r=24000:cl=mono",
        "-t",
        String(durationSec),
        "-c:a",
        "pcm_s16le",
        silencePath,
      ],
      { stdio: "pipe" }
    );
  }
  return silencePath;
}

function serializeManifest(manifest: Record<string, ReadingChapterAudio>): string {
  const sortedEntries = Object.entries(manifest).sort(([a], [b]) => {
    const [bookA, chA] = a.split(":");
    const [bookB, chB] = b.split(":");
    if (bookA !== bookB) return bookA.localeCompare(bookB);
    return Number(chA) - Number(chB);
  });

  const sortedObj: Record<string, ReadingChapterAudio> = {};
  for (const [key, value] of sortedEntries) {
    sortedObj[key] = value;
  }

  return `import { resolveStaticMediaUrl } from "@/lib/media-cdn";

export interface ReadingAudioParagraphCue {
  index: number;
  startSec: number;
  endSec: number;
}

export interface ReadingChapterAudio {
  audioUrl: string;
  durationSec: number;
  voice: string;
  provider: "deepgram" | "cloudflare";
  storage?: "local" | "cdn";
  paragraphs: ReadingAudioParagraphCue[];
}

export const READING_AUDIO_MANIFEST: Record<string, ReadingChapterAudio> = ${JSON.stringify(sortedObj, null, 2)};

export function findReadingChapterAudio(
  itemId: string,
  chapterIndex: number
): ReadingChapterAudio | undefined {
  return READING_AUDIO_MANIFEST[\`\${itemId}:\${chapterIndex}\`];
}

export function resolveReadingAudioUrl(
  entry: Pick<ReadingChapterAudio, "audioUrl" | "storage">,
  cdnBaseOverride?: string
): string {
  if (/^https?:\\/\\//i.test(entry.audioUrl)) {
    return entry.audioUrl;
  }
  if (entry.storage === "cdn") {
    const rawBase = (
      cdnBaseOverride ??
      process.env.NEXT_PUBLIC_AUDIO_CDN_URL ??
      ""
    )
      .trim()
      .replace(/\\/+$/, "");
    if (rawBase) {
      return \`\${rawBase}\${entry.audioUrl.startsWith("/") ? "" : "/"}\${entry.audioUrl}\`;
    }
  }
  return resolveStaticMediaUrl(entry.audioUrl);
}
`;
}

async function main() {
  loadDotEnv();
  const deepgramKey = process.env.DEEPGRAM_API_KEY?.trim() || "";
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || "";
  const cfApiToken = process.env.CLOUDFLARE_API_TOKEN?.trim() || "";

  const onlyArg = process.argv.find((arg) => arg.startsWith("--only="));
  const onlyIds = onlyArg
    ? new Set(
        onlyArg
          .slice("--only=".length)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      )
    : null;
  const levelArg = process.argv.find((arg) => arg.startsWith("--level="));
  const onlyLevel = levelArg
    ? (levelArg.slice("--level=".length).trim().toUpperCase() as CefrLevel)
    : null;
  const providerArg = process.argv.find((arg) => arg.startsWith("--provider="));
  const provider: AudioProvider =
    providerArg?.slice("--provider=".length).trim().toLowerCase() === "cloudflare"
      ? "cloudflare"
      : "deepgram";
  const targetArg = process.argv.find((arg) => arg.startsWith("--target="));
  const target: "local" | "cdn" =
    targetArg?.slice("--target=".length).trim().toLowerCase() === "cdn"
      ? "cdn"
      : "local";
  const formatArg = process.argv.find((arg) => arg.startsWith("--format="));
  const formatRaw = formatArg?.slice("--format=".length).trim().toLowerCase();
  const format: "mp3" | "m4a" =
    formatRaw === "m4a" || formatRaw === "mp3"
      ? formatRaw
      : target === "cdn"
        ? "m4a"
        : "mp3";
  const outDirArg = process.argv.find((arg) => arg.startsWith("--out-dir="));
  const concurrencyArg = process.argv.find((arg) =>
    arg.startsWith("--concurrency=")
  );
  const concurrency = Math.min(
    6,
    Math.max(
      1,
      Number.parseInt(concurrencyArg?.slice("--concurrency=".length) ?? "1", 10) ||
        1
    )
  );
  const forceEncode = process.argv.includes("--force");

  if (provider === "deepgram" && !deepgramKey) {
    throw new Error("Missing DEEPGRAM_API_KEY in .env.local");
  }
  if (provider === "cloudflare" && (!cfAccountId || !cfApiToken)) {
    throw new Error("Missing CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN in .env.local");
  }

  const targetBooks = READING_LIBRARY_METADATA.filter((book) => {
    if (onlyIds) return onlyIds.has(book.id);
    if (DEFERRED_LONG_NOVELS.has(book.id)) return false;
    if (onlyLevel && book.difficulty !== onlyLevel) return false;
    return true;
  });

  if (targetBooks.length === 0) {
    throw new Error("No reading items matched the provided filters.");
  }

  const cacheRoot = join(process.cwd(), ".cache", "reading-tts");
  const cdnRoot = outDirArg
    ? outDirArg.slice("--out-dir=".length).trim()
    : join(process.cwd(), "cloudflare-audio");
  const audioRoot =
    target === "cdn"
      ? join(cdnRoot, "reading")
      : join(process.cwd(), "public", "audio", "reading");
  const manifestPath = join(process.cwd(), "src", "data", "reading-audio-manifest.ts");
  mkdirSync(cacheRoot, { recursive: true });
  mkdirSync(audioRoot, { recursive: true });

  if (target === "cdn") {
    mkdirSync(cdnRoot, { recursive: true });
    writeFileSync(
      join(cdnRoot, "_headers"),
      `/reading/*
  Cache-Control: public, max-age=31536000, immutable
  Access-Control-Allow-Origin: *

/audio/*
  Cache-Control: public, max-age=31536000, immutable
  Access-Control-Allow-Origin: *

/covers/*
  Cache-Control: public, max-age=31536000, immutable
  Access-Control-Allow-Origin: *
`,
      "utf8"
    );
  }

  const ffmpegBin = resolveFfmpegPath();
  const paraSilenceWav = ensureSilenceWav(
    ffmpegBin,
    cacheRoot,
    PARAGRAPH_GAP_SEC,
    "silence-550ms.wav"
  );
  const subchunkSilenceWav = ensureSilenceWav(
    ffmpegBin,
    cacheRoot,
    SUBCHUNK_GAP_SEC,
    "silence-250ms.wav"
  );

  let manifest: Record<string, ReadingChapterAudio> = {};
  try {
    const existing = (await import("../src/data/reading-audio-manifest")) as {
      READING_AUDIO_MANIFEST?: Record<string, ReadingChapterAudio>;
    };
    if (existing.READING_AUDIO_MANIFEST) {
      manifest = { ...existing.READING_AUDIO_MANIFEST };
    }
  } catch {
    manifest = {};
  }

  let totalEncodedChapters = 0;
  let totalSkippedChapters = 0;
  let totalSynthesizedChars = 0;

  console.log(
    `=== Reading Audiobook Studio (${provider}, target=${target}, format=${format}) — ${targetBooks.length} book(s) ===`
  );

  for (const book of targetBooks) {
    const relFile = CHAPTERS_FILE_BY_ID[book.id];
    if (!relFile) {
      console.warn(`  ⚠ Missing chapters file mapping for ${book.id}; skipping.`);
      continue;
    }

    const chaptersRaw = JSON.parse(
      readFileSync(join(process.cwd(), "src", "data", relFile), "utf8")
    ) as RawChapter[];
    const voice = BOOK_NARRATOR_VOICE[book.id] ?? "atlas";
    const level = book.difficulty as CefrLevel;
    const bookCacheDir = join(cacheRoot, book.id);
    const bookOutDir = join(audioRoot, book.id);
    mkdirSync(bookCacheDir, { recursive: true });
    mkdirSync(bookOutDir, { recursive: true });

    console.log(`\n📖 ${book.id} (${level}, voice=${voice}, ${chaptersRaw.length} ch)`);

    for (const chapter of chaptersRaw) {
      const manifestKey = `${book.id}:${chapter.index}`;
      const chPad = String(chapter.index).padStart(2, "0");
      const outFilename = `ch-${chPad}.${format}`;
      const audioOutPath = join(bookOutDir, outFilename);
      const audioUrl =
        target === "cdn"
          ? `/reading/${book.id}/${outFilename}`
          : `/audio/reading/${book.id}/${outFilename}`;

      if (
        !forceEncode &&
        existsSync(audioOutPath) &&
        manifest[manifestKey] &&
        manifest[manifestKey].voice === voice &&
        manifest[manifestKey].provider === provider &&
        manifest[manifestKey].audioUrl === audioUrl
      ) {
        totalSkippedChapters += 1;
        console.log(`  ⏭ ${outFilename} already ready (${manifest[manifestKey].durationSec}s)`);
        continue;
      }

      const validParagraphs = chapter.paragraphs.filter((p) => p.text.trim().length > 0);
      if (validParagraphs.length === 0) continue;

      const chunkTasks: Array<{
        text: string;
        wavPath: string;
      }> = [];
      const synthesizedParas: Array<{
        index: number;
        words: number;
        chunkWavs: string[];
        rawDurSec: number;
      }> = [];

      for (const para of validParagraphs) {
        const subChunks = splitOversizedParagraph(para.text.trim());
        const chunkWavs: string[] = [];

        for (let cIdx = 0; cIdx < subChunks.length; cIdx += 1) {
          const text = subChunks[cIdx];
          const hash = createHash("sha256")
            .update(`${provider}::${voice}::${text}`)
            .digest("hex")
            .slice(0, 12);
          const wavPath = join(
            bookCacheDir,
            `ch-${chPad}-p-${String(para.index).padStart(2, "0")}-c-${cIdx}-${hash}.wav`
          );

          if (existsSync(wavPath) && !isAudibleWav(wavPath)) {
            console.warn(`  ⚠ Silent cached WAV ${basename(wavPath)}; regenerating.`);
            unlinkSync(wavPath);
          }

          if (!existsSync(wavPath)) {
            chunkTasks.push({ text, wavPath });
          }

          chunkWavs.push(wavPath);
        }

        synthesizedParas.push({
          index: para.index,
          words: countSpokenWords(para.text),
          chunkWavs,
          rawDurSec: 0,
        });
      }

      if (chunkTasks.length > 0) {
        let nextIdx = 0;
        let doneCount = 0;
        let workerError: unknown = null;
        const workerCount = Math.min(concurrency, chunkTasks.length);

        await Promise.all(
          Array.from({ length: workerCount }, async () => {
            while (!workerError) {
              const currentIdx = nextIdx;
              nextIdx += 1;
              if (currentIdx >= chunkTasks.length) break;
              const task = chunkTasks[currentIdx];
              try {
                const mp3Buf =
                  provider === "cloudflare"
                    ? await synthCloudflare(cfAccountId, cfApiToken, voice, task.text)
                    : await synthDeepgram(deepgramKey, voice, task.text);
                normalizeMp3ToWav(ffmpegBin, mp3Buf, task.wavPath);
                totalSynthesizedChars += task.text.length;
                doneCount += 1;
                if (
                  chunkTasks.length >= 15 &&
                  (doneCount % 15 === 0 || doneCount === chunkTasks.length)
                ) {
                  console.log(
                    `  … ch-${chPad}: ${doneCount}/${chunkTasks.length} chunk(s) synthesized`
                  );
                }
              } catch (err) {
                workerError = err;
                break;
              }
            }
          })
        );

        if (workerError) {
          throw workerError;
        }
      }

      for (const para of synthesizedParas) {
        let rawDurSec = 0;
        for (const wavPath of para.chunkWavs) {
          rawDurSec += inspectWavMetrics(wavPath).durationSec;
        }
        para.rawDurSec = rawDurSec;
      }

      // Zero-quota level pace calibration via FFmpeg atempo on local WAV copies
      const totalWords = synthesizedParas.reduce((acc, p) => acc + p.words, 0);
      const totalRawDur = synthesizedParas.reduce((acc, p) => acc + p.rawDurSec, 0);
      const currentWpm = totalRawDur > 0 ? totalWords / (totalRawDur / 60) : 0;
      const tempo = computePostTempo(currentWpm, level);

      if (tempo !== 1) {
        console.log(
          `  ⏱ ch-${chPad} pace calibration: ${currentWpm.toFixed(0)} → ~${TARGET_WPM_BY_LEVEL[level]} WPM (atempo ${tempo}x)`
        );
      }

      const concatLines: string[] = [];
      const cues: ReadingAudioParagraphCue[] = [];
      let cursorSec = 0;

      for (let pIdx = 0; pIdx < synthesizedParas.length; pIdx += 1) {
        const para = synthesizedParas[pIdx];
        const paraStart = Number(cursorSec.toFixed(2));

        for (let cIdx = 0; cIdx < para.chunkWavs.length; cIdx += 1) {
          const rawWav = para.chunkWavs[cIdx];
          let finalWav = rawWav;
          if (tempo !== 1) {
            const scaledPath = join(
              bookCacheDir,
              `scaled-${tempo.toFixed(3)}-${basename(rawWav)}`
            );
            if (existsSync(scaledPath) && !isAudibleWav(scaledPath)) {
              unlinkSync(scaledPath);
            }
            if (!existsSync(scaledPath)) {
              execFileSync(
                ffmpegBin,
                [
                  "-y",
                  "-i",
                  rawWav,
                  "-filter:a",
                  `atempo=${tempo.toFixed(3)}`,
                  "-ac",
                  "1",
                  "-ar",
                  "24000",
                  "-c:a",
                  "pcm_s16le",
                  scaledPath,
                ],
                { stdio: "pipe" }
              );
            }
            finalWav = scaledPath;
          }

          const dur = inspectWavMetrics(finalWav).durationSec;
          const escaped = finalWav.replace(/\\/g, "/").replace(/'/g, "'\\''");
          concatLines.push(`file '${escaped}'`);
          cursorSec += dur;

          if (cIdx < para.chunkWavs.length - 1) {
            const subSilEsc = subchunkSilenceWav
              .replace(/\\/g, "/")
              .replace(/'/g, "'\\''");
            concatLines.push(`file '${subSilEsc}'`);
            cursorSec += SUBCHUNK_GAP_SEC;
          }
        }

        const paraEnd = Number(Math.max(paraStart + 0.1, cursorSec).toFixed(2));
        cues.push({
          index: para.index,
          startSec: paraStart,
          endSec: paraEnd,
        });

        if (pIdx < synthesizedParas.length - 1) {
          const silEsc = paraSilenceWav.replace(/\\/g, "/").replace(/'/g, "'\\''");
          concatLines.push(`file '${silEsc}'`);
          cursorSec = Math.max(paraEnd, cursorSec) + PARAGRAPH_GAP_SEC;
        }
      }

      const concatTxt = join(bookCacheDir, `concat-ch-${chPad}.txt`);
      writeFileSync(concatTxt, concatLines.join("\n"), "utf8");

      execFileSync(
        ffmpegBin,
        format === "m4a"
          ? [
              "-y",
              "-f",
              "concat",
              "-safe",
              "0",
              "-i",
              concatTxt,
              "-ac",
              "1",
              "-ar",
              "24000",
              "-c:a",
              "aac",
              "-b:a",
              "24k",
              "-movflags",
              "+faststart",
              audioOutPath,
            ]
          : [
              "-y",
              "-f",
              "concat",
              "-safe",
              "0",
              "-i",
              concatTxt,
              "-ac",
              "1",
              "-ar",
              "24000",
              "-b:a",
              "32k",
              audioOutPath,
            ],
        { stdio: "pipe" }
      );

      const durationSec = Math.max(1, Math.round(cues[cues.length - 1].endSec));
      manifest[manifestKey] = {
        audioUrl,
        durationSec,
        voice,
        provider,
        ...(target === "cdn" ? { storage: "cdn" as const } : {}),
        paragraphs: cues,
      };
      totalEncodedChapters += 1;
      console.log(
        `  ✓ ${outFilename} (${durationSec}s, ${cues.length} paragraphs)`
      );

      // Persist manifest incrementally so progress is never lost
      writeFileSync(manifestPath, serializeManifest(manifest), "utf8");
    }
  }

  writeFileSync(manifestPath, serializeManifest(manifest), "utf8");
  console.log(
    `\n✓ Done! Encoded: ${totalEncodedChapters}, Skipped: ${totalSkippedChapters}, Synthesized chars: ${totalSynthesizedChars.toLocaleString()}, Total manifest chapters: ${Object.keys(manifest).length}`
  );
}

main().catch((err) => {
  console.error("Failed to generate reading audio:", err);
  process.exit(1);
});
