import {
  classifyProviderCooldownMs,
  createAttemptSignal,
  isCooledDown,
  isParentAbortError,
  markCooldown,
} from "./ai-circuit-breaker";
import { getGeminiTtsModels } from "./ai-models";
import { normalizeTtsAccent, type TtsAccent } from "./tts-accent";

export const GROQ_ORPHEUS_MAX_CHARS = 200;
export const TTS_ATTEMPT_TIMEOUT_MS = 10_000;

export interface TtsSynthesisInput {
  text: string;
  voiceGender: "male" | "female";
  lang?: string;
  abortSignal?: AbortSignal;
}

export interface TtsSynthesisResult {
  audioDataUrl: string;
  provider: string;
  model: string;
  voice: string;
  accent: TtsAccent;
}

interface GeminiInteractionStep {
  type?: string;
  content?: Array<{
    type?: string;
    mime_type?: string;
    data?: string;
  }>;
}

interface GeminiInteractionResponse {
  steps?: GeminiInteractionStep[];
}

interface CloudflareJsonAudioResponse {
  success?: boolean;
  result?: {
    audio?: string;
  };
}

export function isArabicTtsRequest(text: string, lang?: string): boolean {
  return /[\u0600-\u06FF]/.test(text) || Boolean(lang?.toLowerCase().startsWith("ar"));
}

async function throwHttpError(providerLabel: string, res: Response): Promise<never> {
  const errText = await res.text().catch(() => "");
  const err = new Error(`${providerLabel} HTTP ${res.status}: ${errText}`);
  (err as Error & { status?: number }).status = res.status;
  throw err;
}

function bufferToDataUrl(buffer: ArrayBuffer, mimeType: string, label: string): string {
  if (!buffer || buffer.byteLength === 0) {
    throw new Error(`${label} returned empty audio buffer`);
  }
  const base64 = Buffer.from(buffer).toString("base64");
  return `data:${mimeType};base64,${base64}`;
}

function handleTtsProviderFailure(
  providerId: string,
  modelKey: string,
  err: unknown,
  parentSignal?: AbortSignal
): "break_provider" | "continue_model" {
  if (isParentAbortError(err, parentSignal)) {
    throw err;
  }
  console.warn(
    `[TTS Orchestrator] ${providerId}/${modelKey} failed:`,
    "provider error"
  );
  const { ttlMs, scope } = classifyProviderCooldownMs(err);
  if (scope === "provider") {
    markCooldown(`tts:${providerId}:*`, ttlMs);
    return "break_provider";
  }
  markCooldown(`tts:${providerId}:${modelKey}`, ttlMs);
  return "continue_model";
}

function getGeminiStylePrompt(accent: TtsAccent): string {
  if (accent === "en-GB") {
    return "clear, natural British English (Received Pronunciation) speaker from London with an authentic UK accent, non-rhotic pronunciation, and natural cadence";
  }
  return "clear, natural American English speaker with warm, human-like articulation and natural cadence";
}

async function callGeminiTtsModel(
  apiKey: string,
  model: string,
  text: string,
  voiceName: string,
  accent: TtsAccent,
  abortSignal?: AbortSignal
): Promise<TtsSynthesisResult> {
  const stylePrompt = getGeminiStylePrompt(accent);
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/interactions",
    {
      method: "POST",
      signal: createAttemptSignal(abortSignal, TTS_ATTEMPT_TIMEOUT_MS),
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

  if (!response.ok) {
    await throwHttpError(`Gemini TTS (${model})`, response);
  }

  const data = (await response.json()) as GeminiInteractionResponse;
  for (const step of data.steps ?? []) {
    if (step.type === "model_output") {
      for (const part of step.content ?? []) {
        if (part.type === "audio" && part.data) {
          const mime = part.mime_type || "audio/wav";
          return {
            audioDataUrl: `data:${mime};base64,${part.data}`,
            provider: "google",
            model,
            voice: voiceName,
            accent,
          };
        }
      }
    }
  }

  throw new Error(`No audio data returned from ${model}`);
}

async function callCloudflareAuraTts(
  accountId: string,
  apiToken: string,
  text: string,
  voiceGender: "male" | "female",
  accent: TtsAccent,
  abortSignal?: AbortSignal
): Promise<TtsSynthesisResult> {
  const model = "@cf/deepgram/aura-2-en";
  const speaker =
    accent === "en-GB"
      ? voiceGender === "female"
        ? "pandora"
        : "draco"
      : voiceGender === "female"
        ? "thalia"
        : "atlas";
  const response = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
    {
      method: "POST",
      signal: createAttemptSignal(abortSignal, TTS_ATTEMPT_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text,
        speaker,
        encoding: "mp3",
      }),
    }
  );

  if (!response.ok) {
    await throwHttpError("Cloudflare Aura-2 TTS", response);
  }

  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("application/json")) {
    const json = (await response.json()) as CloudflareJsonAudioResponse;
    const base64Audio = json?.result?.audio;
    if (json?.success === false || typeof base64Audio !== "string" || !base64Audio) {
      throw new Error("Cloudflare Aura-2 TTS returned invalid JSON audio payload");
    }
    return {
      audioDataUrl: `data:audio/mpeg;base64,${base64Audio}`,
      provider: "cloudflare",
      model,
      voice: speaker,
      accent,
    };
  }

  const buffer = await response.arrayBuffer();
  return {
    audioDataUrl: bufferToDataUrl(buffer, "audio/mpeg", "Cloudflare Aura-2 TTS"),
    provider: "cloudflare",
    model,
    voice: speaker,
    accent,
  };
}

async function callDeepgramAuraTts(
  apiKey: string,
  text: string,
  voiceGender: "male" | "female",
  accent: TtsAccent,
  abortSignal?: AbortSignal
): Promise<TtsSynthesisResult> {
  const voice =
    accent === "en-GB"
      ? voiceGender === "female"
        ? "aura-2-pandora-en"
        : "aura-2-draco-en"
      : voiceGender === "female"
        ? "aura-2-thalia-en"
        : "aura-2-apollo-en";
  const response = await fetch(
    `https://api.deepgram.com/v1/speak?model=${encodeURIComponent(voice)}&encoding=mp3`,
    {
      method: "POST",
      signal: createAttemptSignal(abortSignal, TTS_ATTEMPT_TIMEOUT_MS),
      headers: {
        Authorization: `Token ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
    }
  );

  if (!response.ok) {
    await throwHttpError("Deepgram Aura-2 TTS", response);
  }

  const buffer = await response.arrayBuffer();
  return {
    audioDataUrl: bufferToDataUrl(buffer, "audio/mpeg", "Deepgram Aura-2 TTS"),
    provider: "deepgram",
    model: "aura-2",
    voice,
    accent,
  };
}

async function callGroqOrpheusTts(
  apiKey: string,
  text: string,
  voiceGender: "male" | "female",
  abortSignal?: AbortSignal
): Promise<TtsSynthesisResult> {
  const model = "canopylabs/orpheus-v1-english";
  const voice = voiceGender === "female" ? "diana" : "troy";

  const response = await fetch("https://api.groq.com/openai/v1/audio/speech", {
    method: "POST",
    signal: createAttemptSignal(abortSignal, TTS_ATTEMPT_TIMEOUT_MS),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      input: text,
      voice,
      response_format: "wav",
    }),
  });

  if (!response.ok) {
    await throwHttpError("Groq Orpheus TTS", response);
  }

  const buffer = await response.arrayBuffer();
  return {
    audioDataUrl: bufferToDataUrl(buffer, "audio/wav", "Groq Orpheus TTS"),
    provider: "groq",
    model,
    voice,
    accent: "en-US",
  };
}

interface TtsProviderKeys {
  geminiKey: string;
  groqKey: string;
  cfAccountId: string;
  cfApiToken: string;
  deepgramKey: string;
}

async function tryGeminiTts(
  keys: TtsProviderKeys,
  cleanText: string,
  voiceGender: "male" | "female",
  accent: TtsAccent,
  abortSignal?: AbortSignal,
  onError?: (err: unknown) => void
): Promise<TtsSynthesisResult | null> {
  if (!keys.geminiKey || isCooledDown("tts:google:*")) return null;
  const voiceName = voiceGender === "female" ? "Kore" : "Charon";

  for (const model of getGeminiTtsModels()) {
    if (isCooledDown(`tts:google:${model}`)) {
      continue;
    }
    try {
      return await callGeminiTtsModel(
        keys.geminiKey,
        model,
        cleanText,
        voiceName,
        accent,
        abortSignal
      );
    } catch (err) {
      onError?.(err);
      const action = handleTtsProviderFailure("google", model, err, abortSignal);
      if (action === "break_provider") break;
    }
  }
  return null;
}

async function tryGroqTts(
  keys: TtsProviderKeys,
  cleanText: string,
  voiceGender: "male" | "female",
  abortSignal?: AbortSignal,
  onError?: (err: unknown) => void
): Promise<TtsSynthesisResult | null> {
  if (
    cleanText.length > GROQ_ORPHEUS_MAX_CHARS ||
    !keys.groqKey ||
    isCooledDown("tts:groq:*") ||
    isCooledDown("tts:groq:orpheus")
  ) {
    return null;
  }
  try {
    return await callGroqOrpheusTts(
      keys.groqKey,
      cleanText,
      voiceGender,
      abortSignal
    );
  } catch (err) {
    onError?.(err);
    handleTtsProviderFailure("groq", "orpheus", err, abortSignal);
    return null;
  }
}

async function tryCloudflareTts(
  keys: TtsProviderKeys,
  cleanText: string,
  voiceGender: "male" | "female",
  accent: TtsAccent,
  abortSignal?: AbortSignal,
  onError?: (err: unknown) => void
): Promise<TtsSynthesisResult | null> {
  if (
    !keys.cfAccountId ||
    !keys.cfApiToken ||
    isCooledDown("tts:cloudflare:*") ||
    isCooledDown("tts:cloudflare:aura-2-en")
  ) {
    return null;
  }
  try {
    return await callCloudflareAuraTts(
      keys.cfAccountId,
      keys.cfApiToken,
      cleanText,
      voiceGender,
      accent,
      abortSignal
    );
  } catch (err) {
    onError?.(err);
    handleTtsProviderFailure("cloudflare", "aura-2-en", err, abortSignal);
    return null;
  }
}

async function tryDeepgramTts(
  keys: TtsProviderKeys,
  cleanText: string,
  voiceGender: "male" | "female",
  accent: TtsAccent,
  abortSignal?: AbortSignal,
  onError?: (err: unknown) => void
): Promise<TtsSynthesisResult | null> {
  if (
    !keys.deepgramKey ||
    isCooledDown("tts:deepgram:*") ||
    isCooledDown("tts:deepgram:aura-2")
  ) {
    return null;
  }
  try {
    return await callDeepgramAuraTts(
      keys.deepgramKey,
      cleanText,
      voiceGender,
      accent,
      abortSignal
    );
  } catch (err) {
    onError?.(err);
    handleTtsProviderFailure("deepgram", "aura-2", err, abortSignal);
    return null;
  }
}

/**
 * Synthesizes English-only speech across ChunkMaster's `$0` Neural TTS fallback chain:
 *
 * `en-US` (American):
 * 1. Google Gemini Neural TTS (`Charon` / `Kore` — consumes daily free quota first)
 * 2. Groq Canopy Labs Orpheus (`<= 200` chars; `troy` / `diana`)
 * 3. Cloudflare Workers AI `@cf/deepgram/aura-2-en` (`atlas` / `thalia`, daily 10K Neurons)
 * 4. Deepgram Aura-2 Direct (`aura-2-apollo-en` / `aura-2-thalia-en`, $200 credit reserve)
 *
 * `en-GB` (British — natively British voices first; skips US-only Groq Orpheus):
 * 1. Cloudflare Workers AI `@cf/deepgram/aura-2-en` (`draco` / `pandora`)
 * 2. Deepgram Aura-2 Direct (`aura-2-draco-en` / `aura-2-pandora-en`)
 * 3. Google Gemini Neural TTS (`Charon` / `Kore`, British RP style prompt)
 *
 * Arabic TTS is intentionally disabled across the platform (Arabic hints are visual-only).
 */
export async function synthesizeSpeechWithFallback(
  input: TtsSynthesisInput
): Promise<TtsSynthesisResult> {
  const cleanText = input.text.trim();
  const lang = input.lang || "en-US";
  if (isArabicTtsRequest(cleanText, lang)) {
    throw new Error("Arabic TTS is disabled; only English text is supported");
  }

  const accent = normalizeTtsAccent(lang);
  const keys: TtsProviderKeys = {
    geminiKey: process.env.GEMINI_API_KEY?.trim() || "",
    groqKey: process.env.GROQ_API_KEY?.trim() || "",
    cfAccountId: process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || "",
    cfApiToken: process.env.CLOUDFLARE_API_TOKEN?.trim() || "",
    deepgramKey: process.env.DEEPGRAM_API_KEY?.trim() || "",
  };

  let lastError: unknown;
  const captureError = (err: unknown) => {
    lastError = err;
  };

  const chain =
    accent === "en-GB"
      ? [
          () => tryCloudflareTts(keys, cleanText, input.voiceGender, accent, input.abortSignal, captureError),
          () => tryDeepgramTts(keys, cleanText, input.voiceGender, accent, input.abortSignal, captureError),
          () => tryGeminiTts(keys, cleanText, input.voiceGender, accent, input.abortSignal, captureError),
        ]
      : [
          () => tryGeminiTts(keys, cleanText, input.voiceGender, accent, input.abortSignal, captureError),
          () => tryGroqTts(keys, cleanText, input.voiceGender, input.abortSignal, captureError),
          () => tryCloudflareTts(keys, cleanText, input.voiceGender, accent, input.abortSignal, captureError),
          () => tryDeepgramTts(keys, cleanText, input.voiceGender, accent, input.abortSignal, captureError),
        ];

  for (const runTier of chain) {
    const result = await runTier();
    if (result) return result;
  }

  throw lastError ?? new Error("No Neural TTS provider available");
}
