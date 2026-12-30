import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import ffmpegStatic from "ffmpeg-static";
import type {
  PodcastCue,
  PodcastTranscript,
  PodcastWordTiming,
} from "../src/lib/podcast-loader";
import {
  applyDeterministicFixes,
  extractBibleKeyterms,
  lintPodcastTranscript,
  reconcileCueWords,
} from "../src/lib/podcast-transcript-audit";

interface RawWord {
  word: string;
  start: number;
  end: number;
}

interface RawSegment {
  start: number;
  end: number;
  text: string;
  words: RawWord[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function loadDotEnv(): void {
  const allowedKeys = new Set(["GROQ_API_KEY", "DEEPGRAM_API_KEY"]);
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

function resolveBiblePath(slug: string, explicitPath?: string): string | null {
  if (explicitPath) {
    const abs = resolve(process.cwd(), explicitPath);
    if (!existsSync(abs)) {
      throw new Error(`--bible file not found: ${explicitPath}`);
    }
    return abs;
  }

  const sourcesDir = join(process.cwd(), "scripts", "podcast-sources");
  if (!existsSync(sourcesDir)) return null;

  const stopWords = new Set(["the", "and", "your", "for", "with", "from", "into", "of", "in", "on", "to", "a", "an"]);
  const slugTokens = slug
    .toLowerCase()
    .split("-")
    .filter((t) => t.length >= 3 && !stopWords.has(t));
  if (slugTokens.length === 0) return null;

  let bestFile: string | null = null;
  let bestScore = 0;
  for (const file of readdirSync(sourcesDir)) {
    if (!file.endsWith(".md")) continue;
    const lower = file.toLowerCase();
    const score = slugTokens.reduce((acc, tok) => acc + (lower.includes(tok) ? 1 : 0), 0);
    if (score > bestScore) {
      bestScore = score;
      bestFile = join(sourcesDir, file);
    }
  }
  return bestScore > 0 ? bestFile : null;
}

function getFfmpegBinary(): string {
  if (!ffmpegStatic || typeof ffmpegStatic !== "string") {
    throw new Error("ffmpeg-static binary path could not be resolved.");
  }
  return ffmpegStatic;
}

function probeDurationSec(ffmpegPath: string, filePath: string): number {
  let stderr = "";
  try {
    execFileSync(ffmpegPath, ["-i", filePath], {
      stdio: ["ignore", "pipe", "pipe"],
      encoding: "utf8",
    });
  } catch (err) {
    const execErr = err as { stderr?: string | Buffer };
    stderr =
      typeof execErr.stderr === "string"
        ? execErr.stderr
        : execErr.stderr?.toString("utf8") ?? "";
  }
  const match = /Duration:\s*(\d{2}):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(stderr);
  if (!match) {
    throw new Error(`Could not parse audio duration from FFmpeg output for ${filePath}`);
  }
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  return Math.round((hours * 3600 + minutes * 60 + seconds) * 100) / 100;
}

function compressAudioToM4a(
  ffmpegPath: string,
  inputPath: string,
  outputPath: string
): { durationSec: number; fileSizeBytes: number } {
  mkdirSync(join(process.cwd(), "public", "audio", "podcasts"), {
    recursive: true,
  });

  console.log(`[audio] Compressing ${inputPath} -> ${outputPath} (32k mono AAC + loudnorm + faststart)...`);
  execFileSync(
    ffmpegPath,
    [
      "-y",
      "-i",
      inputPath,
      "-vn",
      "-ac",
      "1",
      "-ar",
      "24000",
      "-c:a",
      "aac",
      "-b:a",
      "32k",
      "-af",
      "loudnorm=I=-16:TP=-1.5:LRA=11",
      "-movflags",
      "+faststart",
      outputPath,
    ],
    { stdio: ["ignore", "ignore", "pipe"] }
  );

  const fileSizeBytes = statSync(outputPath).size;
  const durationSec = probeDurationSec(ffmpegPath, outputPath);
  const mb = (fileSizeBytes / (1024 * 1024)).toFixed(2);
  console.log(`[audio] Done! Duration: ${durationSec}s, Size: ${mb} MB (${fileSizeBytes} bytes)`);
  return { durationSec, fileSizeBytes };
}

interface DeepgramWordRaw {
  word?: string;
  punctuated_word?: string;
  start?: number;
  end?: number;
}

interface DeepgramUtteranceRaw {
  start?: number;
  end?: number;
  transcript?: string;
  words?: DeepgramWordRaw[];
}

function sanitizeRawWords(words: readonly DeepgramWordRaw[] | undefined): RawWord[] {
  if (!Array.isArray(words)) return [];
  const out: RawWord[] = [];
  for (const w of words) {
    const raw = (w.punctuated_word ?? w.word ?? "").replace(/\s+/g, " ").trim();
    if (!raw) continue;
    const parts = raw.split(" ").filter(Boolean);
    const start = Number(w.start ?? 0);
    const end = Math.max(start, Number(w.end ?? start));
    if (parts.length === 1) {
      out.push({ word: parts[0], start, end });
    } else {
      const span = Math.max(0, end - start);
      const step = span / parts.length;
      for (let i = 0; i < parts.length; i += 1) {
        const ws = start + step * i;
        const we = i === parts.length - 1 ? end : start + step * (i + 1);
        out.push({ word: parts[i], start: ws, end: we });
      }
    }
  }
  return out;
}

function groupWordsIntoSegments(words: RawWord[]): RawSegment[] {
  if (words.length === 0) return [];
  const segments: RawSegment[] = [];
  let current: RawWord[] = [];

  for (let i = 0; i < words.length; i += 1) {
    const w = words[i];
    const prev = current[current.length - 1];
    if (prev) {
      const pause = w.start - prev.end;
      const segDuration = prev.end - current[0].start;
      const prevEndsSentence = /[.!?]["'”’)]*$/.test(prev.word);
      if (
        (prevEndsSentence && (segDuration >= 3.5 || current.length >= 10)) ||
        pause >= 1.1 ||
        current.length >= 26 ||
        segDuration >= 11
      ) {
        segments.push({
          start: current[0].start,
          end: prev.end,
          text: current.map((x) => x.word).join(" "),
          words: current,
        });
        current = [];
      }
    }
    current.push(w);
  }

  if (current.length > 0) {
    segments.push({
      start: current[0].start,
      end: current[current.length - 1].end,
      text: current.map((x) => x.word).join(" "),
      words: current,
    });
  }
  return segments;
}

async function transcribeWithDeepgramNova3(
  audioPath: string,
  apiKey: string,
  keyterms: string[]
): Promise<RawSegment[]> {
  const url = new URL("https://api.deepgram.com/v1/listen");
  url.searchParams.set("model", "nova-3");
  url.searchParams.set("smart_format", "true");
  url.searchParams.set("punctuate", "true");
  url.searchParams.set("utterances", "true");
  url.searchParams.set("language", "en");

  let appended = 0;
  for (const term of keyterms.slice(0, 50)) {
    const candidate = `${url.toString()}&keyterm=${encodeURIComponent(term)}`;
    if (candidate.length >= 3950) break;
    url.searchParams.append("keyterm", term);
    appended += 1;
  }

  console.log(
    `[stt] Transcribing with Deepgram Nova-3 (word-level timestamps, ${appended} keyterms)...`
  );

  const buffer = readFileSync(audioPath);
  const res = await fetch(url.toString(), {
    method: "POST",
    headers: {
      Authorization: `Token ${apiKey}`,
      "Content-Type": "audio/mp4",
    },
    body: buffer,
    signal: AbortSignal.timeout(240_000),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Deepgram Nova-3 STT failed (${res.status}): ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    results?: {
      channels?: Array<{
        alternatives?: Array<{
          words?: DeepgramWordRaw[];
        }>;
      }>;
      utterances?: DeepgramUtteranceRaw[];
    };
  };

  const utterances = data.results?.utterances ?? [];
  const utterancesWithWords = utterances.filter(
    (u) => Array.isArray(u.words) && u.words.length > 0
  );

  if (utterancesWithWords.length > 0) {
    return utterancesWithWords
      .map((u) => {
        const words = sanitizeRawWords(u.words);
        return {
          start: Number(u.start ?? words[0]?.start ?? 0),
          end: Number(u.end ?? words[words.length - 1]?.end ?? 0),
          text: words.map((w) => w.word).join(" "),
          words,
        };
      })
      .filter((s) => s.words.length > 0);
  }

  // Fallback: build segments directly from channel word array
  const channelWords = sanitizeRawWords(
    data.results?.channels?.[0]?.alternatives?.[0]?.words
  );
  if (channelWords.length === 0) {
    throw new Error("Deepgram Nova-3 returned no word-level timestamps.");
  }
  return groupWordsIntoSegments(channelWords);
}

async function transcribeWithGroq(
  audioPath: string,
  apiKey: string,
  keyterms: string[]
): Promise<RawSegment[]> {
  console.log("[stt] Falling back to Groq whisper-large-v3-turbo (segment + word timestamps)...");
  const buffer = readFileSync(audioPath);
  const formData = new FormData();
  const blob = new Blob([buffer], { type: "audio/mp4" });
  formData.append("file", blob, "episode.m4a");
  formData.append("model", "whisper-large-v3-turbo");
  formData.append("language", "en");
  formData.append("response_format", "verbose_json");
  formData.append("timestamp_granularities[]", "segment");
  formData.append("timestamp_granularities[]", "word");
  if (keyterms.length > 0) {
    formData.append("prompt", keyterms.slice(0, 25).join(", ").slice(0, 750));
  }

  const res = await fetch(
    "https://api.groq.com/openai/v1/audio/transcriptions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: formData,
      signal: AbortSignal.timeout(240_000),
    }
  );

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Groq STT failed (${res.status}): ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as {
    segments?: Array<{ start?: number; end?: number; text?: string }>;
    words?: Array<{ word?: string; start?: number; end?: number }>;
  };

  const allWords: RawWord[] = (data.words ?? [])
    .filter((w) => typeof w.word === "string" && w.word.trim().length > 0)
    .flatMap((w) =>
      sanitizeRawWords([
        {
          word: w.word,
          start: w.start,
          end: w.end,
        },
      ])
    );

  const rawSegs = (data.segments ?? []).filter(
    (s) => typeof s.text === "string" && s.text.trim().length > 0
  );

  if (rawSegs.length === 0) {
    if (allWords.length === 0) {
      throw new Error("Groq STT returned no segments or words.");
    }
    return groupWordsIntoSegments(allWords);
  }

  // Assign words to segments by timestamp midpoint overlap
  let wordCursor = 0;
  return rawSegs.map((seg) => {
    const start = Number(seg.start ?? 0);
    const end = Math.max(start, Number(seg.end ?? start));
    const segWords: RawWord[] = [];

    while (wordCursor < allWords.length) {
      const w = allWords[wordCursor];
      const mid = (w.start + w.end) / 2;
      if (mid > end + 0.08) break;
      if (mid >= start - 0.15) {
        segWords.push(w);
      }
      wordCursor += 1;
    }

    const segText = String(seg.text ?? "").replace(/\s+/g, " ").trim();
    if (segWords.length > 0) {
      // Preserve Whisper punctuation from segText when token count matches
      const reconciled = reconcileCueWords(
        segWords.map((w) => [w.word, w.start, w.end] as const),
        segText,
        start,
        end
      );
      return {
        start,
        end,
        text: segText,
        words: reconciled.map(([word, ws, we]) => ({ word, start: ws, end: we })),
      };
    }

    const fallback = reconcileCueWords(undefined, segText, start, end);
    return {
      start,
      end,
      text: segText,
      words: fallback.map(([word, ws, we]) => ({ word, start: ws, end: we })),
    };
  });
}

function normalizeAndMergeCues(
  rawSegments: RawSegment[],
  maxDurationSec: number
): PodcastCue[] {
  const cleaned: RawSegment[] = rawSegments
    .map((seg) => {
      const start = Math.max(0, Math.min(maxDurationSec, seg.start));
      const end = Math.max(start, Math.min(maxDurationSec, seg.end));
      const words = seg.words.filter((w) => w.word.trim().length > 0);
      const text = words.length > 0
        ? words.map((w) => w.word.trim()).join(" ")
        : seg.text.replace(/\s+/g, " ").trim();
      return { start, end, text, words };
    })
    .filter((seg) => seg.text.length > 0);

  const merged: RawSegment[] = [];
  for (const seg of cleaned) {
    const last = merged[merged.length - 1];
    if (!last) {
      merged.push({ ...seg, words: [...seg.words] });
      continue;
    }

    const lastDuration = last.end - last.start;
    const segDuration = seg.end - seg.start;
    const lastWordsCount = last.words.length || last.text.split(/\s+/).length;
    const segWordsCount = seg.words.length || seg.text.split(/\s+/).length;
    const lastEndsSentence = /[.!?]["'”’)]*$/.test(last.text);
    const gap = seg.start - last.end;
    const combinedDuration = seg.end - last.start;

    const shouldMergePrev =
      !lastEndsSentence &&
      gap < 1.2 &&
      combinedDuration <= 12 &&
      (lastDuration < 2.0 || lastWordsCount < 4 || segDuration < 2.0 || segWordsCount < 4);

    const shouldMergeTinyNext =
      gap < 1.2 &&
      combinedDuration <= 12 &&
      (segDuration < 1.6 || segWordsCount < 3) &&
      lastWordsCount <= 24;

    if (shouldMergePrev || shouldMergeTinyNext) {
      last.words = [...last.words, ...seg.words];
      last.text = last.words.length > 0
        ? last.words.map((w) => w.word.trim()).join(" ")
        : `${last.text} ${seg.text}`.replace(/\s+/g, " ").trim();
      last.end = Math.max(last.end, seg.end);
    } else {
      merged.push({ ...seg, words: [...seg.words] });
    }
  }

  let prevEnd = 0;
  return merged.map((seg, idx) => {
    const startSec = round2(
      Math.max(prevEnd, Math.min(maxDurationSec - 0.1, seg.start))
    );
    const rawEnd = Math.max(startSec + 0.1, seg.end);
    const endSec = round2(Math.min(maxDurationSec, rawEnd));
    prevEnd = endSec;

    const textTokens = seg.text.split(/\s+/).filter(Boolean);
    let words: PodcastWordTiming[];

    if (seg.words.length === textTokens.length && textTokens.length > 0) {
      let lastWordStart = startSec;
      words = seg.words.map((w, wIdx) => {
        const ws = round2(Math.max(lastWordStart, Math.min(endSec, w.start)));
        const we = round2(Math.max(ws, Math.min(endSec, w.end)));
        lastWordStart = ws;
        return [textTokens[wIdx], ws, we] as const;
      });
    } else {
      const oldTuples = seg.words.map((w) => [w.word, w.start, w.end] as const);
      words = reconcileCueWords(oldTuples, seg.text, startSec, endSec);
    }

    const rebuiltText = words.map((w) => w[0]).join(" ");
    return {
      id: `c${idx + 1}`,
      startSec,
      endSec,
      text: rebuiltText,
      words,
    };
  });
}

async function main(): Promise<void> {
  loadDotEnv();
  const args = parseArgs(process.argv.slice(2));

  const slug = typeof args.slug === "string" ? args.slug.trim() : "";
  const inputPath = typeof args.input === "string" ? args.input.trim() : "";
  const bibleArg = typeof args.bible === "string" ? args.bible.trim() : undefined;
  const skipAudio = Boolean(args["skip-audio"]);
  const skipStt = Boolean(args["skip-stt"]);

  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    throw new Error("Provide a valid --slug (lowercase letters, digits, hyphens).");
  }

  const audioOutputPath = join(process.cwd(), "public", "audio", "podcasts", `${slug}.m4a`);
  const transcriptOutputPath = join(
    process.cwd(),
    "src",
    "data",
    "podcast-transcripts",
    `${slug}.json`
  );
  const ffmpegPath = getFfmpegBinary();

  let durationSec = 0;
  let fileSizeBytes = 0;

  if (!skipAudio) {
    if (!inputPath || !existsSync(inputPath)) {
      throw new Error(`Input audio file not found: ${inputPath}`);
    }
    const result = compressAudioToM4a(ffmpegPath, inputPath, audioOutputPath);
    durationSec = result.durationSec;
    fileSizeBytes = result.fileSizeBytes;
  } else {
    if (!existsSync(audioOutputPath)) {
      throw new Error(`--skip-audio set, but output audio missing: ${audioOutputPath}`);
    }
    fileSizeBytes = statSync(audioOutputPath).size;
    durationSec = probeDurationSec(ffmpegPath, audioOutputPath);
    console.log(`[audio] Skipped compression. Duration: ${durationSec}s, Size: ${fileSizeBytes} bytes`);
  }

  const roundedDurationSec = Math.round(durationSec);

  if (!skipStt) {
    const biblePath = resolveBiblePath(slug, bibleArg);
    let keyterms: string[] = [];
    if (biblePath) {
      keyterms = extractBibleKeyterms(readFileSync(biblePath, "utf8"), 50);
      console.log(`[bible] Loaded ${keyterms.length} keyterms from ${biblePath}`);
    }

    const deepgramKey = process.env.DEEPGRAM_API_KEY?.trim();
    const groqKey = process.env.GROQ_API_KEY?.trim();

    let rawSegments: RawSegment[] | null = null;
    if (deepgramKey) {
      try {
        rawSegments = await transcribeWithDeepgramNova3(
          audioOutputPath,
          deepgramKey,
          keyterms
        );
        console.log(`[stt] Deepgram Nova-3 returned ${rawSegments.length} raw segments.`);
      } catch (err) {
        console.warn(
          `[stt] Deepgram Nova-3 failed: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    if (!rawSegments && groqKey) {
      try {
        rawSegments = await transcribeWithGroq(audioOutputPath, groqKey, keyterms);
        console.log(`[stt] Groq returned ${rawSegments.length} raw segments.`);
      } catch (err) {
        console.warn(
          `[stt] Groq failed: ${err instanceof Error ? err.message : String(err)}`
        );
      }
    }

    if (!rawSegments || rawSegments.length === 0) {
      throw new Error("Both Deepgram Nova-3 and Groq STT failed or no API keys configured.");
    }

    const cues = normalizeAndMergeCues(rawSegments, roundedDurationSec);
    const rawTranscript: PodcastTranscript = {
      slug,
      durationSec: roundedDurationSec,
      cueCount: cues.length,
      cues,
    };

    const { transcript, changes } = applyDeterministicFixes(rawTranscript);
    if (changes.length > 0) {
      console.log(`[audit] Applied ${changes.length} deterministic fixes.`);
    }

    const issues = lintPodcastTranscript(transcript, { requireWords: true });
    console.log(
      `[audit] Post-import lint: ${issues.filter((i) => i.severity === "error").length} error(s), ${issues.filter((i) => i.severity === "warning").length} warning(s).`
    );
    for (const issue of issues.slice(0, 10)) {
      console.log(`  - [${issue.severity}] ${issue.cueId} (${issue.code}): ${issue.message}`);
    }

    mkdirSync(join(process.cwd(), "src", "data", "podcast-transcripts"), {
      recursive: true,
    });
    // Compact single-line JSON for word-tuple arrays keeps file size lean
    writeFileSync(transcriptOutputPath, JSON.stringify(transcript), "utf8");
    const jsonSizeKb = (statSync(transcriptOutputPath).size / 1024).toFixed(1);
    const totalWords = transcript.cues.reduce(
      (sum, cue) => sum + (cue.words?.length ?? 0),
      0
    );
    console.log(
      `[stt] Wrote ${transcript.cues.length} cues (${totalWords} timed words) to ${transcriptOutputPath} (${jsonSizeKb} KB uncompressed)`
    );
  }

  console.log(
    JSON.stringify({
      slug,
      audioUrl: `/audio/podcasts/${slug}.m4a`,
      durationSec: roundedDurationSec,
      fileSizeBytes,
      fileSizeMb: Number((fileSizeBytes / (1024 * 1024)).toFixed(2)),
    })
  );
}

main().catch((err) => {
  console.error(`[import-podcast-episode] ERROR:`, err instanceof Error ? err.message : err);
  process.exit(1);
});
