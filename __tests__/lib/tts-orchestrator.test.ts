import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  synthesizeSpeechWithFallback,
  GROQ_ORPHEUS_MAX_CHARS,
  TTS_ATTEMPT_TIMEOUT_MS,
  isArabicTtsRequest,
} from "@/lib/tts-orchestrator";
import { hasAnyTtsProviderConfigured } from "@/lib/ai-models";
import { resetCircuitBreakerForTests } from "@/lib/ai-circuit-breaker";

const mockFetch = vi.fn();

function makeBinaryResponse(bytes: number[], contentType = "audio/mpeg") {
  const arr = new Uint8Array(bytes).buffer;
  return {
    ok: true,
    status: 200,
    headers: new Headers({ "content-type": contentType }),
    arrayBuffer: async () => arr,
  };
}

describe("tts-orchestrator", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    mockFetch.mockReset();
    vi.stubGlobal("fetch", mockFetch);
    vi.clearAllMocks();
    resetCircuitBreakerForTests();
    process.env = { ...originalEnv };
    delete process.env.GEMINI_API_KEY;
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.CLOUDFLARE_API_TOKEN;
    delete process.env.DEEPGRAM_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.AZURE_SPEECH_KEY;
    delete process.env.AZURE_SPEECH_REGION;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("cascades across English TTS providers in priority order: Gemini -> Groq Orpheus -> Cloudflare (atlas/thalia) -> Deepgram (apollo/thalia)", async () => {
    expect(TTS_ATTEMPT_TIMEOUT_MS).toBe(10_000);
    process.env.GEMINI_API_KEY = "gem-key";
    process.env.GROQ_API_KEY = "gq-key";
    process.env.CLOUDFLARE_ACCOUNT_ID = "cf-acct";
    process.env.CLOUDFLARE_API_TOKEN = "cf-tok";
    process.env.DEEPGRAM_API_KEY = "dg-key";

    mockFetch
      // Gemini primary + lite fail
      .mockResolvedValueOnce({ ok: false, status: 429, text: async () => "quota" })
      .mockResolvedValueOnce({ ok: false, status: 429, text: async () => "quota" })
      // Groq Orpheus fails
      .mockResolvedValueOnce({ ok: false, status: 429, text: async () => "rate limit" })
      // Cloudflare Aura-2 fails
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "busy" })
      // Deepgram Aura-2 succeeds
      .mockResolvedValueOnce(makeBinaryResponse([1, 2, 3, 4], "audio/mpeg"));

    const result = await synthesizeSpeechWithFallback({
      text: "Good morning, everyone!",
      voiceGender: "female",
      lang: "en-US",
    });

    expect(result.provider).toBe("deepgram");
    expect(result.voice).toBe("aura-2-thalia-en");
    expect(result.audioDataUrl.startsWith("data:audio/mpeg;base64,")).toBe(true);

    expect(mockFetch.mock.calls.map((c) => String(c[0]))).toEqual([
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      "https://api.groq.com/openai/v1/audio/speech",
      "https://api.cloudflare.com/client/v4/accounts/cf-acct/ai/run/@cf/deepgram/aura-2-en",
      "https://api.deepgram.com/v1/speak?model=aura-2-thalia-en&encoding=mp3",
    ]);

    const cfBody = JSON.parse(String(mockFetch.mock.calls[3][1].body)) as { speaker: string };
    expect(cfBody.speaker).toBe("thalia");
  });

  it("handles Cloudflare Aura-2 both as raw binary MP3 and JSON audio payload using atlas for male voices", async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = "cf-acct";
    process.env.CLOUDFLARE_API_TOKEN = "cf-tok";

    mockFetch.mockResolvedValueOnce({
      ok: true,
      headers: new Headers({ "content-type": "application/json" }),
      json: async () => ({ success: true, result: { audio: "QUJD" } }),
    });

    const result = await synthesizeSpeechWithFallback({
      text: "Hello",
      voiceGender: "male",
      lang: "en-US",
    });

    expect(result).toEqual({
      audioDataUrl: "data:audio/mpeg;base64,QUJD",
      provider: "cloudflare",
      model: "@cf/deepgram/aura-2-en",
      voice: "atlas",
      accent: "en-US",
    });
  });

  it("skips Groq Orpheus when text exceeds 200 characters and falls through to Cloudflare/Deepgram", async () => {
    process.env.GROQ_API_KEY = "gq-key";
    process.env.DEEPGRAM_API_KEY = "dg-key";

    const longText = "a".repeat(GROQ_ORPHEUS_MAX_CHARS + 1);
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: async () => "dg down",
    });

    await expect(
      synthesizeSpeechWithFallback({
        text: longText,
        voiceGender: "male",
        lang: "en-US",
      })
    ).rejects.toThrow("Deepgram Aura-2 TTS HTTP 500");

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toBe(
      "https://api.deepgram.com/v1/speak?model=aura-2-apollo-en&encoding=mp3"
    );
  });

  it("rejects Arabic text and ar-* language tags with zero upstream calls", async () => {
    process.env.GEMINI_API_KEY = "gem-key";
    process.env.GROQ_API_KEY = "gq-key";
    process.env.CLOUDFLARE_ACCOUNT_ID = "cf-acct";
    process.env.CLOUDFLARE_API_TOKEN = "cf-tok";
    process.env.DEEPGRAM_API_KEY = "dg-key";

    expect(isArabicTtsRequest("مرحبا", "en-US")).toBe(true);
    expect(isArabicTtsRequest("Hello", "ar-EG")).toBe(true);
    expect(isArabicTtsRequest("Hello", "en-US")).toBe(false);

    await expect(
      synthesizeSpeechWithFallback({
        text: "مرحبا",
        voiceGender: "female",
        lang: "en-US",
      })
    ).rejects.toThrow("Arabic TTS is disabled");

    await expect(
      synthesizeSpeechWithFallback({
        text: "Hello",
        voiceGender: "male",
        lang: "ar-EG",
      })
    ).rejects.toThrow("Arabic TTS is disabled");

    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("reports configured TTS providers without counting legacy Azure keys", () => {
    expect(hasAnyTtsProviderConfigured()).toBe(false);

    process.env.AZURE_SPEECH_KEY = "az-key";
    process.env.AZURE_SPEECH_REGION = "eastus";
    expect(hasAnyTtsProviderConfigured()).toBe(false);

    delete process.env.AZURE_SPEECH_KEY;
    delete process.env.AZURE_SPEECH_REGION;

    process.env.GEMINI_API_KEY = "gem-key";
    expect(hasAnyTtsProviderConfigured()).toBe(true);
    delete process.env.GEMINI_API_KEY;

    process.env.GROQ_API_KEY = "gq-key";
    expect(hasAnyTtsProviderConfigured()).toBe(true);
    delete process.env.GROQ_API_KEY;

    process.env.CLOUDFLARE_ACCOUNT_ID = "cf-acct";
    process.env.CLOUDFLARE_API_TOKEN = "cf-tok";
    expect(hasAnyTtsProviderConfigured()).toBe(true);
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.CLOUDFLARE_API_TOKEN;

    process.env.DEEPGRAM_API_KEY = "dg-key";
    expect(hasAnyTtsProviderConfigured()).toBe(true);
  });

  it("skips cooled-down providers on subsequent requests", async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = "cf-acct";
    process.env.CLOUDFLARE_API_TOKEN = "cf-tok";
    process.env.DEEPGRAM_API_KEY = "dg-key";

    mockFetch
      .mockResolvedValueOnce({ ok: false, status: 401, text: async () => "bad cf token" })
      .mockResolvedValueOnce(makeBinaryResponse([1, 2], "audio/mpeg"))
      .mockResolvedValueOnce(makeBinaryResponse([3, 4], "audio/mpeg"));

    const first = await synthesizeSpeechWithFallback({
      text: "First",
      voiceGender: "male",
    });
    const second = await synthesizeSpeechWithFallback({
      text: "Second",
      voiceGender: "male",
    });

    expect(first.provider).toBe("deepgram");
    expect(second.provider).toBe("deepgram");
    // Cloudflare called once on first request, skipped in 0ms on second request
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("cascades en-GB across native British voices first and skips US-only Groq Orpheus", async () => {
    process.env.GEMINI_API_KEY = "gem-key";
    process.env.GROQ_API_KEY = "gq-key";
    process.env.CLOUDFLARE_ACCOUNT_ID = "cf-acct";
    process.env.CLOUDFLARE_API_TOKEN = "cf-tok";
    process.env.DEEPGRAM_API_KEY = "dg-key";

    mockFetch
      // Cloudflare Aura-2 (pandora) fails
      .mockResolvedValueOnce({ ok: false, status: 429, text: async () => "cf limit" })
      // Deepgram Aura-2 (aura-2-pandora-en) fails
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "dg busy" })
      // Gemini primary succeeds with British RP prompt
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          steps: [
            {
              type: "model_output",
              content: [{ type: "audio", mime_type: "audio/wav", data: "QUJD" }],
            },
          ],
        }),
      });

    const result = await synthesizeSpeechWithFallback({
      text: "What's on the schedule today?",
      voiceGender: "female",
      lang: "en-GB",
    });

    expect(result).toEqual({
      audioDataUrl: "data:audio/wav;base64,QUJD",
      provider: "google",
      model: expect.any(String),
      voice: "Kore",
      accent: "en-GB",
    });

    // Strictly Cloudflare -> Deepgram -> Gemini (Groq Orpheus skipped!)
    expect(mockFetch.mock.calls.map((c) => String(c[0]))).toEqual([
      "https://api.cloudflare.com/client/v4/accounts/cf-acct/ai/run/@cf/deepgram/aura-2-en",
      "https://api.deepgram.com/v1/speak?model=aura-2-pandora-en&encoding=mp3",
      "https://generativelanguage.googleapis.com/v1beta/interactions",
    ]);

    const cfBody = JSON.parse(String(mockFetch.mock.calls[0][1].body)) as { speaker: string };
    expect(cfBody.speaker).toBe("pandora");

    const geminiBody = JSON.parse(String(mockFetch.mock.calls[2][1].body)) as {
      input: Array<{ content: Array<{ annotations: Array<{ style: string }> }> }>;
    };
    expect(geminiBody.input[0].content[0].annotations[0].style).toMatch(/British English/i);
  });

  it("uses draco for male en-GB voices on Cloudflare and Deepgram Aura-2", async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = "cf-acct";
    process.env.CLOUDFLARE_API_TOKEN = "cf-tok";
    process.env.DEEPGRAM_API_KEY = "dg-key";

    mockFetch
      .mockResolvedValueOnce({ ok: false, status: 500, text: async () => "cf err" })
      .mockResolvedValueOnce(makeBinaryResponse([9, 8, 7], "audio/mpeg"));

    const result = await synthesizeSpeechWithFallback({
      text: "A glass of water, please.",
      voiceGender: "male",
      lang: "en-GB",
    });

    expect(result.provider).toBe("deepgram");
    expect(result.voice).toBe("aura-2-draco-en");
    expect(result.accent).toBe("en-GB");

    const cfBody = JSON.parse(String(mockFetch.mock.calls[0][1].body)) as { speaker: string };
    expect(cfBody.speaker).toBe("draco");
  });
});
