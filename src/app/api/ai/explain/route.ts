import { budgetResponse, takeBudget } from "@/lib/service-budget";
import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/error-handler";
import { parseGeminiError } from "@/lib/gemini";
import { generateContentWithFallback } from "@/lib/ai-orchestrator";
import {
  getGeminiModelForTask,
  hasAnyLlmProviderConfigured,
} from "@/lib/ai-models";
import { normalizeAIResponse } from "@/lib/ai-normalizer";
import { extractJsonFromText } from "@/lib/extract-json";
import { aiChunkSchema } from "@/features/ai/validation";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import {
  AI_DOMAIN_IDS,
  getAiDomainCacheKey,
  getAiDomainConfig,
  type AiDomainId,
} from "@/lib/ai-domains";
import { createSlidingWindowRateLimiter } from "@/lib/rate-limit";

const explainOverallLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 45,
});

const explainLlmLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 15,
});

const explainResponseSchema = z.object({
  explanation: z.string().min(1, "Explanation is required"),
});

const bodySchema = z.union([
  z.object({
    chunk: aiChunkSchema,
    domain: z.enum(AI_DOMAIN_IDS),
  }),
  z.object({
    chunk: aiChunkSchema,
    action: z.literal("legal_context"),
  }),
]);

export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const locale = req.cookies.get("chunkmaster_language")?.value === "ar" ? "ar" : "en";
    const isAr = locale === "ar";
    const rateLimitMessage = isAr
      ? "تم تجاوز الحد المسموح للطلبات. يرجى الانتظار دقيقة والمحاولة مرة أخرى."
      : "Too many AI requests. Please wait a minute and try again.";

    // 1. Session verification
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (explainOverallLimiter.isRateLimited(session.user.id)) {
      return NextResponse.json({ error: rateLimitMessage }, { status: 429 });
    }

    // 2. Request body parsing
    let body: unknown;
    try {
      body = await readApiJson(req);
    } catch {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
    const parsedBody = bodySchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: "Invalid request body", details: parsedBody.error.flatten() },
        { status: 400 }
      );
    }

    const domain: AiDomainId =
      "domain" in parsedBody.data ? parsedBody.data.domain : "legal";

    // 3. Data Normalization
    const normalizedChunk = normalizeChunkKey(parsedBody.data.chunk);
    const cacheKey = getAiDomainCacheKey(domain);

    // 4. Database Cache Lookup (plus legacy legal_context fallback for legal)
    const cachedExplanation = await prisma.aiExplanation.findUnique({
      where: {
        chunk_action: {
          chunk: normalizedChunk,
          action: cacheKey,
        },
      },
    });

    if (cachedExplanation) {
      return NextResponse.json({ explanation: cachedExplanation.response, domain });
    }

    if (domain === "legal") {
      const legacyLegalCache = await prisma.aiExplanation.findUnique({
        where: {
          chunk_action: {
            chunk: normalizedChunk,
            action: "legal_context",
          },
        },
      });
      if (legacyLegalCache) {
        return NextResponse.json({ explanation: legacyLegalCache.response, domain });
      }
    }

    // 5. Multi-Provider AI Call with Fallback
    if (explainLlmLimiter.isRateLimited(session.user.id)) {
      return NextResponse.json({ error: rateLimitMessage }, { status: 429 });
    }
    if (!hasAnyLlmProviderConfigured()) {
      console.error("No AI LLM providers are configured in environment variables");
      return NextResponse.json(
        { error: isAr ? "إعدادات مساعد الذكاء الاصطناعي مفقودة. يرجى المحاولة لاحقاً." : "AI assistant configuration is missing. Please try again later." },
        { status: 500 }
      );
    }
    const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";

    const admission = await takeBudget("ai", session.user.id);
    if (admission !== "allowed") return budgetResponse(admission, isAr);

    const model = getGeminiModelForTask("light");
    const domainConfig = getAiDomainConfig(domain);

    const promptText = `You are an expert English-for-Specific-Purposes tutor. Analyze the English word/phrase "${normalizedChunk}" for the **${domainConfig.labelEn}** specialty (${domainConfig.promptDescription}).
Explain it using clear, practical CEFR B1-level English so an intermediate learner can immediately apply it at work.
All output must be in English. Do NOT include any Arabic words or translations.

Your explanation MUST include:
1. 1-2 concise sentences explaining how professionals in ${domainConfig.labelEn} use "${normalizedChunk}" in real workplace situations.
2. 3 to 5 clear, practical example sentences set in ${domainConfig.labelEn} contexts using bullet points ("- "), with **bolding** around the target word/phrase and key professional collocations.

Return ONLY a valid JSON object matching the following structure:
{
  "explanation": "Here is the specialty explanation and bullet examples..."
}
Make sure your output has the exact "explanation" key as shown above.`;

    let response;
    try {
      response = await generateContentWithFallback(apiKey, model, promptText, {
        responseMimeType: "application/json",
        tier: "light",
      });
    } catch (geminiErr) {
      const parsedError = parseGeminiError(geminiErr, locale);
      return NextResponse.json({ error: parsedError }, { status: 502 });
    }

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        { error: isAr ? "أرجع خادم الذكاء الاصطناعي استجابة فارغة. يرجى إعادة المحاولة." : "AI service returned an empty response. Please try again." },
        { status: 502 }
      );
    }

    // 6. JSON Parse and Zod Schema Validation
    let parsedResponse;
    try {
      parsedResponse = extractJsonFromText(text);
      if (!parsedResponse) {
        throw new Error("Could not extract valid JSON from response");
      }
    } catch {
      console.warn("Invalid JSON from AI provider.");
      return NextResponse.json(
        { error: isAr ? "فشل في معالجة استجابة الذكاء الاصطناعي. يرجى المحاولة مرة أخرى." : "Failed to parse AI response. Please try again." },
        { status: 502 }
      );
    }

    const normalizedResponse = normalizeAIResponse(parsedResponse, "explain");
    const validated = explainResponseSchema.safeParse(normalizedResponse);
    if (!validated.success) {
      console.warn("AI provider response failed validation.");
      return NextResponse.json(
        { error: isAr ? "تنسيق استجابة الذكاء الاصطناعي غير متوافق. يرجى المحاولة مرة أخرى." : "AI response format was invalid. Please try again." },
        { status: 502 }
      );
    }

    const aiData = validated.data;

    // 7. Save to Cache
    try {
      await prisma.aiExplanation.upsert({
        where: {
          chunk_action: {
            chunk: normalizedChunk,
            action: cacheKey,
          },
        },
        update: {
          response: aiData.explanation,
        },
        create: {
          chunk: normalizedChunk,
          action: cacheKey,
          response: aiData.explanation,
        },
      });
    } catch {
      console.warn("Could not save to AI explanation cache.");
    }

    return NextResponse.json({ explanation: aiData.explanation, domain });
  } catch (error) {
    return handleApiError(error, "Failed to generate explanation");
  }
}
