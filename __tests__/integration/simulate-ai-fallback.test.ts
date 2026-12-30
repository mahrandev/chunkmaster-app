import { describe, it, expect, vi, beforeEach, afterEach, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { POST as explainPost } from "@/app/api/ai/explain/route";
import { POST as generatePost } from "@/app/api/ai/generate/route";
import { POST as translatePost } from "@/app/api/ai/translate/route";

import { prisma } from "@/lib/prisma";

// We will mock @google/genai to fail, forcing fallback to OpenRouter
const mockGenerateContent = vi.fn();
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: mockGenerateContent };
  },
}));

// Mock Auth
vi.mock("@/lib/auth", () => ({
  auth: async () => ({
    user: { id: "test-user-id" },
  }),
}));

const mockFetch = vi.fn();
const originalEnv = {
  GEMINI_API_KEY: process.env.GEMINI_API_KEY,
  OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
  OPENROUTER_MODEL: process.env.OPENROUTER_MODEL,
};

describe("End-to-End AI Fallback Key Normalization", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", mockFetch);
    vi.clearAllMocks();
    mockGenerateContent.mockRejectedValue(new Error("Gemini primary and lite models failed."));
    process.env.GEMINI_API_KEY = "test-key";
    process.env.OPENROUTER_API_KEY = "or-test-key";
    delete process.env.OPENROUTER_MODEL;
  });

  afterEach(() => {
    if (originalEnv.GEMINI_API_KEY === undefined) {
      delete process.env.GEMINI_API_KEY;
    } else {
      process.env.GEMINI_API_KEY = originalEnv.GEMINI_API_KEY;
    }
    if (originalEnv.OPENROUTER_API_KEY === undefined) {
      delete process.env.OPENROUTER_API_KEY;
    } else {
      process.env.OPENROUTER_API_KEY = originalEnv.OPENROUTER_API_KEY;
    }
    if (originalEnv.OPENROUTER_MODEL === undefined) {
      delete process.env.OPENROUTER_MODEL;
    } else {
      process.env.OPENROUTER_MODEL = originalEnv.OPENROUTER_MODEL;
    }
  });

  afterAll(async () => {
    // Clean up database entries created with chunk "run" during the tests
    await prisma.aiExplanation.deleteMany({
      where: { chunk: "run" }
    });
    // System AI cache user ID is "system-ai-cache"
    await prisma.card.deleteMany({
      where: { chunk: "run", userId: "system-ai-cache" }
    });
  });


  it("handles alternative 'content' key in Explain API", async () => {
    // OpenRouter returns a JSON object with 'content' instead of 'explanation'
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              content: "This is a detailed explanation from a fallback model."
            })
          }
        }]
      })
    });

    const req = new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: "run", domain: "business" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await explainPost(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.explanation).toBe("This is a detailed explanation from a fallback model.");
  });

  it("handles alternative 'definition' and 'sentence' keys in Generate API", async () => {
    // OpenRouter returns a JSON object with alternate keys
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              definition: "To change location rapidly",
              phonetic: "/rʌn/",
              sentence: "I run in the park.",
              type: "Verb",
              mnemonic: "Think of fast legs."
            })
          }
        }]
      })
    });

    const req = new NextRequest("http://localhost:3000/api/ai/generate", {
      method: "POST",
      body: JSON.stringify({ chunk: "run" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await generatePost(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.meaning).toBe("To change location rapidly");
    expect(data.ipa).toBe("/rʌn/");
    expect(data.example).toBe("I run in the park.");
    expect(data.wordType).toBe("Verb");
    expect(data.conclusions).toBe("Think of fast legs.");
  });

  it("handles alternative 'translation_ar' and 'definition' keys in Translate API", async () => {
    // OpenRouter returns translation details with alternate keys
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        choices: [{
          message: {
            content: JSON.stringify({
              translation_ar: "يجري",
              definition: "To move fast by foot",
              pronunciation: "/rʌn/",
              partOfSpeech: "Verb",
              sentence: "She can run fast."
            })
          }
        }]
      })
    });

    const req = new NextRequest("http://localhost:3000/api/ai/translate", {
      method: "POST",
      body: JSON.stringify({ chunk: "run" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await translatePost(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.translationAr).toBe("يجري");
    expect(data.meaning).toBe("To move fast by foot");
    expect(data.ipa).toBe("/rʌn/");
    expect(data.wordType).toBe("Verb");
    expect(data.example).toBe("She can run fast.");
  });
});
