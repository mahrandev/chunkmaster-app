import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

import { POST } from "@/app/api/ai/translate/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";
import { withEnvOverride } from "../helpers/env";

// Top-level mock hoisted by Vitest
const mockGenerateContent = vi.fn();
vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent: mockGenerateContent };
  },
}));

const TEST_USER_ID = randomUUID();

beforeAll(async () => {
  await createTestUser(TEST_USER_ID);
});

afterAll(async () => {
  await cleanupTestData(TEST_USER_ID);
  // Clean up any test explanation records
  await testPrisma.aiExplanation.deleteMany({
    where: { action: "translation_ar" }
  });
});

describe("POST /api/ai/translate", () => {
  it("returns 401 when user is unauthenticated", async () => {
    mockUnauthenticated();

    const req = new NextRequest("http://localhost:3000/api/ai/translate", {
      method: "POST",
      body: JSON.stringify({ chunk: "book" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.error).toBe("Unauthorized");
  });

  it("returns 400 when chunk is missing", async () => {
    mockSession(TEST_USER_ID);

    const req = new NextRequest("http://localhost:3000/api/ai/translate", {
      method: "POST",
      body: JSON.stringify({}), // empty body
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns cached details from database if same chunk exists (Cache Hit)", async () => {
    mockSession(TEST_USER_ID);

    // Seed test cache
    await testPrisma.aiExplanation.create({
      data: {
        chunk: "explore",
        action: "translation_ar",
        response: JSON.stringify({
          translationAr: "يستكشف",
          meaning: "To travel through an unfamiliar area in order to learn about it",
          ipa: "/ɪkˈsplɔːr/",
          wordType: "Verb",
          example: "We want to explore the cave.",
        }),
      },
    });

    const req = new NextRequest("http://localhost:3000/api/ai/translate", {
      method: "POST",
      body: JSON.stringify({ chunk: "explore" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.translationAr).toBe("يستكشف");
    expect(data.wordType).toBe("Verb");

    // Clean up
    await testPrisma.aiExplanation.deleteMany({
      where: { chunk: "explore", action: "translation_ar" }
    });
  });

  it("sanitizes mixed Latin/Arabic translations in cache hits and repairs the cached row", async () => {
    mockSession(TEST_USER_ID);

    await testPrisma.aiExplanation.create({
      data: {
        chunk: "ain't-legacy",
        action: "translation_ar",
        response: JSON.stringify({
          translationAr:
            "لَيْسَ (اختصار عامي لـ am not, is not, are not, has not, have not)",
          meaning:
            "A colloquial contraction for am not, is not, are not, has not, or have not.",
          ipa: "/eɪnt/",
          wordType: "Verb",
          example: "I ain't going to the party tonight.",
        }),
      },
    });

    const req = new NextRequest("http://localhost:3000/api/ai/translate", {
      method: "POST",
      body: JSON.stringify({ chunk: "ain't-legacy" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.translationAr).toBe("لَيْسَ");
    expect(data.translationAr).not.toMatch(/[A-Za-z]/);

    const repaired = await testPrisma.aiExplanation.findUnique({
      where: {
        chunk_action: { chunk: "ain't-legacy", action: "translation_ar" },
      },
    });
    expect(JSON.parse(repaired?.response ?? "{}").translationAr).toBe("لَيْسَ");

    await testPrisma.aiExplanation.deleteMany({
      where: { chunk: "ain't-legacy", action: "translation_ar" },
    });
  });

  it("normalizes chunk before cache checks (case-insensitive & trim spaces)", async () => {
    mockSession(TEST_USER_ID);

    await testPrisma.aiExplanation.create({
      data: {
        chunk: "learn",
        action: "translation_ar",
        response: JSON.stringify({
          translationAr: "يتعلم",
          meaning: "Gain knowledge of or skill in by study",
          ipa: "/lɜːrn/",
          wordType: "Verb",
          example: "Learn English with fun.",
        }),
      },
    });

    const req = new NextRequest("http://localhost:3000/api/ai/translate", {
      method: "POST",
      body: JSON.stringify({ chunk: "  LEARN   " }), // capital letters and trailing spaces
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.translationAr).toBe("يتعلم");

    // Clean up
    await testPrisma.aiExplanation.deleteMany({
      where: { chunk: "learn", action: "translation_ar" }
    });
  });

  it("does not block cached translations after repeated lookups", async () => {
    const repeatedLookupUserId = `repeated-translate-${randomUUID()}`;
    await testPrisma.user.create({
      data: { id: repeatedLookupUserId, email: `${repeatedLookupUserId}@test.invalid`, name: "Repeated Lookup Test" }
    });
    mockSession(repeatedLookupUserId);

    // Seed cached entries so repeated lookups stay off the AI provider.
    const suffix = randomUUID().slice(0, 8);
    const overflowWord = `overflow-${suffix}`;
    const words = [...Array.from({ length: 20 }, (_, i) => `testword${i}-${suffix}`), overflowWord];
    for (const word of words) {
      await testPrisma.aiExplanation.create({
        data: {
          chunk: word,
          action: "translation_ar",
          response: JSON.stringify({ translationAr: word, meaning: word, ipa: "", wordType: "N/A", example: word }),
        },
      });
    }

    // Send 20 requests (all cache hits).
    for (const word of words.slice(0, 20)) {
      const req = new NextRequest("http://localhost:3000/api/ai/translate", {
        method: "POST",
        body: JSON.stringify({ chunk: word }),
        headers: { "Content-Type": "application/json" },
      });
      await POST(req);
    }

    // 21st cached lookup should still succeed; route-level rate limiting is removed.
    const req = new NextRequest("http://localhost:3000/api/ai/translate", {
      method: "POST",
      body: JSON.stringify({ chunk: overflowWord }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.translationAr).toBe(overflowWord);

    // Clean up
    await testPrisma.aiExplanation.deleteMany({ where: { chunk: { in: words } } });
    await testPrisma.user.delete({ where: { id: repeatedLookupUserId } });
  });

  it("does not fail closed in production when Redis rate-limit env vars are missing", async () => {
    const redisMissingUserId = `redis-missing-translate-${randomUUID()}`;
    await testPrisma.user.create({
      data: { id: redisMissingUserId, email: `${redisMissingUserId}@test.invalid`, name: "Redis Missing Test" }
    });
    mockSession(redisMissingUserId);

    const cachedChunk = `comfortable-${randomUUID().slice(0, 8)}`;

    await testPrisma.aiExplanation.create({
      data: {
        chunk: cachedChunk,
        action: "translation_ar",
        response: JSON.stringify({
          translationAr: "مريح",
          meaning: "Giving physical ease and relaxation.",
          ipa: "/ˈkʌmftəbəl/",
          wordType: "Adjective",
          example: "This chair is comfortable.",
        }),
      },
    });

    await withEnvOverride({
      NODE_ENV: "production",
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
    }, async () => {
      const req = new NextRequest("http://localhost:3000/api/ai/translate", {
        method: "POST",
        body: JSON.stringify({ chunk: cachedChunk }),
        headers: { "Content-Type": "application/json" },
      });
      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.translationAr).toBe("مريح");
    });

    await testPrisma.aiExplanation.deleteMany({
      where: { chunk: cachedChunk, action: "translation_ar" }
    });
    await testPrisma.user.delete({ where: { id: redisMissingUserId } });
  });

  it("returns 502 with a clear human-readable error when AI and all fallbacks fail (cache miss)", async () => {
    mockSession(TEST_USER_ID);

    const originalKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "fake-key-for-test";
    mockGenerateContent.mockRejectedValue(Object.assign(new Error("Model overloaded"), { status: 503 }));
    const originalOrKey = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    const req = new NextRequest("http://localhost:3000/api/ai/translate", {
      method: "POST",
      body: JSON.stringify({ chunk: "absolutely-nonexistent-phrase-xyz-abc-999" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(502);
    expect(data.error).toBeTruthy();
    expect(data.error).not.toContain("at Object.");
    expect(data.error).not.toContain("node_modules");

    process.env.GEMINI_API_KEY = originalKey;
    if (originalOrKey) process.env.OPENROUTER_API_KEY = originalOrKey;
    mockGenerateContent.mockReset();
  });
});
