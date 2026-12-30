import {
  GoogleGenAI,
  ThinkingLevel,
  type ContentListUnion,
  type GenerateContentConfig,
} from "@google/genai";

interface GenerateConfig {
  responseMimeType?: string;
  abortSignal?: AbortSignal;
  thinkingLevel?: ThinkingLevel;
}

/**
 * Pure wrapper to call Google Gen AI API for content generation.
 */
export async function generateContentWithGemini(
  apiKey: string,
  model: string,
  prompt: ContentListUnion,
  config: GenerateConfig = {}
) {
  const ai = new GoogleGenAI({ apiKey });
  const sdkConfig: GenerateContentConfig = {};

  if (config.responseMimeType !== undefined) {
    sdkConfig.responseMimeType = config.responseMimeType;
  }
  if (config.abortSignal !== undefined) {
    sdkConfig.abortSignal = config.abortSignal;
  }
  if (config.thinkingLevel !== undefined) {
    sdkConfig.thinkingConfig = { thinkingLevel: config.thinkingLevel };
  } else if (model === "gemini-helium" || model.startsWith("gemini-4-")) {
    sdkConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
  }

  return await ai.models.generateContent({
    model,
    contents: prompt,
    config: sdkConfig,
  });
}

/**
 * Parses raw errors from Google Gen AI or OpenRouter APIs and returns a polite,
 * localized, and clear user-facing error message.
 */
function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error || "");
}

function getErrorStatus(error: unknown): unknown {
  return error && typeof error === "object" && "status" in error
    ? error.status
    : undefined;
}

export function parseGeminiError(error: unknown, locale: string = "ar"): string {
  const isAr = locale === "ar";
  const message = getErrorMessage(error);
  const status = getErrorStatus(error);

  const lowercaseMessage = message.toLowerCase();

  // Rate limiting / Quota exceeded
  if (
    status === 429 ||
    lowercaseMessage.includes("429") ||
    lowercaseMessage.includes("quota") ||
    lowercaseMessage.includes("resource_exhausted") ||
    lowercaseMessage.includes("rate limit")
  ) {
    return isAr
      ? "تم تجاوز حد طلبات الذكاء الاصطناعي. يرجى الانتظار دقيقة قبل المحاولة مرة أخرى."
      : "AI request limit exceeded. Please wait a minute before trying again.";
  }

  // Model overloaded / Unavailable
  if (
    status === 503 ||
    status === 502 ||
    lowercaseMessage.includes("503") ||
    lowercaseMessage.includes("502") ||
    lowercaseMessage.includes("unavailable") ||
    lowercaseMessage.includes("high demand") ||
    lowercaseMessage.includes("overloaded") ||
    lowercaseMessage.includes("busy")
  ) {
    return isAr
      ? "خدمة الذكاء الاصطناعي تواجه ضغطاً كبيراً حالياً. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى."
      : "The AI service is temporarily overloaded. Please try again in a few moments.";
  }

  // Auth / API Key issues
  if (
    status === 403 ||
    status === 401 ||
    lowercaseMessage.includes("403") ||
    lowercaseMessage.includes("401") ||
    lowercaseMessage.includes("api key") ||
    lowercaseMessage.includes("unauthorized") ||
    lowercaseMessage.includes("invalid key")
  ) {
    return isAr
      ? "فشل التحقق من هوية خادم الذكاء الاصطناعي. يرجى مراجعة إعداد مفتاح الـ API."
      : "AI authentication failed. Please verify the API key configuration.";
  }

  // Provider messages may contain credentials, URLs or private learner input.
  return isAr
    ? "فشل الاتصال بمساعد الذكاء الاصطناعي. حاول مرة أخرى."
    : "Failed to contact the AI assistant. Please try again.";
}
