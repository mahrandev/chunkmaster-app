import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { generateContentWithFallback } from "@/lib/ai-orchestrator";
import { resetCircuitBreakerForTests } from "@/lib/ai-circuit-breaker";

// Mock the external SDK
const mockGenerateContent = vi.fn();
vi.mock("@google/genai", () => {
  return {
    ThinkingLevel: {
      LOW: "LOW",
      MEDIUM: "MEDIUM",
      HIGH: "HIGH",
      MINIMAL: "MINIMAL",
    },
    GoogleGenAI: class {
      models = {
        generateContent: mockGenerateContent,
      };
    },
  };
});

// Mock fetch globally for OpenRouter API calls
const mockFetch = vi.fn();

describe("AI Orchestrator - generateContentWithFallback", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    vi.clearAllMocks();
    resetCircuitBreakerForTests();
    process.env = { ...originalEnv };
    delete process.env.CEREBRAS_API_KEY;
    delete process.env.GROQ_API_KEY;
    delete process.env.MISTRAL_API_KEY;
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.CLOUDFLARE_API_TOKEN;
    delete process.env.OPENROUTER_API_KEY;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("calls primary model and returns response on success", async () => {
    const mockResponse = { text: "primary success response" };
    mockGenerateContent.mockResolvedValueOnce(mockResponse);

    const result = await generateContentWithFallback(
      "test-key",
      "gemini-helium",
      "Hello"
    );

    expect(result).toEqual(mockResponse);
    expect(mockGenerateContent).toHaveBeenCalledWith(
      expect.objectContaining({ model: "gemini-helium" })
    );
  });

  it("does silent retry on transient 503 error and succeeds", async () => {
    const transientError = Object.assign(new Error("Service Unavailable"), { status: 503 });
    const mockResponse = { text: "primary success response after retry" };

    mockGenerateContent
      .mockRejectedValueOnce(transientError) // First attempt fails
      .mockResolvedValueOnce(mockResponse);  // Second attempt succeeds

    const result = await generateContentWithFallback(
      "test-key",
      "gemini-helium",
      "Hello"
    );

    expect(result).toEqual(mockResponse);
    expect(mockGenerateContent).toHaveBeenCalledTimes(2);
  });

  it("cascades through smart Google tier order on non-auth failures", async () => {
    const modelError = Object.assign(new Error("Model not found"), { status: 404 });
    const fallbackResponse = { text: "smart cascade final success" };

    mockGenerateContent
      .mockRejectedValueOnce(modelError)
      .mockRejectedValueOnce(modelError)
      .mockRejectedValueOnce(modelError)
      .mockResolvedValueOnce(fallbackResponse);

    const result = await generateContentWithFallback(
      "test-key",
      "gemini-helium",
      "Hello",
      { tier: "smart" }
    );

    expect(result).toEqual(fallbackResponse);
    expect(mockGenerateContent.mock.calls.map((c) => c[0].model)).toEqual([
      "gemini-helium",
      "gemini-3.8-flash",
      "gemini-3.5-flash-lite",
      "gemini-3.1-flash-lite",
    ]);
  });

  it("cascades through light Google tier order when tier is light", async () => {
    const modelError = Object.assign(new Error("Model not found"), { status: 404 });
    const fallbackResponse = { text: "light cascade final success" };

    mockGenerateContent
      .mockRejectedValueOnce(modelError)
      .mockRejectedValueOnce(modelError)
      .mockRejectedValueOnce(modelError)
      .mockResolvedValueOnce(fallbackResponse);

    const result = await generateContentWithFallback(
      "test-key",
      "gemini-3.5-flash-lite",
      "Hello",
      { tier: "light" }
    );

    expect(result).toEqual(fallbackResponse);
    expect(mockGenerateContent.mock.calls.map((c) => c[0].model)).toEqual([
      "gemini-3.5-flash-lite",
      "gemini-3.8-flash",
      "gemini-helium",
      "gemini-3.1-flash-lite",
    ]);
  });

  it("cascades to next Google model when primary hits 429 per-model quota without falling back to OpenRouter", async () => {
    process.env.OPENROUTER_API_KEY = "or-test-key";
    const quotaError = Object.assign(new Error("RESOURCE_EXHAUSTED: Quota exceeded"), {
      status: 429,
    });
    const secondModelResponse = { text: "succeeded on gemini-3.8-flash" };

    mockGenerateContent
      .mockRejectedValueOnce(quotaError)
      .mockResolvedValueOnce(secondModelResponse);

    const result = await generateContentWithFallback(
      "test-key",
      "gemini-helium",
      "Hello",
      { tier: "smart" }
    );

    expect(result).toEqual(secondModelResponse);
    expect(mockGenerateContent.mock.calls.map((c) => c[0].model)).toEqual([
      "gemini-helium",
      "gemini-3.8-flash",
    ]);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("skips Google fallbacks and throws immediately on fatal API-wide auth error (403)", async () => {
    delete process.env.OPENROUTER_API_KEY;
    const fatalError = Object.assign(new Error("API key invalid"), { status: 403 });
    mockGenerateContent.mockRejectedValueOnce(fatalError);

    await expect(
      generateContentWithFallback("test-key", "gemini-helium", "Hello")
    ).rejects.toEqual(fatalError);
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
  });

  it("skips Google fallbacks but succeeds with OpenRouter if API key fails (403) and OpenRouter is configured", async () => {
    process.env.OPENROUTER_API_KEY = "or-test-key";
    const fatalError = Object.assign(new Error("API key invalid"), { status: 403 });
    mockGenerateContent.mockRejectedValueOnce(fatalError);

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        model: "google/gemma-4-31b-it:free",
        choices: [{ message: { content: "OpenRouter content" } }],
      }),
    });

    const result = await generateContentWithFallback(
      "test-key",
      "gemini-helium",
      "Hello"
    );

    expect(result).toEqual({ text: "OpenRouter content" });
    expect(mockGenerateContent).toHaveBeenCalledTimes(1);

    const fetchCall = mockFetch.mock.calls[0];
    expect(fetchCall[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    const body = JSON.parse(fetchCall[1].body);
    expect(body.messages[1].content).toBe("Hello");
  });

  it("performs audio transcription and appends to prompt when OpenRouter fallback is triggered on audio prompt", async () => {
    process.env.OPENROUTER_API_KEY = "or-test-key";
    const googleError = new Error("Google failed");
    mockGenerateContent.mockRejectedValue(googleError);

    const audioPrompt = [
      {
        inlineData: {
          mimeType: "audio/webm;codecs=opus",
          data: "SGVsbG8=", // base64 for "Hello"
        },
      },
      "Evaluate my spoken sentence.",
    ];

    // Mock Transcription API response
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ text: "hello this is transcription" }),
    });

    // Mock Chat Completions API response
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        model: "google/gemma-4-31b-it:free",
        choices: [{ message: { content: "Evaluated successfully" } }],
      }),
    });

    const result = await generateContentWithFallback(
      "test-key",
      "gemini-helium",
      audioPrompt
    );

    expect(result).toEqual({ text: "Evaluated successfully" });

    const firstCall = mockFetch.mock.calls[0];
    expect(firstCall[0]).toBe("https://openrouter.ai/api/v1/audio/transcriptions");
    const formData = firstCall[1].body as FormData;
    expect(formData.get("model")).toBe("openai/whisper-large-v3");

    const secondCall = mockFetch.mock.calls[1];
    expect(secondCall[0]).toBe("https://openrouter.ai/api/v1/chat/completions");
    const body = JSON.parse(secondCall[1].body);
    expect(body.messages[1].content).toContain("Evaluate my spoken sentence.");
    expect(body.messages[1].content).toContain('Transcribed Text: "hello this is transcription"');
  });

  it("throws transcription error immediately when OpenRouter Whisper transcription fails", async () => {
    process.env.OPENROUTER_API_KEY = "or-test-key";
    const googleError = new Error("Google failed");
    mockGenerateContent.mockRejectedValue(googleError);

    const audioPrompt = [
      {
        inlineData: {
          mimeType: "audio/wav",
          data: "base64audio",
        },
      },
      "Test fallback.",
    ];

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: async () => "Whisper overloaded",
    });

    await expect(
      generateContentWithFallback("test-key", "gemini-helium", audioPrompt)
    ).rejects.toThrow("OpenRouter Transcription API responded with status 500: Whisper overloaded");
  });

  it("stops immediately without calling Gemini or OpenRouter when abortSignal is already aborted", async () => {
    process.env.OPENROUTER_API_KEY = "or-test-key";
    const controller = new AbortController();
    controller.abort(new DOMException("Timed out", "AbortError"));

    await expect(
      generateContentWithFallback("test-key", "gemini-helium", "Hello", {
        abortSignal: controller.signal,
      })
    ).rejects.toThrow();

    expect(mockGenerateContent).not.toHaveBeenCalled();
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("stops immediately without cascading to fallback Gemini models or OpenRouter when aborted mid-flight", async () => {
    process.env.OPENROUTER_API_KEY = "or-test-key";
    const controller = new AbortController();

    mockGenerateContent.mockImplementationOnce(async () => {
      controller.abort(new DOMException("Aborted mid-flight", "AbortError"));
      throw new DOMException("Aborted mid-flight", "AbortError");
    });

    await expect(
      generateContentWithFallback("test-key", "gemini-helium", "Hello", {
        abortSignal: controller.signal,
      })
    ).rejects.toThrow();

    expect(mockGenerateContent).toHaveBeenCalledTimes(1);
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("cascades across all 6 LLM providers in priority order (Gemini -> Cerebras -> Groq -> Mistral -> Cloudflare -> OpenRouter)", async () => {
    process.env.CEREBRAS_API_KEY = "cer-key";
    process.env.GROQ_API_KEY = "groq-key";
    process.env.MISTRAL_API_KEY = "mis-key";
    process.env.CLOUDFLARE_ACCOUNT_ID = "cf-acct";
    process.env.CLOUDFLARE_API_TOKEN = "cf-tok";
    process.env.OPENROUTER_API_KEY = "or-key";

    const fail429 = Object.assign(new Error("Quota"), { status: 429 });
    mockGenerateContent.mockRejectedValue(fail429);

    mockFetch
      // Cerebras smart (2 models) fail
      .mockResolvedValueOnce({ ok: false, status: 429, text: async () => "rate" })
      .mockResolvedValueOnce({ ok: false, status: 429, text: async () => "rate" })
      // Groq smart (3 models) fail
      .mockResolvedValueOnce({ ok: false, status: 429, text: async () => "rate" })
      .mockResolvedValueOnce({ ok: false, status: 413, text: async () => "too large" })
      .mockResolvedValueOnce({ ok: false, status: 429, text: async () => "rate" })
      // Mistral smart (2 models) fail
      .mockResolvedValueOnce({ ok: false, status: 429, text: async () => "rate" })
      .mockResolvedValueOnce({ ok: false, status: 429, text: async () => "rate" })
      // Cloudflare LLM (2 smart models) fail
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "busy" })
      .mockResolvedValueOnce({ ok: false, status: 503, text: async () => "busy" })
      // OpenRouter succeeds
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          model: "google/gemma-4-31b-it:free",
          choices: [{ message: { content: "OpenRouter rescued" } }],
        }),
      });

    const result = await generateContentWithFallback(
      "gem-key",
      "gemini-helium",
      "Hello",
      { tier: "smart", responseMimeType: "application/json" }
    );

    expect(result).toEqual({ text: "OpenRouter rescued" });
    expect(mockFetch.mock.calls.map((c) => String(c[0]))).toEqual([
      "https://api.cerebras.ai/v1/chat/completions",
      "https://api.cerebras.ai/v1/chat/completions",
      "https://api.groq.com/openai/v1/chat/completions",
      "https://api.groq.com/openai/v1/chat/completions",
      "https://api.groq.com/openai/v1/chat/completions",
      "https://api.mistral.ai/v1/chat/completions",
      "https://api.mistral.ai/v1/chat/completions",
      "https://api.cloudflare.com/client/v4/accounts/cf-acct/ai/v1/chat/completions",
      "https://api.cloudflare.com/client/v4/accounts/cf-acct/ai/v1/chat/completions",
      "https://openrouter.ai/api/v1/chat/completions",
    ]);
  });

  it("succeeds with Cerebras even when GEMINI_API_KEY is empty", async () => {
    process.env.CEREBRAS_API_KEY = "cer-key";
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        model: "qwen-3.8-27b",
        choices: [{ message: { content: '{"explanation":"Works"}' } }],
      }),
    });

    const result = await generateContentWithFallback(
      "",
      "gemini-3.5-flash-lite",
      "Explain",
      { tier: "light", responseMimeType: "application/json" }
    );

    expect(result).toEqual({ text: '{"explanation":"Works"}' });
    expect(mockGenerateContent).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body.model).toBe("qwen-3.8-27b");
  });

  it("skips cooled-down Cerebras provider on subsequent requests and routes directly to Groq", async () => {
    process.env.CEREBRAS_API_KEY = "cer-key";
    process.env.GROQ_API_KEY = "groq-key";

    mockFetch
      .mockResolvedValueOnce({ ok: false, status: 401, text: async () => "invalid key" })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          model: "qwen/qwen3.8-27b",
          choices: [{ message: { content: "Groq first" } }],
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          model: "qwen/qwen3.8-27b",
          choices: [{ message: { content: "Groq second" } }],
        }),
      });

    const first = await generateContentWithFallback("", "gemini-3.5-flash-lite", "One", {
      tier: "light",
    });
    const second = await generateContentWithFallback("", "gemini-3.5-flash-lite", "Two", {
      tier: "light",
    });

    expect(first).toEqual({ text: "Groq first" });
    expect(second).toEqual({ text: "Groq second" });
    expect(mockFetch.mock.calls.map((c) => String(c[0]))).toEqual([
      "https://api.cerebras.ai/v1/chat/completions",
      "https://api.groq.com/openai/v1/chat/completions",
      "https://api.groq.com/openai/v1/chat/completions",
    ]);
  });

  it("uses Groq Whisper STT before OpenRouter Whisper when Gemini fails on an audio prompt", async () => {
    process.env.GROQ_API_KEY = "groq-key";
    process.env.OPENROUTER_API_KEY = "or-key";
    mockGenerateContent.mockRejectedValue(new Error("Google failed"));

    const audioPrompt = [
      {
        inlineData: {
          mimeType: "audio/webm",
          data: "SGVsbG8=",
        },
      },
      "Grade speaking.",
    ];

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ text: "spoken via groq whisper" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          model: "openai/gpt-oss-120b",
          choices: [{ message: { content: "Graded by Groq" } }],
        }),
      });

    const result = await generateContentWithFallback("gem-key", "gemini-helium", audioPrompt);

    expect(result).toEqual({ text: "Graded by Groq" });
    expect(mockFetch.mock.calls[0][0]).toBe("https://api.groq.com/openai/v1/audio/transcriptions");
    expect(mockFetch.mock.calls[1][0]).toBe("https://api.groq.com/openai/v1/chat/completions");
    const chatBody = JSON.parse(mockFetch.mock.calls[1][1].body);
    expect(chatBody.messages[1].content).toContain("spoken via groq whisper");
  });
});
