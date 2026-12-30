/**
 * Centralized single-source-of-truth registry for ChunkMaster's 100% free-tier
 * AI LLM fallback providers, Neural TTS models, and task-tier routing.
 */

export type AiTaskTier = "light" | "smart";

/** Latest Gemini high-efficiency workhorse (Free Tier available; pairs with ThinkingLevel.LOW). */
export const GEMINI_SMART_MODEL = "gemini-helium";

/** Top Gemini 3 Flash model (Free Tier available). */
export const GEMINI_FLASH_MODEL = "gemini-3.8-flash";

/** Ultra-fast lightweight Flash-Lite model (~15 RPM / ~500 RPD free quota). */
export const GEMINI_LIGHT_MODEL = "gemini-3.5-flash-lite";

/** Legacy lightweight Flash-Lite safety net (Free Tier available). */
export const GEMINI_LEGACY_LITE_MODEL = "gemini-3.1-flash-lite";

/** Primary and fallback Google Gemini Neural TTS models. */
export const GEMINI_TTS_MODELS = [
  "gemini-3.8-flash-tts",
  "gemini-3.8-flash-lite-tts",
] as const;

/** Ordered model rotation for offline batch generation scripts. */
export const GEMINI_BATCH_ROTATION_MODELS = [
  GEMINI_LIGHT_MODEL,
  GEMINI_FLASH_MODEL,
  GEMINI_SMART_MODEL,
  GEMINI_LEGACY_LITE_MODEL,
] as const;

function deduplicateModels(models: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const model of models) {
    const trimmed = model.trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

/**
 * Resolves the primary Gemini model for the given task tier.
 * Intentionally keeps `GEMINI_MODEL` scoped to `"smart"` tasks so overriding
 * `GEMINI_MODEL` does not drain the higher-RPD `"light"` quota.
 */
export function getGeminiModelForTask(tier: AiTaskTier = "smart"): string {
  if (tier === "light") {
    return process.env.GEMINI_LIGHT_MODEL?.trim() || GEMINI_LIGHT_MODEL;
  }
  return process.env.GEMINI_MODEL?.trim() || GEMINI_SMART_MODEL;
}

/**
 * Builds an ordered, deduplicated Google Gemini fallback cascade for a task tier.
 */
export function buildGeminiCascade(
  primaryModel: string,
  tier: AiTaskTier = "smart"
): string[] {
  const baseOrder =
    tier === "light"
      ? [
          primaryModel,
          GEMINI_LIGHT_MODEL,
          GEMINI_FLASH_MODEL,
          GEMINI_SMART_MODEL,
          GEMINI_LEGACY_LITE_MODEL,
        ]
      : [
          primaryModel,
          GEMINI_SMART_MODEL,
          GEMINI_FLASH_MODEL,
          GEMINI_LIGHT_MODEL,
          GEMINI_LEGACY_LITE_MODEL,
        ];

  return deduplicateModels(baseOrder);
}

/**
 * Returns the ordered Gemini Neural TTS models, optionally prepending `GEMINI_TTS_MODEL`.
 */
export function getGeminiTtsModels(): string[] {
  const override = process.env.GEMINI_TTS_MODEL?.trim();
  if (!override) {
    return [...GEMINI_TTS_MODELS];
  }
  return deduplicateModels([override, ...GEMINI_TTS_MODELS]);
}

/** Ordered Cerebras free-tier models by task tier (`1M tokens/day` free pool). */
export const CEREBRAS_MODELS: Record<AiTaskTier, readonly string[]> = {
  smart: ["gpt-oss-120b", "qwen-3.8-27b"],
  light: ["qwen-3.8-27b", "gpt-oss-120b"],
} as const;

/** Ordered Groq free-tier models by task tier (`100 RPD` per model). */
export const GROQ_MODELS: Record<AiTaskTier, readonly string[]> = {
  smart: [
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-20b",
  ],
  light: [
    "qwen/qwen3.8-27b",
    "openai/gpt-oss-20b",
    "openai/gpt-oss-120b",
  ],
} as const;

/** Ordered Mistral AI Free Mode models by task tier (`1 RPS`). */
export const MISTRAL_MODELS: Record<AiTaskTier, readonly string[]> = {
  smart: ["mistral-large-latest", "mistral-small-latest"],
  light: ["mistral-small-latest"],
} as const;

/** Ordered Cloudflare Workers AI LLM models (`10,000 Neurons/day`). */
export const CLOUDFLARE_LLM_MODELS: Record<AiTaskTier, readonly string[]> = {
  smart: [
    "@cf/openai/gpt-oss-120b",
    "@cf/google/gemma-4-26b-a4b-it",
  ],
  light: [
    "@cf/google/gemma-4-26b-a4b-it",
    "@cf/qwen/qwen3.8-27b",
  ],
} as const;

export function hasCloudflareWorkersAiConfig(): boolean {
  return Boolean(
    process.env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
      process.env.CLOUDFLARE_API_TOKEN?.trim()
  );
}

/**
 * Returns `true` if at least one `$0` free-tier LLM provider key is configured.
 */
export function hasAnyLlmProviderConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY?.trim() ||
      process.env.CEREBRAS_API_KEY?.trim() ||
      process.env.GROQ_API_KEY?.trim() ||
      process.env.MISTRAL_API_KEY?.trim() ||
      hasCloudflareWorkersAiConfig() ||
      process.env.OPENROUTER_API_KEY?.trim()
  );
}

/**
 * Returns `true` if at least one server-side English Neural TTS provider is configured.
 */
export function hasAnyTtsProviderConfigured(): boolean {
  return Boolean(
    process.env.GEMINI_API_KEY?.trim() ||
      process.env.GROQ_API_KEY?.trim() ||
      hasCloudflareWorkersAiConfig() ||
      process.env.DEEPGRAM_API_KEY?.trim()
  );
}
