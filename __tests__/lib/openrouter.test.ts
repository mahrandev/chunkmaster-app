import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  OPENROUTER_FREE_MODELS,
  OPENROUTER_JSON_FREE_MODELS,
  OPENROUTER_AUTO_FREE_MODEL,
  OPENROUTER_PROMPT_JSON_FREE_MODELS,
  buildOpenRouterBatches,
  generateContentWithOpenRouter,
} from "@/lib/openrouter";

const mockFetch = vi.fn();

describe("OpenRouter Failover & Batch Routing", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    vi.clearAllMocks();
    process.env = { ...originalEnv, OPENROUTER_API_KEY: "or-test-key" };
    delete process.env.OPENROUTER_MODEL;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("includes only live verified :free models and excludes removed legacy models", () => {
    const removedModels = [
      "qwen/qwen3-coder:free",
      "meta-llama/llama-3.3-70b-instruct:free",
      "nvidia/nemotron-3-super-120b-a12b:free",
      "meta-llama/llama-3.2-3b-instruct:free",
    ];

    for (const removed of removedModels) {
      expect(OPENROUTER_FREE_MODELS).not.toContain(removed);
    }

    expect(OPENROUTER_FREE_MODELS).toEqual([
      "google/gemma-4-31b-it:free",
      "nvidia/nemotron-3.5-super-vl:free",
      "z-ai/glm-5.3:free",
      "prime-intellect/intellect-4:free",
      "particle-ai/particle-1:free",
      "google/gemma-4-26b-a4b-it:free",
      "openrouter/free",
      "nvidia/nemotron-3-ultra-550b-a55b:free",
      "nvidia/nemotron-3.5-lightning:free",
    ]);
  });

  it("prepends custom OPENROUTER_MODEL without duplicates and preserves openrouter/free", () => {
    const defaultBatches = buildOpenRouterBatches("openrouter/free");
    expect(defaultBatches).toEqual([
      {
        models: [...OPENROUTER_JSON_FREE_MODELS.slice(0, 3)],
        supportsJsonMode: true,
      },
      {
        models: [...OPENROUTER_JSON_FREE_MODELS.slice(3, 6)],
        supportsJsonMode: true,
      },
      {
        models: [OPENROUTER_AUTO_FREE_MODEL],
        supportsJsonMode: true,
      },
      {
        models: [...OPENROUTER_PROMPT_JSON_FREE_MODELS],
        supportsJsonMode: false,
      },
    ]);

    const customBatches = buildOpenRouterBatches("google/gemma-4-31b-it:free");
    expect(customBatches[0].models).toEqual([
      ...OPENROUTER_JSON_FREE_MODELS.slice(0, 3),
    ]);
    expect(customBatches[1].models).toEqual([
      ...OPENROUTER_JSON_FREE_MODELS.slice(3, 6),
    ]);

    const newCustomBatches = buildOpenRouterBatches("custom/new-model:free");
    expect(newCustomBatches[0]).toEqual({
      models: [
        "custom/new-model:free",
        "google/gemma-4-31b-it:free",
        "nvidia/nemotron-3.5-super-vl:free",
      ],
      supportsJsonMode: true,
    });
    expect(newCustomBatches[1]).toEqual({
      models: [
        "z-ai/glm-5.3:free",
        "prime-intellect/intellect-4:free",
        "particle-ai/particle-1:free",
      ],
      supportsJsonMode: true,
    });
    expect(newCustomBatches[2]).toEqual({
      models: ["google/gemma-4-26b-a4b-it:free"],
      supportsJsonMode: true,
    });
    expect(newCustomBatches[3]).toEqual({
      models: ["openrouter/free"],
      supportsJsonMode: true,
    });
  });

  it("sends response_format for Batches 1-3 (including openrouter/free) and omits it for Batch 4 prompt-JSON models", async () => {
    process.env.OPENROUTER_MODEL = "openrouter/free";

    mockFetch
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        text: async () => "Batch 1 rate limited",
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 429,
        text: async () => "Batch 2 rate limited",
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        text: async () => "openrouter/free unavailable",
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          model: "nvidia/nemotron-3-ultra-550b-a55b:free",
          choices: [{ message: { content: '{"ok":true}' } }],
        }),
      });

    const result = await generateContentWithOpenRouter("Return JSON", {
      responseMimeType: "application/json",
    });

    expect(result).toEqual({ text: '{"ok":true}' });
    expect(mockFetch).toHaveBeenCalledTimes(4);

    const body1 = JSON.parse(mockFetch.mock.calls[0][1].body);
    expect(body1.models).toEqual([...OPENROUTER_JSON_FREE_MODELS.slice(0, 3)]);
    expect(body1.response_format).toEqual({ type: "json_object" });

    const body2 = JSON.parse(mockFetch.mock.calls[1][1].body);
    expect(body2.models).toEqual([...OPENROUTER_JSON_FREE_MODELS.slice(3, 6)]);
    expect(body2.response_format).toEqual({ type: "json_object" });

    const body3 = JSON.parse(mockFetch.mock.calls[2][1].body);
    expect(body3.models).toEqual(["openrouter/free"]);
    expect(body3.response_format).toEqual({ type: "json_object" });

    const body4 = JSON.parse(mockFetch.mock.calls[3][1].body);
    expect(body4.models).toEqual([...OPENROUTER_PROMPT_JSON_FREE_MODELS]);
    expect(body4.response_format).toBeUndefined();
  });
});
