import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import {
  createSlidingWindowRateLimiter,
  getClientIp,
} from "@/lib/rate-limit";
import { hasAnyTtsProviderConfigured } from "@/lib/ai-models";
import { isArabicTtsRequest } from "@/lib/tts-orchestrator";
import { pronounce } from "@/lib/common-pronunciation";
import { BudgetDenied, budgetResponse } from "@/lib/service-budget";

const TTS_MAX_TEXT_LENGTH = 500;
const ttsRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 60_000,
  maxRequests: 35,
});

const ttsRequestSchema = z.object({
  text: z
    .string()
    .transform((v) => v.replace(/[\u0000-\u001F\u007F]/g, " ").trim())
    .refine((v) => v.length >= 1, "Text is required")
    .refine(
      (v) => v.length <= TTS_MAX_TEXT_LENGTH,
      `Text cannot exceed ${TTS_MAX_TEXT_LENGTH} characters`
    ),
  voiceGender: z.enum(["male", "female"]).optional().default("male"),
  lang: z.string().max(20).optional().default("en-US"),
});

export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req, true);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "AUTH_REQUIRED" },
        { status: 401 }
      );
    }

    const clientIp = getClientIp(req);
    if (ttsRateLimiter.isRateLimited(clientIp)) {
      return NextResponse.json(
        { error: "Too many TTS requests. Please slow down." },
        { status: 429 }
      );
    }

    let body: unknown;
    try {
      body = await readApiJson(req);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = ttsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid TTS payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { text: cleanText, voiceGender, lang } = parsed.data;

    if (isArabicTtsRequest(cleanText, lang)) {
      return NextResponse.json(
        { error: "Arabic TTS is not supported; only English audio is available." },
        { status: 400 }
      );
    }

    if (!hasAnyTtsProviderConfigured()) {
      return NextResponse.json(
        { error: "Neural TTS is not configured" },
        { status: 503 }
      );
    }

    try {
      const result = await pronounce({
        text: cleanText,
        voiceGender,
        lang,
      }, session.user.id);
      return NextResponse.json({
        audioDataUrl: result.audioDataUrl,
        provider: result.provider,
        model: result.model,
        voice: result.voice,
        accent: result.accent,
      });
    } catch (err) {
      if (err instanceof BudgetDenied) {
        return budgetResponse(err.reason, req.cookies.get("chunkmaster_language")?.value === "ar");
      }
      console.error("[TTS API] All neural TTS providers failed.");
      return NextResponse.json(
        {
          error: "Neural TTS temporarily unavailable",
        },
        { status: 503 }
      );
    }
  } catch {
    console.error("[TTS API] Unexpected error.");
    return NextResponse.json(
      {
        error: "Failed to synthesize speech",
      },
      { status: 500 }
    );
  }
}
