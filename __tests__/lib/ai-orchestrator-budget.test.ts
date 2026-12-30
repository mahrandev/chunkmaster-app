import { beforeEach, describe, expect, it, vi } from "vitest";
import { resetCircuitBreakerForTests } from "@/lib/ai-circuit-breaker";

const mocks = vi.hoisted(() => ({
  gemini: vi.fn(),
  openAiCompat: vi.fn(),
  openRouter: vi.fn(),
}));

vi.mock("@/lib/gemini", () => ({
  generateContentWithGemini: mocks.gemini,
}));
vi.mock("@/lib/openai-compat", () => ({
  callOpenAiCompatibleChat: mocks.openAiCompat,
  transcribeAudioWithGroq: vi.fn(),
}));
vi.mock("@/lib/openrouter", () => ({
  generateContentWithOpenRouter: mocks.openRouter,
  transcribeAudioWithOpenRouter: vi.fn(),
}));

import {
  AiBudgetExhaustedError,
  generateContentWithFallback,
} from "@/lib/ai-orchestrator";

describe("ai-orchestrator shared budget & fallback", () => {
  beforeEach(() => {
    resetCircuitBreakerForTests();
    vi.clearAllMocks();
    vi.stubEnv("CEREBRAS_API_KEY", "c-key");
    vi.stubEnv("GROQ_API_KEY", "g-key");
    vi.stubEnv("MISTRAL_API_KEY", "m-key");
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "cf-acc");
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "cf-tok");
    vi.stubEnv("OPENROUTER_API_KEY", "or-key");
  });

  it("reserves private plan attempts for different providers", async () => {
    mocks.gemini.mockRejectedValueOnce(new Error("temporarily unavailable"));
    mocks.openAiCompat.mockRejectedValueOnce(new Error("busy")).mockResolvedValueOnce({ text: "plan" });
    const response = await generateContentWithFallback("key", "primary", "survey", {
      strategy: "private-fast-failover", maxAttempts: 3, tier: "smart",
    });
    expect(response.text).toBe("plan");
    expect(mocks.gemini).toHaveBeenCalledTimes(1);
    expect(mocks.openAiCompat.mock.calls.map(([call]) => call.providerName)).toEqual(["Cerebras", "Groq"]);
  });

  it("enforces maxAttempts across all 6 providers combined", async () => {
    mocks.gemini.mockRejectedValue(Object.assign(new Error("429 quota"), { status: 429 }));
    mocks.openAiCompat.mockRejectedValue(Object.assign(new Error("429 rate"), { status: 429 }));
    mocks.openRouter.mockRejectedValue(Object.assign(new Error("503 down"), { status: 503 }));

    await expect(
      generateContentWithFallback("g-api-key", "gemini-helium", "test prompt", {
        tier: "smart",
        maxAttempts: 2,
        totalBudgetMs: 10_000,
      })
    ).rejects.toThrow();

    const totalCalls =
      mocks.gemini.mock.calls.length +
      mocks.openAiCompat.mock.calls.length +
      mocks.openRouter.mock.calls.length;
    expect(totalCalls).toBeLessThanOrEqual(2);
  });

  it("stops immediately when shared totalBudgetMs expires", async () => {
    mocks.gemini.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 150));
      throw Object.assign(new Error("timeout"), { status: 504 });
    });

    await expect(
      generateContentWithFallback("g-api-key", "gemini-helium", "test prompt", {
        tier: "smart",
        maxAttempts: 6,
        totalBudgetMs: 1100,
      })
    ).rejects.toThrow();

    expect(mocks.gemini.mock.calls.length).toBeGreaterThanOrEqual(1);
    expect(mocks.openRouter).not.toHaveBeenCalled();
  });

  it("throws AiBudgetExhaustedError cleanly when budget is already under 1s", async () => {
    await expect(
      generateContentWithFallback("g-api-key", "gemini-helium", "test prompt", {
        tier: "light",
        maxAttempts: 4,
        totalBudgetMs: 200,
      })
    ).rejects.toBeInstanceOf(AiBudgetExhaustedError);
    expect(mocks.gemini).not.toHaveBeenCalled();
  });

  it("falls back cleanly to downstream provider on 429 without exceeding maxAttempts", async () => {
    mocks.gemini.mockRejectedValue(Object.assign(new Error("429"), { status: 429 }));
    mocks.openAiCompat.mockResolvedValue({ model: "gpt-oss-120b", text: '{"ok":true}' });

    const res = await generateContentWithFallback("g-api-key", "gemini-helium", "prompt", {
      tier: "smart",
      maxAttempts: 5,
      totalBudgetMs: 10_000,
    });
    expect(res.text).toBe('{"ok":true}');
  });
});
