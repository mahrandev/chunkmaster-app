/**
 * Free OpenRouter models supporting native JSON `response_format` (`json_object`).
 */
export const OPENROUTER_JSON_FREE_MODELS = [
  "google/gemma-4-31b-it:free",         // Google: Gemma 4 31B dense (strong Arabic/English + JSON)
  "nvidia/nemotron-3.5-super-vl:free",  // NVIDIA: Nemotron 3.5 Super VL (1M ctx + structured_outputs)
  "z-ai/glm-5.3:free",                  // Z.ai: GLM 5.3 (1M ctx reasoning + structured_outputs)
  "prime-intellect/intellect-4:free",   // Prime Intellect: INTELLECT-4 284B MoE (1M ctx + structured_outputs)
  "particle-ai/particle-1:free",        // Particle AI: Particle-1 DeepSeek V4.1 Flash (1M ctx + structured_outputs)
  "google/gemma-4-26b-a4b-it:free",     // Google: Gemma 4 26B A4B MoE (fast + JSON)
] as const;

/** Self-healing OpenRouter auto-router for free models (supports JSON `response_format`). */
export const OPENROUTER_AUTO_FREE_MODEL = "openrouter/free" as const;

/**
 * Free OpenRouter models whose catalog metadata does not list `response_format`,
 * so requests omit `response_format` and rely on system-prompt JSON enforcement.
 */
export const OPENROUTER_PROMPT_JSON_FREE_MODELS = [
  "nvidia/nemotron-3-ultra-550b-a55b:free", // NVIDIA: Nemotron 3 Ultra 550B (1M ctx)
  "nvidia/nemotron-3.5-lightning:free",     // NVIDIA: Nemotron 3.5 Lightning (fast, 1M ctx)
] as const;

/**
 * Full flat list of live verified OpenRouter free models tried in cascade order.
 */
export const OPENROUTER_FREE_MODELS = [
  ...OPENROUTER_JSON_FREE_MODELS,
  OPENROUTER_AUTO_FREE_MODEL,
  ...OPENROUTER_PROMPT_JSON_FREE_MODELS,
];

const OPENROUTER_NO_RESPONSE_FORMAT_MODELS = new Set<string>(
  OPENROUTER_PROMPT_JSON_FREE_MODELS
);

/** OpenRouter enforces a maximum of 3 models per request. */
const MAX_MODELS_PER_REQUEST = 3;

export interface OpenRouterBatch {
  models: string[];
  supportsJsonMode: boolean;
}

interface OpenRouterConfig {
  responseMimeType?: string;
  abortSignal?: AbortSignal;
}

interface OpenRouterCompletion {
  model?: unknown;
  choices?: Array<{
    message?: {
      content?: unknown;
    };
  }>;
}

interface OpenRouterTranscription {
  text?: unknown;
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error || "");
}

/**
 * Splits an array into chunks of a given size.
 */
function chunkArray<T>(arr: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

function deduplicate(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    if (item && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

/**
 * Builds OpenRouter fallback batches respecting the 3-model-per-request limit
 * and segregating models that reject `response_format` from JSON-native models.
 * Always includes `openrouter/free` as a self-healing fallback tier.
 */
export function buildOpenRouterBatches(customModel?: string): OpenRouterBatch[] {
  const trimmedCustom = customModel?.trim();

  const jsonModels =
    trimmedCustom &&
    trimmedCustom !== OPENROUTER_AUTO_FREE_MODEL &&
    !OPENROUTER_NO_RESPONSE_FORMAT_MODELS.has(trimmedCustom)
      ? deduplicate([trimmedCustom, ...OPENROUTER_JSON_FREE_MODELS])
      : [...OPENROUTER_JSON_FREE_MODELS];

  const promptJsonModels =
    trimmedCustom && OPENROUTER_NO_RESPONSE_FORMAT_MODELS.has(trimmedCustom)
      ? deduplicate([trimmedCustom, ...OPENROUTER_PROMPT_JSON_FREE_MODELS])
      : [...OPENROUTER_PROMPT_JSON_FREE_MODELS];

  return [
    ...chunkArray(jsonModels, MAX_MODELS_PER_REQUEST).map((models) => ({
      models,
      supportsJsonMode: true,
    })),
    {
      models: [OPENROUTER_AUTO_FREE_MODEL],
      supportsJsonMode: true,
    },
    ...chunkArray(promptJsonModels, MAX_MODELS_PER_REQUEST).map((models) => ({
      models,
      supportsJsonMode: false,
    })),
  ];
}

/**
 * Calls OpenRouter with a fallback cascade of free models.
 * Respects the 3-model-per-request limit by splitting models into batches
 * and trying each batch sequentially until one succeeds.
 */
export async function generateContentWithOpenRouter(
  prompt: string,
  config: OpenRouterConfig = {}
): Promise<{ text: string }> {
  const openRouterApiKey = process.env.OPENROUTER_API_KEY;
  if (!openRouterApiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured in environment variables");
  }

  const customModel = process.env.OPENROUTER_MODEL?.trim();
  const batches = buildOpenRouterBatches(customModel);

  let lastError: Error | null = null;

  for (let i = 0; i < batches.length; i++) {
    if (config.abortSignal?.aborted) {
      throw config.abortSignal.reason ?? new DOMException("Aborted", "AbortError");
    }

    const batch = batches[i];
    try {
      console.log(`[AI OpenRouter] Attempting batch ${i + 1}/${batches.length} with models:`, batch.models);

      const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        signal: config.abortSignal,
        headers: {
          "Authorization": `Bearer ${openRouterApiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": "https://chunkmaster.app",
          "X-Title": "ChunkMaster",
        },
        body: JSON.stringify({
          models: batch.models,
          messages: [
            {
              role: "system",
              content: "You are a helpful assistant. You MUST respond with ONLY a valid raw JSON object. Do NOT wrap it in markdown code blocks. Do NOT include any text before or after the JSON. Your entire response must be parseable by JSON.parse()."
            },
            { role: "user", content: prompt }
          ],
          response_format:
            config.responseMimeType === "application/json" && batch.supportsJsonMode
              ? { type: "json_object" }
              : undefined
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(`OpenRouter API responded with status ${res.status}: ${errorText}`);
      }

      const data = (await res.json()) as OpenRouterCompletion;
      const text = data.choices?.[0]?.message?.content;

      if (typeof text !== "string" || !text) {
        throw new Error("OpenRouter returned empty completions content");
      }

      const usedModel = data.model;
      console.log(`[AI OpenRouter] OpenRouter failover succeeded! Active model used: "${usedModel}"`);
      return { text };
    } catch (err: unknown) {
      if (config.abortSignal?.aborted || (err instanceof Error && err.name === "AbortError")) {
        throw err;
      }
      console.warn(`[AI OpenRouter] Batch ${i + 1} failed:`, errorMessage(err) || err);
      lastError = toError(err);
    }
  }

  // All batches failed
  throw lastError || new Error("All OpenRouter model batches failed");
}

/**
 * Calls OpenRouter's transcriptions API (Whisper) to convert spoken audio to text.
 * Expects audio base64, cleans the format, and packages it as multipart/form-data.
 */
export async function transcribeAudioWithOpenRouter(
  audioBase64: string,
  format: string,
  mimeType: string,
  abortSignal?: AbortSignal
): Promise<string> {
  if (abortSignal?.aborted) {
    throw abortSignal.reason ?? new DOMException("Aborted", "AbortError");
  }

  const openRouterApiKey = process.env.OPENROUTER_API_KEY;
  if (!openRouterApiKey) {
    throw new Error("OPENROUTER_API_KEY is not configured in environment variables");
  }

  const model = process.env.OPENROUTER_TRANSCRIPTION_MODEL || "openai/whisper-large-v3";
  console.log(`[AI OpenRouter] Calling transcription API with model: "${model}" and format: "${format}"`);

  // Convert base64 to binary buffer and wrap in standard Node/Web Blob
  const buffer = Buffer.from(audioBase64, "base64");
  const blob = new Blob([buffer], { type: mimeType });

  const formData = new FormData();
  formData.append("file", blob, `audio.${format}`);
  formData.append("model", model);

  const res = await fetch("https://openrouter.ai/api/v1/audio/transcriptions", {
    method: "POST",
    signal: abortSignal,
    headers: {
      "Authorization": `Bearer ${openRouterApiKey}`,
      "HTTP-Referer": "https://chunkmaster.app",
      "X-Title": "ChunkMaster",
    },
    body: formData,
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`OpenRouter Transcription API responded with status ${res.status}: ${errorText}`);
  }

  const data = (await res.json()) as OpenRouterTranscription;
  const text = data.text;

  if (typeof text !== "string" || !text) {
    throw new Error("OpenRouter transcription response did not contain text content");
  }

  return text;
}
