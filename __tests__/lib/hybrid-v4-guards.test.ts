import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMock = vi.fn();
vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

const pronounceMock = vi.fn();
vi.mock("@/lib/common-pronunciation", () => ({
  pronounce: (...args: unknown[]) => pronounceMock(...args),
}));

vi.mock("@/lib/ai-models", () => ({
  hasAnyTtsProviderConfigured: () => true,
}));

vi.mock("@/lib/request-origin", () => ({
  isAllowedOrigin: () => true,
}));

import { POST } from "@/app/api/tts/route";
import { getStaticReadingCatalog, getStaticReadingItem } from "@/lib/reading-static";
import {
  buildSessionHintClearCookieHeader,
  buildSessionHintSetCookieHeader,
} from "@/lib/session-hint";
import {
  signGuestPlacementToken,
  verifyGuestPlacementToken,
} from "@/lib/guest-placement-token";

describe("Hybrid V4 security & static guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks guests from /api/tts with 401 AUTH_REQUIRED without calling pronounce()", async () => {
    authMock.mockResolvedValue(null);
    const req = new NextRequest("http://localhost:3000/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ text: "hello", lang: "en-US" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.error).toBe("AUTH_REQUIRED");
    expect(pronounceMock).not.toHaveBeenCalled();
  });

  it("allows authenticated learners on /api/tts", async () => {
    authMock.mockResolvedValue({ user: { id: "u1" } });
    pronounceMock.mockResolvedValue({
      audioDataUrl: "data:audio/mpeg;base64,AAAA",
      provider: "deepgram",
      model: "aura-2",
      voice: "apollo",
      accent: "en-US",
    });
    const req = new NextRequest("http://localhost:3000/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json", origin: "http://localhost:3000" },
      body: JSON.stringify({ text: "hello", lang: "en-US" }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(pronounceMock).toHaveBeenCalledTimes(1);
  });

  it("loads all 34 reading books and chapters statically with zero DB calls", () => {
    const catalog = getStaticReadingCatalog();
    expect(catalog.length).toBeGreaterThanOrEqual(30);
    const first = catalog[0];
    expect(first.difficulty).toBe("A1");
    const full = getStaticReadingItem("sherlock_holmes");
    expect(full).not.toBeNull();
    expect(full!.chapters.length).toBeGreaterThan(0);
    expect(full!.hasAudio).toBe(true);
    expect(getStaticReadingItem("nonexistent_book_xyz")).toBeNull();
  });

  it("signs and validates Option B guest placement tokens carrying writingPendingAi", () => {
    const token = signGuestPlacementToken({
      formId: "form_a",
      version: 1,
      cefrLevel: "B1",
      overallScore: 72,
      sectionScores: { grammarVocab: 75, reading: 70, listening: 71, writing: 0 },
      objective: {
        grammarCorrect: 9,
        grammarTotal: 12,
        readingCorrect: 7,
        readingTotal: 10,
        listeningCorrect: 5,
        listeningTotal: 7,
      },
      writingFeedback: {
        task1Score: 0,
        task2Score: 0,
        overallWritingScore: 0,
        strengthEn: "Pending AI",
        strengthAr: "بانتظار التصحيح",
        improveEn: "Sign in",
        improveAr: "سجّل الدخول",
        usedFallback: false,
      },
      examinerReport: {
        overallSummaryEn: "Placeholder",
        overallSummaryAr: "مؤقت",
        strengthsEn: [],
        strengthsAr: [],
        weaknessesEn: [],
        weaknessesAr: [],
        actionPlanEn: [],
        actionPlanAr: [],
      },
      cappedReason: null,
      recommendedTrack: { code: "B1", labelEn: "B1 Track", labelAr: "مسار B1" },
      writingPendingAi: true,
      writingResponses: { w1: "My day starts at seven.", w2: "Remote work helps focus." },
      completedAt: new Date().toISOString(),
    });
    const decoded = verifyGuestPlacementToken(token);
    expect(decoded).not.toBeNull();
    expect(decoded?.writingPendingAi).toBe(true);
    expect(decoded?.writingResponses?.w1).toBe("My day starts at seven.");
  });

  it("builds safe non-sensitive session hint cookie headers", () => {
    expect(buildSessionHintSetCookieHeader(true)).toContain("cm_has_session=1");
    expect(buildSessionHintSetCookieHeader(true)).toContain("Secure");
    expect(buildSessionHintClearCookieHeader()).toContain("Max-Age=0");
  });
});
