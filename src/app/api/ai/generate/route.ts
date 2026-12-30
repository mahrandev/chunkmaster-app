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
import { sanitizeArabicTranslation } from "@/lib/ai-translation";
import { extractJsonFromText } from "@/lib/extract-json";
import { aiChunkSchema } from "@/features/ai/validation";
import { CANONICAL_WORD_TYPES, normalizeWordType } from "@/lib/word-type";
import { createSlidingWindowRateLimiter } from "@/lib/rate-limit";

const generateOverallLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 45,
});

const generateLlmLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 15,
});


const aiResponseSchema = z.object({
  meaning: z.string().min(1, "Meaning is required"),
  meaningAr: z.any().transform((val) =>
    typeof val === "string" && val.trim() !== "" && val.trim().toLowerCase() !== "null"
      ? sanitizeArabicTranslation(val)
      : ""
  ),
  ipa: z.any().transform(val => (typeof val === "string" && val.trim() !== "" && val.trim().toLowerCase() !== "null") ? val.trim() : null),
  example: z.any().transform(val => typeof val === "string" ? val.trim() : ""),
  wordType: z.any().transform(val =>
    normalizeWordType(typeof val === "string" ? val : null)
  ),
  conclusions: z.any().transform(val => typeof val === "string" ? val.trim() : ""),
});

const bodySchema = z.object({
  chunk: aiChunkSchema,
});

const SYSTEM_USER_ID = "system-ai-cache";

// Helper to ensure the System AI Cache User exists in the database
async function ensureSystemUser() {
  const systemUser = await prisma.user.findUnique({
    where: { id: SYSTEM_USER_ID }
  });
  if (!systemUser) {
    await prisma.user.create({
      data: {
        id: SYSTEM_USER_ID,
        email: "system-ai-cache@chunkmaster.app",
        name: "System AI Cache",
      }
    });
  }
}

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

    if (generateOverallLimiter.isRateLimited(session.user.id)) {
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

    // 3. Database Cache Lookup (WordDictionary Global Cache)
    const cachedCard = await prisma.card.findFirst({
      where: {
        userId: SYSTEM_USER_ID, // Search only in system-owned clean dictionary cards
        chunk: { equals: chunk, mode: "insensitive" },
        meaning: { not: "" },
        example: { not: null }
      },
      select: {
        meaning: true,
        meaningAr: true,
        ipa: true,
        example: true,
        wordType: true,
        conclusions: true,
      },
      orderBy: { createdAt: "desc" }
    });

    if (cachedCard) {
      return NextResponse.json({
        meaning: cachedCard.meaning,
        meaningAr: cachedCard.meaningAr ? sanitizeArabicTranslation(cachedCard.meaningAr) : "",
        ipa: cachedCard.ipa ?? "",
        example: cachedCard.example ?? "",
        wordType: normalizeWordType(cachedCard.wordType),
        conclusions: cachedCard.conclusions ?? ""
      });
    }

    // 4. Google Gemini API Call
    if (generateLlmLimiter.isRateLimited(session.user.id)) {
      return NextResponse.json({ error: rateLimitMessage }, { status: 429 });
    }
    const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
    if (!hasAnyLlmProviderConfigured()) {
      console.error("No AI LLM providers are configured in environment variables");
      return NextResponse.json(
        { error: isAr ? "إعدادات توليد الذكاء الاصطناعي مفقودة. يرجى الكتابة يدوياً." : "AI generation configuration is missing. Please type manually." },
        { status: 500 }
      );
    }

    const admission = await takeBudget("ai", session.user.id);
    if (admission !== "allowed") return budgetResponse(admission, isAr);

    const model = getGeminiModelForTask("light");

    const prompt = `You are a helpful language learning assistant. Analyze the English phrase/word/sentence "${chunk}" and provide learning context.
Return a JSON object containing details for a flashcard with the following keys:
1. "meaning": (string) Clear and very simple English definition (written in easy-to-understand English, NO Arabic at all).
2. "ipa": (string or null) IPA phonetic pronunciation (e.g. "/əˈɡriː/"). Only provide this if it is a single word. If it is an idiom, phrase, or sentence, return null.
3. "example": (string) A simple, helpful English sentence using the word/phrase.
4. "wordType": (string) Must be exactly one of: ${CANONICAL_WORD_TYPES.map((t) => `"${t}"`).join(", ")}, or "N/A". If analyzed within a specific sentence context, determine the category based on its usage in that specific context (e.g. "runs" in "runs a company" is a "Verb"). Otherwise, prefer its primary/most common usage.
5. "conclusions": (string) Write a short, helpful English grammar note or mnemonic tip to help remember this phrase. Keep it concise and under 20 words (NO Arabic at all).
6. "meaningAr": (string) Concise Arabic translation using ONLY Arabic script (NO English or Latin letters, no parenthetical English notes).

Return ONLY a valid JSON object matching the following structure.

Few-shot Example 1 (Single Word):
Input: "agree"
Output:
{
  "meaning": "To have the same opinion; to say yes.",
  "meaningAr": "يوافق",
  "ipa": "/əˈɡriː/",
  "example": "I agree with your opinion.",
  "wordType": "Verb",
  "conclusions": "Commonly followed by 'with' + person, or 'to' + proposal."
}

Few-shot Example 2 (Phrase/Idiom/Sentence):
Input: "on the other hand"
Output:
{
  "meaning": "Used to introduce a contrasting point of view.",
  "meaningAr": "من ناحية أخرى",
  "ipa": null,
  "example": "I want to go, but on the other hand, I should study.",
  "wordType": "Phrase",
  "conclusions": "Used to contrast two different facts or opinions."
}

Make sure your output has the exact same keys as the examples above.`;

    let response;
    try {
      response = await generateContentWithFallback(apiKey, model, prompt, {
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

    const normalizedResponse = normalizeAIResponse(parsedResponse, "generate");
    const validated = aiResponseSchema.safeParse(normalizedResponse);
    if (!validated.success) {
      console.warn("AI provider response failed validation.");
      return NextResponse.json(
        { error: isAr ? "تنسيق استجابة الذكاء الاصطناعي غير متوافق. يرجى المحاولة مرة أخرى." : "AI response format was invalid. Please try again." },
        { status: 502 }
      );
    }

    const aiData = validated.data;

    // 6. Save to the System AI Cache (Global Dictionary Entry)
    try {
      await ensureSystemUser();
      await prisma.card.create({
        data: {
          userId: SYSTEM_USER_ID,
          chunk: chunk.trim(),
          meaning: aiData.meaning,
          meaningAr: aiData.meaningAr || null,
          ipa: aiData.ipa || null,
          example: aiData.example || null,
          wordType: aiData.wordType,
          conclusions: aiData.conclusions || null,
          // default FSRS fields
          fsrsState: 0,
          stability: 0,
          difficulty: 0,
          elapsedDays: 0,
          scheduledDays: 0,
          reps: 0,
          lapses: 0,
          learningSteps: 0,
        }
      });
    } catch {
      // In case of concurrency/race conditions (unique chunk per system user), ignore and proceed
      console.warn("Could not save to system dictionary cache.");
    }

    return NextResponse.json(aiData);
  } catch (error) {
    return handleApiError(error, "Failed to generate AI card details");
  }
}
