import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";
import ffmpegStatic from "ffmpeg-static";
import { GEMINI_TTS_MODELS } from "@/lib/ai-models";

type VoiceName = string;
type SpeakerId = "A" | "B" | "C" | "D";
type TtsProvider = "edge" | "gemini" | "groq" | "azure" | "deepgram" | "cloudflare";
type CliProviderMode = TtsProvider | "hybrid";
type SpeakerAgeGroup = "child" | "young" | "adult" | "senior";
type SpeakerGender = "male" | "female" | "neutral";

interface SourceSpeaker {
  id: SpeakerId;
  name: string;
  roleEn: string;
  roleAr: string;
  voice: VoiceName;
  provider?: TtsProvider;
  ageGroup?: SpeakerAgeGroup;
  gender?: SpeakerGender;
  rate?: string;
  pitch?: string;
  stylePrompt?: string;
}

interface SourceTurn {
  id: string;
  speaker: SpeakerId;
  text: string;
  translationAr: string;
}

interface ListeningSourceSpec {
  id: string;
  level: "A1" | "A2" | "B1" | "B2";
  orderInLevel: number;
  titleAr: string;
  titleEn: string;
  scenarioAr: string;
  scenarioEn: string;
  topicAr: string;
  shortTopicEn: string;
  shortTopicAr: string;
  shortScenarioEn: string;
  shortScenarioAr: string;
  attribution?: string;
  speakers: SourceSpeaker[];
  turns: SourceTurn[];
  grammarFocus: {
    roleEn: string;
    roleAr: string;
    topicEn: string;
    topicAr: string;
    patternFormula: string;
    explanationAr: string;
    explanationEn?: string;
    examplesFromDialogue: Array<{
      segmentIndex: number;
      highlight: string;
      noteAr: string;
      noteEn?: string;
    }>;
  };
  keyChunks: Array<{
    chunk: string;
    ipa: string;
    meaningEn: string;
    meaningAr: string;
    wordType: string;
    example: string;
  }>;
  comprehensionQuestions: Array<{
    id: string;
    questionEn: string;
    questionAr: string;
    options: [string, string, string, string];
    correctIndex: 0 | 1 | 2 | 3;
    explanationAr: string;
    explanationEn?: string;
    testsGrammar?: boolean;
  }>;
}

interface NormalizedWavMetrics {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  dataBytes: number;
  durationSec: number;
}

const SILENCE_GAP_SEC = 0.35;
const MIN_TTS_INTERVAL_MS = 4500;
const MIN_GROQ_INTERVAL_MS = 6500;
const MIN_AURA_INTERVAL_MS = 350;
const GROQ_SAFE_MAX_CHARS = 185;
const MIN_AUDIBLE_WAV_RMS = 0.01;
let lastTtsRequestAt = 0;
let lastGroqRequestAt = 0;
let lastAuraRequestAt = 0;

const EDGE_VOICE_MAP: Record<string, string> = {
  Charon: "en-US-AndrewNeural",
  Kore: "en-US-AvaNeural",
  Puck: "en-US-GuyNeural",
  Aoede: "en-US-EmmaNeural",
  Orus: "en-US-RogerNeural",
  Leda: "en-US-EmmaNeural",
  Fenrir: "en-US-BrianNeural",
  Zephyr: "en-US-JennyNeural",
  // Aura-2 fallback mappings (preserve gender/accent if emergency Edge fallback triggers)
  apollo: "en-US-AndrewNeural",
  orion: "en-US-AndrewNeural",
  atlas: "en-US-GuyNeural",
  arcas: "en-US-GuyNeural",
  draco: "en-GB-RyanNeural",
  zeus: "en-US-RogerNeural",
  hyperion: "en-GB-RyanNeural",
  odysseus: "en-US-BrianNeural",
  thalia: "en-US-AvaNeural",
  helena: "en-US-EmmaNeural",
  luna: "en-US-JennyNeural",
  athena: "en-US-EmmaNeural",
  aurora: "en-US-AvaNeural",
  pandora: "en-GB-SoniaNeural",
};

function normalizeAuraVoice(voice: string): string {
  return voice
    .trim()
    .toLowerCase()
    .replace(/^aura-2-/, "")
    .replace(/-en$/, "");
}

function resolveEdgeVoice(voice: string): string {
  if (/^en-[A-Z]{2}-/i.test(voice)) {
    return voice;
  }
  const normalizedAura = normalizeAuraVoice(voice);
  return EDGE_VOICE_MAP[voice] ?? EDGE_VOICE_MAP[normalizedAura] ?? "en-US-AndrewNeural";
}

const EDGE_RATE_BY_LEVEL: Record<ListeningSourceSpec["level"], string> = {
  A1: "-10%",
  A2: "-5%",
  B1: "+0%",
  B2: "+2%",
};

/**
 * Post-generation speaking-rate targets (words per minute) by CEFR level.
 * Applied AFTER TTS synthesis via FFmpeg `atempo` on cached/scaled WAV copies,
 * so voice/pace calibration never re-spends Gemini/Groq/Azure quota.
 */
export const TARGET_WPM_BY_LEVEL: Record<ListeningSourceSpec["level"], number> = {
  A1: 140,
  A2: 158,
  B1: 162,
  B2: 166,
};
export const POST_TEMPO_MIN = 0.7;
export const POST_TEMPO_MAX = 1.2;

export function computePostTempo(currentWpm: number, level: ListeningSourceSpec["level"]): number {
  if (!Number.isFinite(currentWpm) || currentWpm <= 0) return 1;
  const needed = TARGET_WPM_BY_LEVEL[level] / currentWpm;
  if (Math.abs(needed - 1) < 0.03) return 1;
  return Number(Math.min(POST_TEMPO_MAX, Math.max(POST_TEMPO_MIN, needed)).toFixed(3));
}

function countSpokenWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

const EDGE_TTS_PY = [
  "import asyncio, sys, time, edge_tts",
  "text, voice, rate, pitch, out_path = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5]",
  "async def run():",
  "    last_err = None",
  "    for attempt in range(1, 5):",
  "        try:",
  "            await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(out_path)",
  "            return",
  "        except Exception as err:",
  "            last_err = err",
  "            if attempt < 4:",
  "                await asyncio.sleep(attempt * 1.2)",
  "    raise last_err",
  "asyncio.run(run())",
].join("\n");

const CEFR_RANK: Record<"A1" | "A2" | "B1" | "B2", number> = {
  A1: 0,
  A2: 1,
  B1: 2,
  B2: 3,
};

function loadDotEnv() {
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
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!(key in process.env)) {
        process.env[key] = val;
      }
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

function getStylePromptForLevel(level: ListeningSourceSpec["level"]): string {
  if (level === "A1") {
    return "clear, warm, friendly American English speaker at a gentle, easy-to-follow natural pace";
  }
  if (level === "A2") {
    return "clear, warm, natural American English speaker with distinct conversational intonation";
  }
  return "natural, expressive conversational English speaker with authentic rhythm and clear articulation";
}

function parseRetryAfterMs(errText: string, retryAfterHeader: string | null): number | null {
  const bodyMatch = /retry\s+in\s+(\d+(?:\.\d+)?)\s*s/i.exec(errText);
  if (bodyMatch) {
    const sec = Number(bodyMatch[1]);
    if (Number.isFinite(sec) && sec >= 0) {
      return Math.ceil(sec * 1000);
    }
  }
  if (retryAfterHeader) {
    const num = Number(retryAfterHeader.trim());
    if (Number.isFinite(num) && num >= 0) {
      return Math.ceil(num * 1000);
    }
  }
  return null;
}

function isHardDailyQuotaError(errText: string): boolean {
  return /PerDay|RequestsPerDay|requests\s+per\s+day|daily.*quota|"quotaLimitValue":\s*"0"/i.test(
    errText
  );
}

export function synthesizeWithEdgeTts(
  text: string,
  voice: VoiceName,
  level: ListeningSourceSpec["level"],
  tmpMp3Path: string,
  rateOverride?: string,
  pitchOverride?: string
): { audioBytes: Buffer; mimeType: string } {
  const edgeVoice = resolveEdgeVoice(voice);
  const rate = rateOverride || EDGE_RATE_BY_LEVEL[level];
  const pitch = pitchOverride || "+0Hz";
  try {
    execFileSync(
      "python",
      ["-c", EDGE_TTS_PY, text, edgeVoice, rate, pitch, tmpMp3Path],
      { stdio: "pipe" }
    );
    const audioBytes = readFileSync(tmpMp3Path);
    return { audioBytes, mimeType: "audio/mpeg" };
  } finally {
    if (existsSync(tmpMp3Path)) {
      unlinkSync(tmpMp3Path);
    }
  }
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function callAzureSpeechTts(
  apiKey: string,
  region: string,
  text: string,
  voice: string,
  level: ListeningSourceSpec["level"],
  rateOverride?: string,
  pitchOverride?: string
): Promise<{ audioBytes: Buffer; mimeType: string }> {
  const msVoice = resolveEdgeVoice(voice);
  const langMatch = /^([a-z]{2}-[A-Z]{2})-/i.exec(msVoice);
  const xmlLang = langMatch ? langMatch[1] : "en-US";
  const rate = rateOverride || EDGE_RATE_BY_LEVEL[level];
  const pitch = pitchOverride || "+0Hz";
  const ssml = `<speak version='1.0' xml:lang='${xmlLang}'><voice name='${msVoice}'><prosody rate='${rate}' pitch='${pitch}'>${escapeXml(text)}</prosody></voice></speak>`;

  const res = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: {
      "Ocp-Apim-Subscription-Key": apiKey,
      "Content-Type": "application/ssml+xml",
      "X-Microsoft-OutputFormat": "audio-24khz-48kbitrate-mono-mp3",
      "User-Agent": "ChunkMaster",
    },
    body: ssml,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Azure TTS HTTP ${res.status} (${msVoice}): ${errText}`);
  }
  return {
    audioBytes: Buffer.from(await res.arrayBuffer()),
    mimeType: "audio/mpeg",
  };
}

async function callGroqOrpheusTts(
  apiKey: string,
  voiceName: string,
  text: string
): Promise<{ audioBytes: Buffer; mimeType: string }> {
  const validGroqVoices = new Set(["troy", "austin", "daniel", "diana", "hannah", "autumn"]);
  const voice = validGroqVoices.has(voiceName.toLowerCase())
    ? voiceName.toLowerCase()
    : "troy";

  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const elapsed = Date.now() - lastGroqRequestAt;
    if (lastGroqRequestAt > 0 && elapsed < MIN_GROQ_INTERVAL_MS) {
      await delay(MIN_GROQ_INTERVAL_MS - elapsed);
    }
    lastGroqRequestAt = Date.now();

    const res = await fetch("https://api.groq.com/openai/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "canopylabs/orpheus-v1-english",
        input: text,
        voice,
        response_format: "wav",
      }),
    });

    if (res.ok) {
      return {
        audioBytes: Buffer.from(await res.arrayBuffer()),
        mimeType: "audio/wav",
      };
    }

    const errText = await res.text().catch(() => "");
    lastError = new Error(`Groq Orpheus HTTP ${res.status} (${voice}): ${errText}`);
    if (res.status === 429 && !/per day|TPD|RPD/i.test(errText) && attempt < 3) {
      const waitMs = Math.min(20_000, Math.max(8_000, attempt * 8_000));
      console.warn(`  ⏳ Groq 429 (${voice}), waiting ${Math.ceil(waitMs / 1000)}s...`);
      await delay(waitMs);
      continue;
    }
    break;
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export async function callDeepgramAuraTts(
  apiKey: string,
  voiceName: string,
  text: string
): Promise<{ audioBytes: Buffer; mimeType: string }> {
  const normalized = normalizeAuraVoice(voiceName);
  const model = `aura-2-${normalized}-en`;
  let lastError: unknown;

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const elapsed = Date.now() - lastAuraRequestAt;
    if (lastAuraRequestAt > 0 && elapsed < MIN_AURA_INTERVAL_MS) {
      await delay(MIN_AURA_INTERVAL_MS - elapsed);
    }
    lastAuraRequestAt = Date.now();

    try {
      const res = await fetch(
        `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(model)}&encoding=mp3`,
        {
          method: "POST",
          signal: AbortSignal.timeout(30_000),
          headers: {
            Authorization: `Token ${apiKey}`,
            "Content-Type": "application/json",
            Connection: "close",
          },
          body: JSON.stringify({ text }),
        }
      );

      if (res.ok) {
        return {
          audioBytes: Buffer.from(await res.arrayBuffer()),
          mimeType: "audio/mpeg",
        };
      }

      const errText = await res.text().catch(() => "");
      lastError = new Error(`Deepgram Aura-2 HTTP ${res.status} (${model}): ${errText}`);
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

async function callCloudflareAuraTts(
  accountId: string,
  apiToken: string,
  voiceName: string,
  text: string
): Promise<{ audioBytes: Buffer; mimeType: string }> {
  const speaker = normalizeAuraVoice(voiceName);
  const model = "@cf/deepgram/aura-2-en";
  let lastError: unknown;

  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const elapsed = Date.now() - lastAuraRequestAt;
    if (lastAuraRequestAt > 0 && elapsed < MIN_AURA_INTERVAL_MS) {
      await delay(MIN_AURA_INTERVAL_MS - elapsed);
    }
    lastAuraRequestAt = Date.now();

    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
        {
          method: "POST",
          signal: AbortSignal.timeout(30_000),
          headers: {
            Authorization: `Bearer ${apiToken}`,
            "Content-Type": "application/json",
            Connection: "close",
          },
          body: JSON.stringify({
            text,
            speaker,
            encoding: "mp3",
          }),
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
            throw new Error(`Cloudflare Aura-2 returned invalid JSON audio payload (${speaker})`);
          }
          return {
            audioBytes: Buffer.from(base64Audio, "base64"),
            mimeType: "audio/mpeg",
          };
        }
        return {
          audioBytes: Buffer.from(await res.arrayBuffer()),
          mimeType: "audio/mpeg",
        };
      }

      const errText = await res.text().catch(() => "");
      lastError = new Error(`Cloudflare Aura-2 HTTP ${res.status} (${speaker}): ${errText}`);
      if ((res.status === 429 || res.status >= 500) && attempt < 5) {
        await delay(1500 * attempt);
        continue;
      }
      break;
    } catch (err) {
      lastError = err;
      if (attempt < 5) {
        console.warn(
          `  ↻ Cloudflare transient error (${speaker}, attempt ${attempt}/5): ${err instanceof Error ? err.message : err}`
        );
        await delay(1500 * attempt);
        continue;
      }
      break;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function callGeminiInteractionTts(
  apiKey: string,
  voiceName: string,
  text: string,
  stylePrompt: string
): Promise<{ audioBytes: Buffer; mimeType: string; model: string }> {
  let lastError: unknown;

  for (const model of GEMINI_TTS_MODELS) {
    const maxAttempts = model === GEMINI_TTS_MODELS[0] ? 6 : 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const elapsed = Date.now() - lastTtsRequestAt;
      if (lastTtsRequestAt > 0 && elapsed < MIN_TTS_INTERVAL_MS) {
        await delay(MIN_TTS_INTERVAL_MS - elapsed);
      }

      try {
        lastTtsRequestAt = Date.now();
        const res = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/interactions",
          {
            method: "POST",
            headers: {
              "x-goog-api-key": apiKey,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model,
              input: [
                {
                  type: "user_input",
                  content: [
                    {
                      type: "text",
                      text,
                      annotations: [
                        {
                          type: "speech_metadata",
                          style: stylePrompt,
                        },
                      ],
                    },
                  ],
                },
              ],
              response_format: { type: "audio" },
              generation_config: {
                speech_config: [{ voice: voiceName }],
              },
            }),
          }
        );

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          const retryAfterHeader = res.headers.get("retry-after");
          const err = new Error(`HTTP ${res.status} (${model}): ${errText}`);
          lastError = err;

          if (res.status === 429 && isHardDailyQuotaError(errText)) {
            console.warn(`  ⚠ Daily quota limit hit on ${model}; trying next model or aborting.`);
            break;
          }

          if (res.status === 429 && attempt < maxAttempts) {
            const parsedMs = parseRetryAfterMs(errText, retryAfterHeader);
            const waitMs = Math.min(
              95_000,
              Math.max(15_000, (parsedMs ?? attempt * 15_000) + 2500)
            );
            console.warn(
              `  ⏳ HTTP 429 on ${model} (attempt ${attempt}/${maxAttempts}), waiting ${Math.ceil(waitMs / 1000)}s...`
            );
            await delay(waitMs);
            continue;
          }

          if (res.status >= 500 && attempt < maxAttempts) {
            await delay(attempt * 2000);
            continue;
          }

          if (res.status >= 400 && res.status < 500 && res.status !== 429) {
            break;
          }
          break;
        }

        const data = (await res.json()) as {
          steps?: Array<{
            type?: string;
            content?: Array<{
              type?: string;
              mime_type?: string;
              data?: string;
            }>;
          }>;
        };

        for (const step of data.steps ?? []) {
          if (step.type === "model_output") {
            for (const part of step.content ?? []) {
              if (part.type === "audio" && part.data) {
                return {
                  audioBytes: Buffer.from(part.data, "base64"),
                  mimeType: part.mime_type || "audio/wav",
                  model,
                };
              }
            }
          }
        }

        lastError = new Error(`No audio data returned by ${model}`);
        if (attempt < maxAttempts) {
          await delay(attempt * 1500);
        }
      } catch (err) {
        lastError = err;
        if (attempt < maxAttempts) {
          await delay(attempt * 1500);
        }
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("All Gemini TTS models failed");
}

function normalizeToStandardWav(
  ffmpegBin: string,
  audioBytes: Buffer,
  mimeType: string,
  destWavPath: string,
  applyLoudnorm = false
): void {
  const lowerMime = mimeType.toLowerCase();
  const isRawPcm =
    lowerMime.includes("pcm") ||
    lowerMime.includes("l16") ||
    audioBytes.subarray(0, 4).toString("ascii") !== "RIFF";

  const ext = lowerMime.includes("mp3") || lowerMime.includes("mpeg")
    ? "mp3"
    : lowerMime.includes("ogg")
      ? "ogg"
      : isRawPcm
        ? "pcm"
        : "wav";

  const tmpInputPath = `${destWavPath}.tmp.${ext}`;
  writeFileSync(tmpInputPath, audioBytes);

  try {
    const rateMatch = /rate=(\d+)/i.exec(mimeType);
    const inputRate = rateMatch ? rateMatch[1] : "24000";
    const filterArgs = applyLoudnorm ? ["-af", "loudnorm=I=-16:TP=-1.5:LRA=11"] : [];

    const args =
      ext === "pcm"
        ? [
            "-y",
            "-f",
            "s16le",
            "-ar",
            inputRate,
            "-ac",
            "1",
            "-i",
            tmpInputPath,
            ...filterArgs,
            "-ac",
            "1",
            "-ar",
            "24000",
            "-c:a",
            "pcm_s16le",
            destWavPath,
          ]
        : [
            "-y",
            "-i",
            tmpInputPath,
            ...filterArgs,
            "-ac",
            "1",
            "-ar",
            "24000",
            "-c:a",
            "pcm_s16le",
            destWavPath,
          ];

    execFileSync(ffmpegBin, args, { stdio: "pipe" });
    assertAudibleWav(destWavPath);
  } catch (err) {
    if (existsSync(destWavPath)) {
      unlinkSync(destWavPath);
    }
    throw err;
  } finally {
    if (existsSync(tmpInputPath)) {
      unlinkSync(tmpInputPath);
    }
  }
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

function assertAudibleWav(wavPath: string): void {
  const rms = computeWavRms(wavPath);
  if (rms < MIN_AUDIBLE_WAV_RMS) {
    throw new Error(
      `Silent audio output detected in ${basename(wavPath)} (RMS=${rms.toFixed(4)})`
    );
  }
}

function isAudibleWav(wavPath: string): boolean {
  try {
    assertAudibleWav(wavPath);
    return true;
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
  const durationSec = dataBytes / bytesPerSecond;

  return { sampleRate, channels, bitsPerSample, dataBytes, durationSec };
}

function ensureSilenceWav(ffmpegBin: string, cacheRoot: string): string {
  const silencePath = join(cacheRoot, "silence-350ms.wav");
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
        String(SILENCE_GAP_SEC),
        "-c:a",
        "pcm_s16le",
        silencePath,
      ],
      { stdio: "pipe" }
    );
  }
  return silencePath;
}

async function smokeTestVoices(
  apiKey: string,
  voices: Set<VoiceName>,
  cacheRoot: string,
  forceReverify: boolean
): Promise<Map<VoiceName, VoiceName>> {
  const voiceCachePath = join(cacheRoot, "_verified_voices.json");
  const voiceMap = new Map<VoiceName, VoiceName>();

  if (!forceReverify && existsSync(voiceCachePath)) {
    try {
      const cached = JSON.parse(readFileSync(voiceCachePath, "utf8")) as Record<string, VoiceName>;
      for (const [k, v] of Object.entries(cached)) {
        if (k && v) {
          voiceMap.set(k, v);
        }
      }
    } catch {
      // Ignore corrupt voice cache and re-verify
    }
  }

  const ordered: VoiceName[] = Array.from(voices);
  let testedAny = false;

  for (const voice of ordered) {
    if (voiceMap.has(voice)) {
      continue;
    }
    testedAny = true;
    try {
      await callGeminiInteractionTts(
        apiKey,
        voice,
        "Hello, welcome to ChunkMaster.",
        "clear, natural American English speaker"
      );
      voiceMap.set(voice, voice);
      console.log(`  ✓ Voice verified: ${voice}`);
    } catch (err) {
      const fallback: VoiceName =
        voice === "Puck" ? "Charon" : voice === "Aoede" ? "Kore" : voice;
      console.warn(
        `  ⚠ Voice "${voice}" smoke test failed (${err instanceof Error ? err.message : err}); mapping to "${fallback}"`
      );
      voiceMap.set(voice, fallback);
    }
  }

  if (testedAny || !existsSync(voiceCachePath)) {
    const serialized: Record<string, VoiceName> = {};
    for (const [k, v] of voiceMap.entries()) {
      serialized[k] = v;
    }
    writeFileSync(voiceCachePath, JSON.stringify(serialized, null, 2), "utf8");
  }

  return voiceMap;
}

function serializeTracksModule(tracks: unknown[]): string {
  const jsonPayload = JSON.stringify(tracks, null, 2);
  return `import type { CurriculumLevel } from "./curriculum-levels";

export type ListeningSpeakerId = "A" | "B" | "C" | "D";
export type ListeningTtsProvider =
  | "gemini"
  | "groq"
  | "edge"
  | "azure"
  | "deepgram"
  | "cloudflare";
export type ListeningSpeakerAgeGroup = "child" | "young" | "adult" | "senior";
export type ListeningSpeakerGender = "male" | "female" | "neutral";

export interface ListeningSpeaker {
  id: ListeningSpeakerId;
  name: string;
  roleEn: string;
  roleAr: string;
  voice: string;
  provider?: ListeningTtsProvider;
  ageGroup?: ListeningSpeakerAgeGroup;
  gender?: ListeningSpeakerGender;
  stylePrompt?: string;
}

export interface ListeningSegment {
  id: string;
  speaker: ListeningSpeakerId;
  text: string;
  translationAr: string;
  startSec: number;
  endSec: number;
}

export interface ListeningGrammarFocus {
  roleEn: string;
  roleAr: string;
  topicEn: string;
  topicAr: string;
  patternFormula: string;
  explanationAr: string;
  explanationEn?: string;
  examplesFromDialogue: Array<{
    segmentIndex: number;
    highlight: string;
    noteAr: string;
    noteEn?: string;
  }>;
}

export interface ListeningKeyChunk {
  chunk: string;
  ipa: string;
  meaningEn: string;
  meaningAr: string;
  wordType: string;
  example: string;
}

export interface ListeningQuizQuestion {
  id: string;
  questionEn: string;
  questionAr: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanationAr: string;
  explanationEn?: string;
  testsGrammar?: boolean;
}

export interface ListeningTrack {
  id: string;
  level: CurriculumLevel;
  orderInLevel: number;
  titleAr: string;
  titleEn: string;
  scenarioAr: string;
  scenarioEn: string;
  topicAr: string;
  shortTopicEn: string;
  shortTopicAr: string;
  shortScenarioEn: string;
  shortScenarioAr: string;
  durationSec: number;
  audioUrl: string;
  attribution?: string;
  speakers: ListeningSpeaker[];
  segments: ListeningSegment[];
  grammarFocus: ListeningGrammarFocus;
  keyChunks: ListeningKeyChunk[];
  comprehensionQuestions: ListeningQuizQuestion[];
}

export const LISTENING_TRACKS: ListeningTrack[] = ${jsonPayload};

export function findListeningTrack(id: string): ListeningTrack | undefined {
  return LISTENING_TRACKS.find((track) => track.id === id);
}
`;
}

function validateHybridProviderPolicy(spec: ListeningSourceSpec): string[] {
  const warnings: string[] = [];
  const providerOf = (spk: SourceSpeaker): string => spk.provider ?? "edge";
  const seenVoices = new Set<string>();

  for (const spk of spec.speakers) {
    const p = providerOf(spk);
    const voiceKey = `${p}:${normalizeAuraVoice(spk.voice)}`;
    if (seenVoices.has(voiceKey)) {
      warnings.push(
        `duplicate voice assignment "${spk.voice}" (${p}) on ${spk.id} (${spk.name}).`
      );
    }
    seenVoices.add(voiceKey);

    if (spk.ageGroup === "child") {
      if (p !== "edge" && p !== "azure") {
        warnings.push(
          `child ${spk.id} (${spk.name}) must use "edge" Microsoft child voice (en-US-AnaNeural / en-GB-MaisieNeural), got "${p}".`
        );
      }
      continue;
    }

    if (p !== "deepgram" && p !== "cloudflare") {
      warnings.push(
        `adult speaker ${spk.id} (${spk.name}) uses "${p}"; preferred Listening Studio policy is "deepgram" or "cloudflare" Aura-2 (Gemini/Groq are reserved for /api/tts; Edge is child-only + emergency fallback).`
      );
    }
  }

  return warnings;
}

async function main() {
  loadDotEnv();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const azureKey = process.env.AZURE_SPEECH_KEY?.trim();
  const azureRegion = process.env.AZURE_SPEECH_REGION?.trim();
  const deepgramKey = process.env.DEEPGRAM_API_KEY?.trim();
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const cfApiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  const onlyArg = process.argv.find((arg) => arg.startsWith("--only="));
  const onlyTrackIds = onlyArg
    ? new Set(
        onlyArg
          .slice("--only=".length)
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      )
    : null;
  const levelArg = process.argv.find((arg) => arg.startsWith("--level="));
  const onlyLevel = levelArg
    ? (levelArg.slice("--level=".length).trim().toUpperCase() as ListeningSourceSpec["level"])
    : null;
  const forceReverifyVoices = process.argv.includes("--reverify-voices");
  const forceLoudnorm = process.argv.includes("--loudnorm");
  const providerArg = process.argv.find((arg) => arg.startsWith("--provider="));
  const rawProvider = providerArg
    ? providerArg.slice("--provider=".length).trim().toLowerCase()
    : "";

  const sourcesDir = join(process.cwd(), "scripts", "listening-sources");
  const audioOutDir = join(process.cwd(), "public", "audio", "listening");
  const cacheRoot = join(process.cwd(), ".cache", "listening-tts");
  mkdirSync(audioOutDir, { recursive: true });
  mkdirSync(cacheRoot, { recursive: true });

  const ffmpegBin = resolveFfmpegPath();
  const silenceWav = ensureSilenceWav(ffmpegBin, cacheRoot);

  const specFiles = readdirSync(sourcesDir)
    .filter((file) => file.endsWith(".json"))
    .sort();

  const specs: ListeningSourceSpec[] = specFiles.map((file) =>
    JSON.parse(readFileSync(join(sourcesDir, file), "utf8"))
  );

  specs.sort((a, b) => {
    const rankDiff = CEFR_RANK[a.level] - CEFR_RANK[b.level];
    return rankDiff !== 0 ? rankDiff : a.orderInLevel - b.orderInLevel;
  });

  const targetSpecs = specs.filter((spec) => {
    if (onlyTrackIds && !onlyTrackIds.has(spec.id)) return false;
    if (onlyLevel && spec.level !== onlyLevel) return false;
    return true;
  });

  if (targetSpecs.length === 0) {
    throw new Error("No listening source specs matched.");
  }

  const hasPerSpeakerProviders = targetSpecs.some((spec) =>
    spec.speakers.some((spk) => Boolean(spk.provider))
  );
  const providerMode: CliProviderMode =
    rawProvider === "hybrid" ||
    rawProvider === "gemini" ||
    rawProvider === "groq" ||
    rawProvider === "azure" ||
    rawProvider === "deepgram" ||
    rawProvider === "cloudflare" ||
    rawProvider === "edge"
      ? (rawProvider as CliProviderMode)
      : hasPerSpeakerProviders
        ? "hybrid"
        : "edge";
  let geminiDailyExhausted = false;

  if (providerMode === "hybrid") {
    for (const spec of targetSpecs) {
      for (const warning of validateHybridProviderPolicy(spec)) {
        console.warn(`  ⚠ Provider policy [${spec.id}]: ${warning}`);
      }
    }
  }

  const isSelectedSpec = (spec: ListeningSourceSpec): boolean => {
    if (onlyTrackIds && !onlyTrackIds.has(spec.id)) return false;
    if (onlyLevel && spec.level !== onlyLevel) return false;
    return true;
  };

  const existingTracksById = new Map<string, Record<string, unknown>>();
  try {
    const existingMod = (await import("../src/data/listening-tracks")) as {
      LISTENING_TRACKS?: Array<{ id?: string }>;
    };
    for (const item of existingMod.LISTENING_TRACKS ?? []) {
      if (item && typeof item.id === "string") {
        existingTracksById.set(item.id, item as unknown as Record<string, unknown>);
      }
    }
  } catch {
    // No existing generated registry yet
  }

  // Only smoke-test Gemini voices if any requested turn needs uncached Gemini synthesis
  const neededGeminiVoices = new Set<VoiceName>();
  for (const spec of targetSpecs) {
    const defaultStylePrompt = getStylePromptForLevel(spec.level);
    const trackCacheDir = join(cacheRoot, spec.id);
    spec.turns.forEach((turn, idx) => {
      const spk = spec.speakers.find((s) => s.id === turn.speaker)!;
      const effectiveProvider: TtsProvider =
        providerMode === "hybrid" ? (spk.provider ?? "edge") : providerMode;
      if (effectiveProvider !== "gemini") return;
      const spkStyle = spk.stylePrompt || defaultStylePrompt;
      const cacheTag = `gemini::${spkStyle}`;
      const hash = createHash("sha256")
        .update(`${cacheTag}::${spk.voice}::${turn.text}`)
        .digest("hex")
        .slice(0, 12);
      const wavPath = join(
        trackCacheDir,
        `turn-${String(idx).padStart(2, "0")}-${hash}.wav`
      );
      if (!existsSync(wavPath)) {
        neededGeminiVoices.add(spk.voice);
      }
    });
  }

  let verifiedVoices = new Map<VoiceName, VoiceName>([
    ["Charon", "Charon"],
    ["Kore", "Kore"],
    ["Puck", "Puck"],
    ["Aoede", "Aoede"],
    ["Leda", "Leda"],
    ["Orus", "Orus"],
    ["Fenrir", "Fenrir"],
    ["Zephyr", "Zephyr"],
  ]);

  if (neededGeminiVoices.size > 0 && apiKey) {
    verifiedVoices = await smokeTestVoices(
      apiKey,
      neededGeminiVoices,
      cacheRoot,
      forceReverifyVoices
    );
  }

  const generatedTracks: Array<Record<string, unknown>> = [];

  for (const spec of specs) {
    const selected = isSelectedSpec(spec);
    const mp3OutPath = join(audioOutDir, `${spec.id}.mp3`);
    if (!selected && existingTracksById.has(spec.id) && existsSync(mp3OutPath)) {
      generatedTracks.push(existingTracksById.get(spec.id)!);
      continue;
    }

    const defaultStylePrompt = getStylePromptForLevel(spec.level);
    const trackCacheDir = join(cacheRoot, spec.id);
    mkdirSync(trackCacheDir, { recursive: true });

    const speakerLookup = new Map(spec.speakers.map((s) => [s.id, s]));
    const distinctProvidersInTrack = new Set(
      spec.speakers.map((s) => (providerMode === "hybrid" ? (s.provider ?? "edge") : providerMode))
    );
    const applyLoudnorm = forceLoudnorm || providerMode === "hybrid" || distinctProvidersInTrack.size > 1;
    const rawTurns: Array<{
      id: string;
      speaker: SpeakerId;
      text: string;
      translationAr: string;
      resolvedWavPath: string;
      durationSec: number;
    }> = [];
    let missingNonSelectedCache = false;

    for (let idx = 0; idx < spec.turns.length; idx += 1) {
      const turn = spec.turns[idx];
      const speaker = speakerLookup.get(turn.speaker);
      if (!speaker) {
        throw new Error(`Missing speaker ${turn.speaker} in ${spec.id}`);
      }

      let turnProvider: TtsProvider =
        providerMode === "hybrid" ? (speaker.provider ?? "edge") : providerMode;
      if (turnProvider === "groq" && turn.text.length > GROQ_SAFE_MAX_CHARS) {
        console.warn(
          `  ⚠ ${spec.id} turn ${idx + 1} (${turn.text.length} chars) exceeds Groq ${GROQ_SAFE_MAX_CHARS}-char guard; routing to Gemini/Edge.`
        );
        turnProvider = apiKey && !geminiDailyExhausted ? "gemini" : "edge";
      }
      if (turnProvider === "gemini" && geminiDailyExhausted) {
        turnProvider = "edge";
      }

      const activeVoice =
        turnProvider === "gemini"
          ? (verifiedVoices.get(speaker.voice) ?? speaker.voice)
          : speaker.voice;
      const spkStyle = speaker.stylePrompt || defaultStylePrompt;
      const activeProviderTag =
        turnProvider === "edge" || turnProvider === "azure"
          ? `${turnProvider}::${speaker.rate || EDGE_RATE_BY_LEVEL[spec.level]}::${speaker.pitch || "+0Hz"}::${applyLoudnorm ? "ln" : "raw"}`
          : turnProvider === "groq" ||
              turnProvider === "deepgram" ||
              turnProvider === "cloudflare"
            ? `${turnProvider}::${applyLoudnorm ? "ln" : "raw"}`
            : `gemini::${spkStyle}::${applyLoudnorm ? "ln" : "raw"}`;
      const hash = createHash("sha256")
        .update(`${activeProviderTag}::${activeVoice}::${turn.text}`)
        .digest("hex")
        .slice(0, 12);
      const legacyGeminiHash = createHash("sha256")
        .update(`${activeVoice}::${defaultStylePrompt}::${turn.text}`)
        .digest("hex")
        .slice(0, 12);
      const wavPath = join(
        trackCacheDir,
        `turn-${String(idx).padStart(2, "0")}-${hash}.wav`
      );
      const legacyGeminiWavPath = join(
        trackCacheDir,
        `turn-${String(idx).padStart(2, "0")}-${legacyGeminiHash}.wav`
      );
      let resolvedWavPath = wavPath;

      if (existsSync(wavPath) && !isAudibleWav(wavPath)) {
        if (!selected) {
          missingNonSelectedCache = true;
          break;
        }
        console.warn(
          `  ⚠ Cached silent WAV detected for ${spec.id} turn ${idx + 1}; regenerating.`
        );
        unlinkSync(wavPath);
      }

      if (!existsSync(wavPath)) {
        if (
          turnProvider === "gemini" &&
          !applyLoudnorm &&
          existsSync(legacyGeminiWavPath) &&
          isAudibleWav(legacyGeminiWavPath)
        ) {
          resolvedWavPath = legacyGeminiWavPath;
        } else if (!selected) {
          missingNonSelectedCache = true;
          break;
        } else {
          if (turnProvider === "gemini") {
            if (!apiKey) {
              throw new Error(`Missing cached WAV ${wavPath} and GEMINI_API_KEY`);
            }
            console.log(
              `  Synthesizing ${spec.id} turn ${idx + 1}/${spec.turns.length} (${activeVoice}, gemini)...`
            );
            try {
              const ttsRes = await callGeminiInteractionTts(
                apiKey,
                activeVoice,
                turn.text,
                spkStyle
              );
              normalizeToStandardWav(ffmpegBin, ttsRes.audioBytes, ttsRes.mimeType, wavPath, applyLoudnorm);
            } catch (err) {
              const msg = err instanceof Error ? err.message : String(err);
              if (!isHardDailyQuotaError(msg)) {
                throw err;
              }
              console.warn(
                `  ⚠ Gemini daily TTS quota hit; falling back to Edge Neural TTS for remaining turns.`
              );
              geminiDailyExhausted = true;
            }
          } else if (turnProvider === "groq") {
            if (!groqKey) {
              console.warn(`  ⚠ Missing GROQ_API_KEY for ${spec.id} turn ${idx + 1}; falling back to Edge.`);
            } else {
              console.log(
                `  Synthesizing ${spec.id} turn ${idx + 1}/${spec.turns.length} (${activeVoice}, groq)...`
              );
              const maxGroqAttempts = 3;
              let groqSucceeded = false;
              for (let attempt = 1; attempt <= maxGroqAttempts && !groqSucceeded; attempt += 1) {
                try {
                  const groqRes = await callGroqOrpheusTts(groqKey, activeVoice, turn.text);
                  normalizeToStandardWav(ffmpegBin, groqRes.audioBytes, groqRes.mimeType, wavPath, applyLoudnorm);
                  groqSucceeded = true;
                } catch (err) {
                  const msg = err instanceof Error ? err.message : String(err);
                  if (existsSync(wavPath)) {
                    unlinkSync(wavPath);
                  }
                  if (/silent audio/i.test(msg) && attempt < maxGroqAttempts) {
                    console.warn(
                      `  ⚠ Groq Orpheus returned silent audio on ${spec.id} turn ${idx + 1} (attempt ${attempt}/${maxGroqAttempts}); retrying...`
                    );
                    await delay(2000 * attempt);
                    continue;
                  }
                  console.warn(
                    `  ⚠ Groq Orpheus failed on ${spec.id} turn ${idx + 1} (${msg}); falling back to Edge.`
                  );
                }
              }
            }
          } else if (turnProvider === "deepgram") {
            if (!deepgramKey) {
              console.warn(`  ⚠ Missing DEEPGRAM_API_KEY for ${spec.id} turn ${idx + 1}; falling back to Edge.`);
            } else {
              console.log(
                `  Synthesizing ${spec.id} turn ${idx + 1}/${spec.turns.length} (${normalizeAuraVoice(activeVoice)}, deepgram)...`
              );
              try {
                const dgRes = await callDeepgramAuraTts(deepgramKey, activeVoice, turn.text);
                normalizeToStandardWav(ffmpegBin, dgRes.audioBytes, dgRes.mimeType, wavPath, applyLoudnorm);
              } catch (err) {
                console.warn(
                  `  ⚠ Deepgram Aura-2 failed on ${spec.id} turn ${idx + 1} (${err instanceof Error ? err.message : err}); falling back to Edge.`
                );
              }
            }
          } else if (turnProvider === "cloudflare") {
            if (!cfAccountId || !cfApiToken) {
              console.warn(`  ⚠ Missing CLOUDFLARE_ACCOUNT_ID/CLOUDFLARE_API_TOKEN for ${spec.id} turn ${idx + 1}; falling back to Edge.`);
            } else {
              console.log(
                `  Synthesizing ${spec.id} turn ${idx + 1}/${spec.turns.length} (${normalizeAuraVoice(activeVoice)}, cloudflare)...`
              );
              try {
                const cfRes = await callCloudflareAuraTts(cfAccountId, cfApiToken, activeVoice, turn.text);
                normalizeToStandardWav(ffmpegBin, cfRes.audioBytes, cfRes.mimeType, wavPath, applyLoudnorm);
              } catch (err) {
                console.warn(
                  `  ⚠ Cloudflare Aura-2 failed on ${spec.id} turn ${idx + 1} (${err instanceof Error ? err.message : err}); falling back to Edge.`
                );
              }
            }
          } else if (turnProvider === "azure" && azureKey && azureRegion) {
            console.log(
              `  Synthesizing ${spec.id} turn ${idx + 1}/${spec.turns.length} (${resolveEdgeVoice(activeVoice)}, azure)...`
            );
            try {
              const azRes = await callAzureSpeechTts(
                azureKey,
                azureRegion,
                turn.text,
                activeVoice,
                spec.level,
                speaker.rate,
                speaker.pitch
              );
              normalizeToStandardWav(ffmpegBin, azRes.audioBytes, azRes.mimeType, wavPath, applyLoudnorm);
            } catch (err) {
              console.warn(
                `  ⚠ Azure Speech failed on ${spec.id} turn ${idx + 1} (${err instanceof Error ? err.message : err}); falling back to Edge.`
              );
            }
          }

          if (!existsSync(wavPath)) {
            const edgeVoice = resolveEdgeVoice(activeVoice);
            console.log(
              `  Synthesizing ${spec.id} turn ${idx + 1}/${spec.turns.length} (${edgeVoice}, edge)...`
            );
            const tmpMp3Path = join(
              trackCacheDir,
              `turn-${String(idx).padStart(2, "0")}-${hash}.edge.mp3`
            );
            const edgeRes = synthesizeWithEdgeTts(
              turn.text,
              activeVoice,
              spec.level,
              tmpMp3Path,
              speaker.rate,
              speaker.pitch
            );
            normalizeToStandardWav(
              ffmpegBin,
              edgeRes.audioBytes,
              edgeRes.mimeType,
              wavPath,
              applyLoudnorm
            );
          }
        }
      }

      assertAudibleWav(resolvedWavPath);
      const metrics = inspectWavMetrics(resolvedWavPath);
      rawTurns.push({
        id: turn.id,
        speaker: turn.speaker,
        text: turn.text,
        translationAr: turn.translationAr,
        resolvedWavPath,
        durationSec: metrics.durationSec,
      });
    }

    if (missingNonSelectedCache) {
      const preserved = existingTracksById.get(spec.id);
      if (preserved) {
        generatedTracks.push(preserved);
      }
      continue;
    }

    // Post-generation pace calibration: scale each speaker's cached WAV copies
    // with FFmpeg atempo to hit the level target WPM (zero TTS quota spent).
    const speakerWords = new Map<SpeakerId, number>();
    const speakerRawDuration = new Map<SpeakerId, number>();
    for (const item of rawTurns) {
      speakerWords.set(
        item.speaker,
        (speakerWords.get(item.speaker) ?? 0) + countSpokenWords(item.text)
      );
      speakerRawDuration.set(
        item.speaker,
        (speakerRawDuration.get(item.speaker) ?? 0) + item.durationSec
      );
    }
    const speakerTempo = new Map<SpeakerId, number>();
    for (const spk of spec.speakers) {
      const words = speakerWords.get(spk.id) ?? 0;
      const dur = speakerRawDuration.get(spk.id) ?? 0;
      if (words <= 0 || dur <= 0) {
        speakerTempo.set(spk.id, 1);
        continue;
      }
      const currentWpm = words / (dur / 60);
      const tempo = computePostTempo(currentWpm, spec.level);
      speakerTempo.set(spk.id, tempo);
      if (tempo !== 1) {
        console.log(
          `  ⏱ Pace calibration ${spec.id} speaker ${spk.id} (${spk.name}): ${currentWpm.toFixed(0)} → ~${TARGET_WPM_BY_LEVEL[spec.level]} WPM (atempo ${tempo}x, cache-only)`
        );
      }
    }

    const turnWavPaths: string[] = [];
    const segments: Array<{
      id: string;
      speaker: SpeakerId;
      text: string;
      translationAr: string;
      startSec: number;
      endSec: number;
    }> = [];
    let cursorSec = 0;

    for (const item of rawTurns) {
      const tempo = speakerTempo.get(item.speaker) ?? 1;
      let finalWavPath = item.resolvedWavPath;
      let finalDurationSec = item.durationSec;
      if (tempo !== 1) {
        const scaledPath = join(
          trackCacheDir,
          `scaled-${tempo.toFixed(3)}-${basename(item.resolvedWavPath)}`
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
              item.resolvedWavPath,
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
          if (!isAudibleWav(scaledPath)) {
            unlinkSync(scaledPath);
            throw new Error(`Silent scaled WAV produced for ${item.id}`);
          }
        }
        finalWavPath = scaledPath;
        finalDurationSec = inspectWavMetrics(scaledPath).durationSec;
      }

      const startSec = Number(cursorSec.toFixed(2));
      let endSec = Number((cursorSec + finalDurationSec).toFixed(2));
      if (endSec <= startSec) {
        endSec = Number((startSec + 0.1).toFixed(2));
      }

      segments.push({
        id: item.id,
        speaker: item.speaker,
        text: item.text,
        translationAr: item.translationAr,
        startSec,
        endSec,
      });

      turnWavPaths.push(finalWavPath);
      cursorSec = Math.max(endSec, cursorSec + finalDurationSec) + SILENCE_GAP_SEC;
    }

    const totalDurationSec = Math.max(1, Math.round(segments[segments.length - 1].endSec));

    if (selected || !existsSync(mp3OutPath)) {
      const concatListPath = join(trackCacheDir, "concat.txt");
      const concatLines: string[] = [];
      turnWavPaths.forEach((wavPath, i) => {
        const escapedWav = wavPath.replace(/\\/g, "/").replace(/'/g, "'\\''");
        concatLines.push(`file '${escapedWav}'`);
        if (i < turnWavPaths.length - 1) {
          const escapedSil = silenceWav.replace(/\\/g, "/").replace(/'/g, "'\\''");
          concatLines.push(`file '${escapedSil}'`);
        }
      });
      writeFileSync(concatListPath, concatLines.join("\n"), "utf8");

      execFileSync(
        ffmpegBin,
        [
          "-y",
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          concatListPath,
          "-ac",
          "1",
          "-ar",
          "24000",
          "-b:a",
          "48k",
          mp3OutPath,
        ],
        { stdio: "pipe" }
      );
      console.log(`  ✓ Encoded ${spec.id}.mp3 (${totalDurationSec}s, ${segments.length} turns)`);
    }

    const existingTrack = existingTracksById.get(spec.id) as
      | {
          grammarFocus?: {
            roleEn?: string;
            roleAr?: string;
            explanationEn?: string;
            examplesFromDialogue?: Array<{ noteEn?: string }>;
          };
          comprehensionQuestions?: Array<{ id?: string; explanationEn?: string }>;
        }
      | undefined;

    const mergedGrammarFocus = {
      ...spec.grammarFocus,
      ...(spec.grammarFocus.roleEn
        ? {}
        : existingTrack?.grammarFocus?.roleEn
          ? { roleEn: existingTrack.grammarFocus.roleEn }
          : {}),
      ...(spec.grammarFocus.roleAr
        ? {}
        : existingTrack?.grammarFocus?.roleAr
          ? { roleAr: existingTrack.grammarFocus.roleAr }
          : {}),
      ...(spec.grammarFocus.explanationEn
        ? {}
        : existingTrack?.grammarFocus?.explanationEn
          ? { explanationEn: existingTrack.grammarFocus.explanationEn }
          : {}),
      examplesFromDialogue: spec.grammarFocus.examplesFromDialogue.map((ex, exIdx) => {
        const prevNoteEn = existingTrack?.grammarFocus?.examplesFromDialogue?.[exIdx]?.noteEn;
        return ex.noteEn || !prevNoteEn ? ex : { ...ex, noteEn: prevNoteEn };
      }),
    };

    const mergedQuestions = spec.comprehensionQuestions.map((q, qIdx) => {
      const prevById = existingTrack?.comprehensionQuestions?.find((pq) => pq.id === q.id);
      const prevExplanationEn =
        prevById?.explanationEn ??
        existingTrack?.comprehensionQuestions?.[qIdx]?.explanationEn;
      return q.explanationEn || !prevExplanationEn
        ? q
        : { ...q, explanationEn: prevExplanationEn };
    });

    generatedTracks.push({
      id: spec.id,
      level: spec.level,
      orderInLevel: spec.orderInLevel,
      titleAr: spec.titleAr,
      titleEn: spec.titleEn,
      scenarioAr: spec.scenarioAr,
      scenarioEn: spec.scenarioEn,
      topicAr: spec.topicAr,
      shortTopicEn: spec.shortTopicEn,
      shortTopicAr: spec.shortTopicAr,
      shortScenarioEn: spec.shortScenarioEn,
      shortScenarioAr: spec.shortScenarioAr,
      durationSec: totalDurationSec,
      audioUrl: `/audio/listening/${spec.id}.mp3`,
      ...(spec.attribution ? { attribution: spec.attribution } : {}),
      speakers: spec.speakers.map((s) => ({
        id: s.id,
        name: s.name,
        roleEn: s.roleEn,
        roleAr: s.roleAr,
        voice: (s.provider ?? providerMode) === "gemini" ? (verifiedVoices.get(s.voice) ?? s.voice) : s.voice,
        ...(s.provider ? { provider: s.provider } : {}),
        ...(s.ageGroup ? { ageGroup: s.ageGroup } : {}),
        ...(s.gender ? { gender: s.gender } : {}),
      })),
      segments,
      grammarFocus: mergedGrammarFocus,
      keyChunks: spec.keyChunks,
      comprehensionQuestions: mergedQuestions,
    });
  }

  const outTsPath = join(process.cwd(), "src", "data", "listening-tracks.ts");
  writeFileSync(outTsPath, serializeTracksModule(generatedTracks), "utf8");
  console.log(`Updated src/data/listening-tracks.ts with ${generatedTracks.length} track(s).`);
}

if (require.main === module) main().catch((err) => {
  console.error("Failed to generate listening audio:", err);
  process.exit(1);
});
