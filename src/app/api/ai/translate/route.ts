import { budgetResponse, takeBudget } from "@/lib/service-budget";
import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/error-handler";
import { parseGeminiError } from "@/lib/gemini";
import { generateContentWithFallback } from "@/lib/ai-orchestrator";
import { getGeminiModelForTask, hasAnyLlmProviderConfigured } from "@/lib/ai-models";
import { normalizeAIResponse } from "@/lib/ai-normalizer";
import { extractJsonFromText } from "@/lib/extract-json";
import { aiChunkSchema } from "@/features/ai/validation";
import { sanitizeArabicTranslation } from "@/lib/ai-translation";
import { CANONICAL_WORD_TYPES, normalizeWordType } from "@/lib/word-type";
import { createSlidingWindowRateLimiter } from "@/lib/rate-limit";

const translateOverallLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 45,
});

const translateLlmLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 15,
});


const translateResponseSchema = z.object({
  translationAr: z.string().min(1, "Arabic translation is required"),
  meaning: z.string().min(1, "English meaning is required"),
  ipa: z.string().nullish().transform(val => (val && val.trim() !== "" && val.trim().toLowerCase() !== "null") ? val.trim() : null),
  wordType: z.any().transform(val =>
    normalizeWordType(typeof val === "string" ? val : null)
  ),
  example: z.string().default(""),
});

const bodySchema = z.object({
  chunk: aiChunkSchema,
});

export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const locale = req.cookies.get("chunkmaster_language")?.value === "ar" ? "ar" : "en";
    const isAr = locale === "ar";
    const rateLimitMessage = isAr
      ? "تم تجاوز الحد المسموح للطلبات. يرجى الانتظار دقيقة والمحاولة مرة أخرى."
      : "Too many AI requests. Please wait a minute and try again.";

    // 1. Session check
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (translateOverallLimiter.isRateLimited(session.user.id)) {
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

    const { chunk } = parsedBody.data;
    const normalizedChunk = chunk.trim().toLowerCase();

    // 3. Database Cache Lookup
    const cachedTranslation = await prisma.aiExplanation.findUnique({
      where: {
        chunk_action: {
          chunk: normalizedChunk,
          action: "translation_ar",
        },
      },
    });

    if (cachedTranslation) {
      try {
        const parsedCache = JSON.parse(cachedTranslation.response) as unknown;
        if (parsedCache && typeof parsedCache === "object" && !Array.isArray(parsedCache)) {
          const cachedRecord = parsedCache as Record<string, unknown>;
          if (typeof cachedRecord.translationAr === "string") {
            const sanitizedAr = sanitizeArabicTranslation(cachedRecord.translationAr);
            if (sanitizedAr !== cachedRecord.translationAr) {
              const sanitizedCache = { ...cachedRecord, translationAr: sanitizedAr };
              try {
                await prisma.aiExplanation.update({
                  where: {
                    chunk_action: {
                      chunk: normalizedChunk,
                      action: "translation_ar",
                    },
                  },
                  data: { response: JSON.stringify(sanitizedCache) },
                });
              } catch {
                console.warn("Could not update sanitized translation cache.");
              }
              return NextResponse.json(sanitizedCache);
            }
          }
        }
        return NextResponse.json(parsedCache);
      } catch {
        console.warn("Failed to parse cached translation JSON, regenerating...");
      }
    }

    // 4. Google Gemini API Call with Fallback
    if (translateLlmLimiter.isRateLimited(session.user.id)) {
      return NextResponse.json({ error: rateLimitMessage }, { status: 429 });
    }
    const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
    if (!hasAnyLlmProviderConfigured()) {
      console.error("No AI LLM providers are configured in environment variables");
      return NextResponse.json(
        { error: isAr ? "إعدادات مساعد الذكاء الاصطناعي مفقودة. يرجى التكتابة يدوياً." : "AI assistant configuration is missing. Please type manually." },
        { status: 500 }
      );
    }

    const admission = await takeBudget("ai", session.user.id);
    if (admission !== "allowed") return budgetResponse(admission, isAr);

    const model = getGeminiModelForTask("light");

    const promptText = `You are a helpful translation and language learning assistant.
Analyze the English word, phrase, or sentence: "${normalizedChunk}".
Provide a translation and learning context for Arabic speakers.

Return a JSON object containing the following keys:
1. "translationAr": (string) Accurate and concise translation of the chunk in modern standard Arabic using Arabic script ONLY. Never include English/Latin letters, transliterations, or English expansions in parentheses (e.g., for "ain't" write "لَيْسَ" or "لست", never "لَيْسَ (اختصار عامي لـ am not...)"). Any expansion or explanation must go only in "meaning".
2. "meaning": (string) Clear and simple English definition (written in easy-to-understand English, NO Arabic at all).
3. "ipa": (string or null) IPA phonetic pronunciation (e.g. "/əˈɡriː/"). Only provide this if it is a single word. If it is an idiom, phrase, or sentence, return null.
4. "wordType": (string) Must be exactly one of: ${CANONICAL_WORD_TYPES.map((t) => `"${t}"`).join(", ")}, or "N/A". If analyzed within a specific sentence context, determine the category based on its usage in that specific context (e.g. "runs" in "runs a company" is a "Verb"). Otherwise, prefer its primary/most common usage.
5. "example": (string) A simple, helpful English sentence using this chunk.

Return ONLY a valid JSON object matching the following structure.

Few-shot Example 1 (Single Word):
Input: "agree"
Output:
{
  "translationAr": "يوافق",
  "meaning": "To have the same opinion; to say yes.",
  "ipa": "/əˈɡriː/",
  "wordType": "Verb",
  "example": "I agree with your opinion."
}

Few-shot Example 2 (Phrase/Idiom/Sentence):
Input: "on the other hand"
Output:
{
  "translationAr": "من ناحية أخرى",
  "meaning": "Used to introduce a contrasting point of view.",
  "ipa": null,
  "wordType": "Phrase",
  "example": "I want to go, but on the other hand, I should study."
}

Make sure your output has the exact same keys as the examples above.`;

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

    // 5. JSON Parse and Zod Schema Validation
    let parsedResponse;
    try {
      // Use robust JSON extraction that handles markdown blocks, text wrapping, etc.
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

    const normalizedResponse = normalizeAIResponse(parsedResponse, "translate");
    const validated = translateResponseSchema.safeParse(normalizedResponse);
    if (!validated.success) {
      console.warn("AI provider response failed validation.");
      return NextResponse.json(
        { error: isAr ? "تنسيق استجابة الذكاء الاصطناعي غير متوافق. يرجى المحاولة مرة أخرى." : "AI response format was invalid. Please try again." },
        { status: 502 }
      );
    }

    const aiData = {
      ...validated.data,
      translationAr: sanitizeArabicTranslation(validated.data.translationAr),
    };

    // 6. Save to Cache
    try {
      await prisma.aiExplanation.upsert({
        where: {
          chunk_action: {
            chunk: normalizedChunk,
            action: "translation_ar",
          },
        },
        update: {
          response: JSON.stringify(aiData),
        },
        create: {
          chunk: normalizedChunk,
          action: "translation_ar",
          response: JSON.stringify(aiData),
        },
      });
    } catch {
      console.warn("Could not save to AI translation cache.");
    }

    return NextResponse.json(aiData);
  } catch (error) {
    return handleApiError(error, "Failed to translate word/phrase");
  }
}
