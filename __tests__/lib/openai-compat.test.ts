import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  callOpenAiCompatibleChat,
  transcribeAudioWithGroq,
} from "@/lib/openai-compat";

const mockFetch = vi.fn();

describe("openai-compat", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    vi.clearAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("sends response_format json_object when responseMimeType is application/json", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        model: "gpt-oss-120b",
        choices: [{ message: { content: '{"ok":true}' } }],
      }),
    });

    const result = await callOpenAiCompatibleChat({
      providerName: "Cerebras",
      baseUrl: "https://api.cerebras.ai/v1/chat/completions",
      apiKey: "cer-key",
      model: "gpt-oss-120b",
      prompt: "Return json",
      responseMimeType: "application/json",
    });

    expect(result).toEqual({ text: '{"ok":true}', model: "gpt-oss-120b" });
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://api.cerebras.ai/v1/chat/completions");
    const parsedBody = JSON.parse(init.body);
    expect(parsedBody.response_format).toEqual({ type: "json_object" });
    expect(parsedBody.messages[1]).toEqual({ role: "user", content: "Return json" });
  });

  it("attaches HTTP status on non-OK responses so circuit breaker can classify errors", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 413,
      text: async () => "Request entity too large",
    });

    await expect(
      callOpenAiCompatibleChat({
        providerName: "Groq",
        baseUrl: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: "groq-key",
        model: "llama-3.3-70b-versatile",
        prompt: "Long prompt",
      })
    ).rejects.toMatchObject({
      status: 413,
      message: expect.stringContaining("Groq API responded with status 413"),
    });
  });

  it("rejects empty completions content", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ choices: [{ message: { content: "" } }] }),
    });

    await expect(
      callOpenAiCompatibleChat({
        providerName: "Mistral",
        baseUrl: "https://api.mistral.ai/v1/chat/completions",
        apiKey: "mis-key",
        model: "mistral-small-latest",
        prompt: "Hello",
      })
    ).rejects.toThrow("Mistral returned empty completions content");
  });

  it("transcribes spoken audio using Groq whisper-large-v3-turbo", async () => {
    process.env.GROQ_API_KEY = "groq-key";
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ text: "spoken sentence" }),
    });

    const transcript = await transcribeAudioWithGroq(
      "SGVsbG8=",
      "webm",
      "audio/webm"
    );

    expect(transcript).toBe("spoken sentence");
    const [url, init] = mockFetch.mock.calls[0];
    expect(url).toBe("https://api.groq.com/openai/v1/audio/transcriptions");
    expect((init.body as FormData).get("model")).toBe("whisper-large-v3-turbo");
  });
});
