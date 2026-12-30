import {
  buildGeminiCascade,
  CEREBRAS_MODELS,
  CLOUDFLARE_LLM_MODELS,
  GROQ_MODELS,
  MISTRAL_MODELS,
  type AiTaskTier,
} from "./ai-models";
import {
  classifyProviderCooldownMs,
  createAttemptSignal,
  isCooledDown,
  isParentAbortError,
  markCooldown,
} from "./ai-circuit-breaker";
import { generateContentWithGemini } from "./gemini";
import {
  callOpenAiCompatibleChat,
  transcribeAudioWithGroq,
} from "./openai-compat";
import {
  generateContentWithOpenRouter,
  transcribeAudioWithOpenRouter,
} from "./openrouter";
import type { ContentListUnion, ThinkingLevel } from "@google/genai";

interface GenerateConfig {
  responseMimeType?: string;
  abortSignal?: AbortSignal;
  tier?: AiTaskTier;
  thinkingLevel?: ThinkingLevel;
  /** Shared wall-clock deadline across ALL 6 AI tiers combined. */
  totalBudgetMs?: number;
  /** Shared maximum HTTP attempts across ALL 6 AI tiers combined. */
  maxAttempts?: number;
  /** Short private requests can reserve attempts for distinct providers. */
  strategy?: "private-fast-failover";
}

export class AiBudgetExhaustedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiBudgetExhaustedError";
  }
}

interface OrchestratorBudget {
  deadlineMs: number;
  maxAttempts: number;
  attemptsUsed: number;
}

const DEFAULT_TIER_BUDGET: Record<AiTaskTier, { totalBudgetMs: number; maxAttempts: number }> = {
  light: { totalBudgetMs: 30_000, maxAttempts: 12 },
  smart: { totalBudgetMs: 55_000, maxAttempts: 18 },
};

const MIN_ATTEMPT_REMAINING_MS = 1_000;

function remainingAttemptTimeoutMs(budget: OrchestratorBudget, providerTimeoutMs: number): number | null {
  if (budget.attemptsUsed >= budget.maxAttempts) {
    return null;
  }
  const remainingMs = budget.deadlineMs - Date.now();
  if (remainingMs < MIN_ATTEMPT_REMAINING_MS) {
    return null;
  }
  return Math.min(providerTimeoutMs, remainingMs);
}

interface ErrorLike {
  message?: unknown;
  status?: unknown;
}

interface InlineAudioData {
  mimeType: string;
  data: string;
}

interface OpenAiCompatProviderSpec {
  id: string;
  label: string;
  baseUrl: string;
  apiKey: string;
  models: readonly string[];
  timeoutMs: number;
}

const PROVIDER_TIMEOUTS: Record<
  AiTaskTier,
  {
    google: number;
    cerebras: number;
    groq: number;
    mistral: number;
    cloudflare: number;
    openrouter: number;
  }
> = {
  light: {
    google: 12_000,
    cerebras: 8_000,
    groq: 8_000,
    mistral: 10_000,
    cloudflare: 12_000,
    openrouter: 12_000,
  },
  smart: {
    google: 25_000,
    cerebras: 12_000,
    groq: 12_000,
    mistral: 15_000,
    cloudflare: 15_000,
    openrouter: 15_000,
  },
};

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException("Aborted", "AbortError");
  }
}

function toErrorLike(error: unknown): ErrorLike {
  return error && typeof error === "object" ? error : { message: error };
}

function errorMessage(error: unknown): string {
  const errorLike = toErrorLike(error);
  return String(errorLike.message || error || "");
}

function hasInlineAudioData(
  value: unknown
): value is { inlineData: InlineAudioData } {
  if (!value || typeof value !== "object" || !("inlineData" in value)) {
    return false;
  }

  const inlineData = value.inlineData;
  return (
    inlineData !== null &&
    typeof inlineData === "object" &&
    "mimeType" in inlineData &&
    "data" in inlineData &&
    typeof inlineData.mimeType === "string" &&
    typeof inlineData.data === "string"
  );
}

function getTextPart(value: unknown): string | null {
  return value &&
    typeof value === "object" &&
    "text" in value &&
    typeof value.text === "string"
    ? value.text
    : null;
}

function getParts(value: unknown): unknown[] | null {
  return value &&
    typeof value === "object" &&
    "parts" in value &&
    Array.isArray(value.parts)
    ? value.parts
    : null;
}

function extractPromptText(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(extractPromptText).join("");
  }

  const textPart = getTextPart(value);
  if (textPart) {
    return textPart;
  }

  const parts = getParts(value);
  if (parts) {
    return parts.map(extractPromptText).join("");
  }

  return "";
}

function findInlineAudioBlock(value: unknown): InlineAudioData | null {
  if (hasInlineAudioData(value)) {
    return value.inlineData;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const audioBlock = findInlineAudioBlock(item);
      if (audioBlock) return audioBlock;
    }
    return null;
  }

  const parts = getParts(value);
  if (parts) {
    return findInlineAudioBlock(parts);
  }

  return null;
}

function isTransientGoogleError(error: unknown): boolean {
  const errorLike = toErrorLike(error);
  const errMsg = errorMessage(error).toLowerCase();
  return (
    errorLike.status === 503 ||
    errMsg.includes("503") ||
    errMsg.includes("unavailable") ||
    errMsg.includes("high demand") ||
    errMsg.includes("overloaded") ||
    errMsg.includes("busy")
  );
}

/**
 * Auth/key errors apply across the entire Google project key, so remaining Google
 * models should be skipped. Per-model quota/rate-limit errors (429) are NOT auth-fatal
 * because Google AI Studio enforces independent RPM/RPD buckets per model.
 */
function isAuthFatalGoogleError(error: unknown): boolean {
  const errorLike = toErrorLike(error);
  const status = errorLike.status;
  const errMsg = errorMessage(error).toLowerCase();
  return (
    status === 401 ||
    status === 403 ||
    errMsg.includes("401") ||
    errMsg.includes("403") ||
    errMsg.includes("api key") ||
    errMsg.includes("unauthorized") ||
    errMsg.includes("invalid key") ||
    errMsg.includes("permission_denied")
  );
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function transcribeAudioForTextProviders(
  audioBlock: InlineAudioData,
  groqApiKey: string,
  openRouterApiKey: string,
  abortSignal?: AbortSignal
): Promise<string> {
  const format = audioBlock.mimeType.split("/")[1]?.split(";")[0] || "webm";
  let sttError: unknown;

  if (groqApiKey && !isCooledDown("groq-stt:*")) {
    try {
      const text = await transcribeAudioWithGroq(
        audioBlock.data,
        format,
        audioBlock.mimeType,
        abortSignal
      );
      console.log("[AI Orchestrator] Groq Whisper STT transcription succeeded");
      return text;
    } catch (err: unknown) {
      if (isParentAbortError(err, abortSignal)) {
        throw err;
      }
      sttError = err;
      const { ttlMs } = classifyProviderCooldownMs(err);
      markCooldown("groq-stt:*", ttlMs);
      console.warn(
        "[AI Orchestrator] Groq Whisper STT failed, checking OpenRouter STT:",
        "provider error"
      );
    }
  }

  if (openRouterApiKey && !isCooledDown("openrouter-stt:*")) {
    const text = await transcribeAudioWithOpenRouter(
      audioBlock.data,
      format,
      audioBlock.mimeType,
      abortSignal
    );
    console.log("[AI Orchestrator] OpenRouter Whisper STT transcription succeeded");
    return text;
  }

  throw sttError ?? new Error("No audio transcription fallback provider is configured");
}

async function tryOpenAiCompatProvider(
  provider: OpenAiCompatProviderSpec,
  prompt: string,
  config: GenerateConfig,
  budget: OrchestratorBudget
): Promise<{ result?: { text: string }; lastError?: unknown; budgetExhausted?: boolean }> {
  if (!provider.apiKey || isCooledDown(`${provider.id}:*`)) {
    return {};
  }

  let lastError: unknown;

  const initialAttempts = budget.attemptsUsed;
  for (const model of provider.models) {
    if (config.strategy === "private-fast-failover" && budget.attemptsUsed > initialAttempts) break;
    throwIfAborted(config.abortSignal);
    const modelCooldownKey = `${provider.id}:${model}`;
    if (isCooledDown(modelCooldownKey)) {
      continue;
    }

    const attemptTimeoutMs = remainingAttemptTimeoutMs(budget, provider.timeoutMs);
    if (attemptTimeoutMs === null) {
      return {
        lastError: lastError ?? new AiBudgetExhaustedError("AI attempt or time budget exhausted"),
        budgetExhausted: true,
      };
    }

    budget.attemptsUsed += 1;
    const startedAt = Date.now();
    try {
      console.log(
        `[AI Orchestrator] Trying ${provider.label} model: "${model}"`
      );
      const res = await callOpenAiCompatibleChat({
        providerName: provider.label,
        baseUrl: provider.baseUrl,
        apiKey: provider.apiKey,
        model,
        prompt,
        responseMimeType: config.responseMimeType,
        abortSignal: config.abortSignal,
        timeoutMs: attemptTimeoutMs,
      });
      console.log(
        `[AI Orchestrator] Provider succeeded: ${provider.id}/${res.model} in ${Date.now() - startedAt}ms`
      );
      return { result: { text: res.text } };
    } catch (err: unknown) {
      if (isParentAbortError(err, config.abortSignal)) {
        throw err;
      }
      lastError = err;
      console.warn(
        `[AI Orchestrator] ${provider.label} "${model}" failed:`,
        "provider error"
      );
      const { ttlMs, scope } = classifyProviderCooldownMs(err);
      if (scope === "provider") {
        markCooldown(`${provider.id}:*`, ttlMs);
        break;
      }
      markCooldown(modelCooldownKey, ttlMs);
    }
  }

  return { lastError };
}

/**
 * Multi-provider `$0` free-tier AI orchestrator:
 * 1. Google AI Studio (Gemini Helium / 3.8 Flash / 3.5 Flash-Lite / 3.1 Flash-Lite)
 * 2. Cerebras Cloud (gpt-oss-120b / qwen-3.8-27b)
 * 3. Groq Cloud (gpt-oss-120b / qwen3.8-27b / gpt-oss-20b)
 * 4. Mistral AI Free Mode (mistral-large-latest / mistral-small-latest)
 * 5. Cloudflare Workers AI (gpt-oss-120b / gemma-4-26b-a4b-it / qwen3.8-27b)
 * 6. OpenRouter `:free` self-healing cascade
 *
 * Includes per-attempt timeouts and an in-memory cooldown circuit breaker so
 * exhausted providers are skipped in 0ms on subsequent calls.
 */
export async function generateContentWithFallback(
  apiKey: string,
  primaryModel: string,
  prompt: ContentListUnion,
  config: GenerateConfig = {}
) {
  const tier: AiTaskTier = config.tier ?? "smart";
  const timeouts = PROVIDER_TIMEOUTS[tier];
  const defaultBudget = DEFAULT_TIER_BUDGET[tier];
  const budget: OrchestratorBudget = {
    deadlineMs: Date.now() + (config.totalBudgetMs ?? defaultBudget.totalBudgetMs),
    maxAttempts: Math.max(1, config.maxAttempts ?? defaultBudget.maxAttempts),
    attemptsUsed: 0,
  };
  const googleApiKey = apiKey?.trim() || "";
  const cerebrasApiKey = process.env.CEREBRAS_API_KEY?.trim() || "";
  const groqApiKey = process.env.GROQ_API_KEY?.trim() || "";
  const mistralApiKey = process.env.MISTRAL_API_KEY?.trim() || "";
  const cfAccountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() || "";
  const cfApiToken = process.env.CLOUDFLARE_API_TOKEN?.trim() || "";
  const openRouterApiKey = process.env.OPENROUTER_API_KEY?.trim() || "";

  throwIfAborted(config.abortSignal);

  let lastError: unknown;
  let budgetExhausted = false;

  const hasCloudflare = Boolean(cfAccountId && cfApiToken);
  const hasDownstream = Boolean(
    cerebrasApiKey || groqApiKey || mistralApiKey || hasCloudflare || openRouterApiKey
  );
  const fastFailover = config.strategy === "private-fast-failover" && hasDownstream;

  // --- Tier 1: Google Gemini Cascade ---
  if (googleApiKey && !isCooledDown("google:*")) {
    const googleModels = buildGeminiCascade(primaryModel, tier);
    for (let i = 0; i < googleModels.length; i++) {
      if (fastFailover && budget.attemptsUsed > 0) break;
      const candidateModel = googleModels[i];
      const modelCooldownKey = `google:${candidateModel}`;
      if (isCooledDown(modelCooldownKey)) {
        continue;
      }

      const maxAttempts = i === 0 && !fastFailover ? 2 : 1;
      let authFatal = false;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        throwIfAborted(config.abortSignal);
        const attemptTimeoutMs = remainingAttemptTimeoutMs(budget, timeouts.google);
        if (attemptTimeoutMs === null) {
          budgetExhausted = true;
          lastError = lastError ?? new AiBudgetExhaustedError("AI attempt or time budget exhausted");
          break;
        }
        budget.attemptsUsed += 1;
        const startedAt = Date.now();
        try {
          console.log(
            `[AI Orchestrator] Google attempt ${attempt}/${maxAttempts} (${i + 1}/${googleModels.length}): "${candidateModel}"`
          );
          const response = await generateContentWithGemini(
            googleApiKey,
            candidateModel,
            prompt,
            {
              responseMimeType: config.responseMimeType,
              abortSignal: createAttemptSignal(config.abortSignal, attemptTimeoutMs),
              thinkingLevel: config.thinkingLevel,
            }
          );
          console.log(
            `[AI Orchestrator] Provider succeeded: google/${candidateModel} in ${Date.now() - startedAt}ms`
          );
          return response;
        } catch (err: unknown) {
          if (isParentAbortError(err, config.abortSignal)) {
            throw err;
          }
          lastError = err;
          console.warn(
            `[AI Orchestrator] Model "${candidateModel}" attempt ${attempt} failed:`,
            "provider error"
          );

          if (isAuthFatalGoogleError(err)) {
            markCooldown("google:*", 10 * 60_000);
            authFatal = true;
            break;
          }

          if (attempt === 1 && maxAttempts > 1 && isTransientGoogleError(err)) {
            console.log(
              "[AI Orchestrator] Transient error detected. Waiting 300ms before silent retry..."
            );
            await delay(300);
            throwIfAborted(config.abortSignal);
          } else {
            const { ttlMs } = classifyProviderCooldownMs(err);
            markCooldown(modelCooldownKey, ttlMs);
            break;
          }
        }
      }

      if (authFatal || budgetExhausted) {
        break;
      }
    }
  }

  if (budgetExhausted) {
    throw lastError ?? new AiBudgetExhaustedError("AI attempt or time budget exhausted");
  }

  if (!hasDownstream) {
    throw lastError ?? new Error("No AI providers are configured");
  }

  // --- Shared Audio STT Prep for Text-Only Downstream Providers ---
  throwIfAborted(config.abortSignal);
  let finalPrompt = extractPromptText(prompt);
  const audioBlock = findInlineAudioBlock(prompt);

  if (audioBlock) {
    console.log(
      "[AI Orchestrator] Audio block detected. Calling Whisper STT failover..."
    );
    const transcription = await transcribeAudioForTextProviders(
      audioBlock,
      groqApiKey,
      openRouterApiKey,
      config.abortSignal
    );

    finalPrompt = `${finalPrompt}

=== FALLBACK SPEECH-TO-TEXT TRANSCRIPTION ===
The user's spoken audio has been successfully transcribed using a Speech-to-Text fallback service.
Transcribed Text: "${transcription}"
Please use this transcribed text as the user's input, evaluate it for spelling/grammar/naturalness, and place this exact text in the "transcription" key of the JSON response.`;
  }

  // --- Tiers 2–5: OpenAI-Compatible Providers (Cerebras -> Groq -> Mistral -> Cloudflare) ---
  const openAiCompatProviders: OpenAiCompatProviderSpec[] = [
    {
      id: "cerebras",
      label: "Cerebras",
      baseUrl: "https://api.cerebras.ai/v1/chat/completions",
      apiKey: cerebrasApiKey,
      models: CEREBRAS_MODELS[tier],
      timeoutMs: timeouts.cerebras,
    },
    {
      id: "groq",
      label: "Groq",
      baseUrl: "https://api.groq.com/openai/v1/chat/completions",
      apiKey: groqApiKey,
      models: GROQ_MODELS[tier],
      timeoutMs: timeouts.groq,
    },
    {
      id: "mistral",
      label: "Mistral",
      baseUrl: "https://api.mistral.ai/v1/chat/completions",
      apiKey: mistralApiKey,
      models: MISTRAL_MODELS[tier],
      timeoutMs: timeouts.mistral,
    },
    {
      id: "cloudflare",
      label: "Cloudflare Workers AI",
      baseUrl: hasCloudflare
        ? `https://api.cloudflare.com/client/v4/accounts/${cfAccountId}/ai/v1/chat/completions`
        : "",
      apiKey: hasCloudflare ? cfApiToken : "",
      models: CLOUDFLARE_LLM_MODELS[tier],
      timeoutMs: timeouts.cloudflare,
    },
  ];

  for (const provider of openAiCompatProviders) {
    const attempt = await tryOpenAiCompatProvider(provider, finalPrompt, config, budget);
    if (attempt.result) {
      return attempt.result;
    }
    if (attempt.lastError) {
      lastError = attempt.lastError;
    }
    if (attempt.budgetExhausted) {
      throw lastError ?? new AiBudgetExhaustedError("AI attempt or time budget exhausted");
    }
  }

  // --- Tier 6: OpenRouter `:free` Self-Healing Cascade ---
  if (openRouterApiKey && !isCooledDown("openrouter:*")) {
    throwIfAborted(config.abortSignal);
    const openRouterTimeoutMs = remainingAttemptTimeoutMs(budget, timeouts.openrouter * 2);
    if (openRouterTimeoutMs === null) {
      throw lastError ?? new AiBudgetExhaustedError("AI attempt or time budget exhausted");
    }
    budget.attemptsUsed += 1;
    const startedAt = Date.now();
    try {
      const response = await generateContentWithOpenRouter(finalPrompt, {
        responseMimeType: config.responseMimeType,
        abortSignal: createAttemptSignal(
          config.abortSignal,
          openRouterTimeoutMs
        ),
      });
      console.log(
        `[AI Orchestrator] Provider succeeded: openrouter in ${Date.now() - startedAt}ms`
      );
      return response;
    } catch (openRouterErr: unknown) {
      if (isParentAbortError(openRouterErr, config.abortSignal)) {
        throw openRouterErr;
      }
      console.error(
        "[AI Orchestrator] OpenRouter failover cascade failed:",
        "provider error"
      );
      const { ttlMs, scope } = classifyProviderCooldownMs(openRouterErr);
      if (scope === "provider") {
        markCooldown("openrouter:*", ttlMs);
      }
      lastError = openRouterErr;
    }
  }

  throw lastError ?? new Error("All AI providers failed or are cooled down");
}
