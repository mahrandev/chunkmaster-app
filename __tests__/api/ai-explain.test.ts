import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

import { POST } from "@/app/api/ai/explain/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";

// Top-level mock: hoisted by Vitest so it applies before any imports resolve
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
});

describe("POST /api/ai/explain", () => {
  it("returns 401 when user is unauthenticated", async () => {
    mockUnauthenticated();

    const req = new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: "apple", domain: "legal" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("returns 400 when chunk or domain is missing", async () => {
    mockSession(TEST_USER_ID);

    const req = new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: "apple" }), // missing domain
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 when domain is custom or invalid", async () => {
    mockSession(TEST_USER_ID);

    const req = new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: "apple", domain: "custom" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns cached details from database if same chunk & domain exists (Zero-Cost Cache)", async () => {
    mockSession(TEST_USER_ID);

    // Create a cached entry directly in the test database
    await testPrisma.aiExplanation.create({
      data: {
        chunk: "banana",
        action: "domain:legal",
        response: "Banana legal context description",
      },
    });

    const req = new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: "banana", domain: "legal" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.explanation).toBe("Banana legal context description");

    // Clean up
    await testPrisma.aiExplanation.deleteMany({
      where: { chunk: "banana", action: "domain:legal" },
    });
  });

  it("normalizes chunks correctly so uppercase and whitespace variations hit the same cache", async () => {
    mockSession(TEST_USER_ID);

    // Cache the normalized lowercase entry
    await testPrisma.aiExplanation.create({
      data: {
        chunk: "orange",
        action: "domain:accounting_finance",
        response: "Orange finance details",
      },
    });

    // Query with uppercase and trailing spaces: "  ORANGE "
    const req = new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: "  ORANGE ", domain: "accounting_finance" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.explanation).toBe("Orange finance details");

    // Clean up
    await testPrisma.aiExplanation.deleteMany({
      where: { chunk: "orange" },
    });
  });

  it("does not block repeated cached explanations", async () => {
    const repeatedLookupUserId = `repeated-explain-${randomUUID()}`;
    await testPrisma.user.create({
      data: { id: repeatedLookupUserId, email: `${repeatedLookupUserId}@test.invalid`, name: "Repeated Lookup Test" },
    });
    mockSession(repeatedLookupUserId);

    // Seed cached entries so repeated requests hit cache and stay off the AI provider.
    const suffix = randomUUID().slice(0, 8);
    const words = ["apple", "mango", "grape", "peach", "lemon", "orange"].map(
      (word) => `${word}-${suffix}`
    );
    const finalWord = words[5];
    for (const word of words) {
      await testPrisma.aiExplanation.create({
        data: { chunk: word, action: "domain:business", response: `${word} explanation` },
      });
    }

    // First 5 requests all hit cache.
    for (const word of words.slice(0, 5)) {
      const req = new NextRequest("http://localhost:3000/api/ai/explain", {
        method: "POST",
        body: JSON.stringify({ chunk: word, domain: "business" }),
        headers: { "Content-Type": "application/json" },
      });
      await POST(req);
    }

    // 6th cached request should still succeed; route-level rate limiting is removed.
    const req = new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: finalWord, domain: "business" }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.explanation).toBe(`${finalWord} explanation`);

    // Clean up
    await testPrisma.aiExplanation.deleteMany({ where: { chunk: { in: words } } });
    await testPrisma.user.delete({ where: { id: repeatedLookupUserId } });
  });

  it("returns 502 with a clear error message when AI and all fallbacks fail (no cache hit)", async () => {
    mockSession(TEST_USER_ID);

    // Provide a fake key so the route doesn't bail early with 500 (missing key check)
    const originalKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "fake-key-for-test";

    // Force GoogleGenAI to always throw (simulates both primary + lite model failing)
    mockGenerateContent.mockRejectedValue(Object.assign(new Error("Model overloaded"), { status: 503 }));

    // No OpenRouter key configured → cascade stops after Google models fail
    const originalOrKey = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    const req = new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: "nonexistent-word-xyz-abc-999", domain: "business" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    // Should return 502 with a user-friendly error string (not a raw stack trace)
    expect(res.status).toBe(502);
    expect(data.error).toBeTruthy();
    expect(data.error).not.toContain("at Object.");
    expect(data.error).not.toContain("node_modules");

    // Restore env
    process.env.GEMINI_API_KEY = originalKey;
    if (originalOrKey) process.env.OPENROUTER_API_KEY = originalOrKey;
    mockGenerateContent.mockReset();
  });
});
