import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { randomUUID } from "crypto";
import { NextRequest } from "next/server";

import { POST } from "@/app/api/ai/generate/route";
import { createTestUser, cleanupTestData, testPrisma } from "../helpers/test-prisma";
import { mockSession, mockUnauthenticated } from "../helpers/test-auth";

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
});

describe("POST /api/ai/generate", () => {
  it("returns 401 when user is unauthenticated", async () => {
    mockUnauthenticated();

    const req = new NextRequest("http://localhost:3000/api/ai/generate", {
      method: "POST",
      body: JSON.stringify({ chunk: "pristine" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("returns 400 when chunk is missing or empty", async () => {
    mockSession(TEST_USER_ID);

    const req = new NextRequest("http://localhost:3000/api/ai/generate", {
      method: "POST",
      body: JSON.stringify({}),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns cached details from database if same chunk exists (Zero-Cost Cache)", async () => {
    mockSession(TEST_USER_ID);

    const SYSTEM_USER_ID = "system-ai-cache";

    // Ensure system user exists in test database
    await testPrisma.user.upsert({
      where: { id: SYSTEM_USER_ID },
      update: {},
      create: {
        id: SYSTEM_USER_ID,
        email: "system-ai-cache@chunkmaster.app",
        name: "System AI Cache",
      },
    });

    // Create a card with populated details for the system user
    await testPrisma.card.create({
      data: {
        userId: SYSTEM_USER_ID,
        chunk: "redundant-word",
        meaning: "كلمة مكررة للتحقق",
        ipa: "/rɪˈdʌndənt wɜːd/",
        example: "This is a redundant word for testing.",
        wordType: "Phrase",
        conclusions: "ملاحظة تذكيرية تجريبية",
      },
    });

    const req = new NextRequest("http://localhost:3000/api/ai/generate", {
      method: "POST",
      body: JSON.stringify({ chunk: "redundant-word" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.meaning).toBe("كلمة مكررة للتحقق");
    expect(data.ipa).toBe("/rɪˈdʌndənt wɜːd/");
    expect(data.example).toBe("This is a redundant word for testing.");
    expect(data.wordType).toBe("Phrase");
    expect(data.conclusions).toBe("ملاحظة تذكيرية تجريبية");

    // Clean up
    await testPrisma.card.deleteMany({ where: { userId: SYSTEM_USER_ID } });
  });

  it("does not block repeated cached generations", async () => {
    const repeatedLookupUserId = `repeated-generate-${randomUUID()}`;
    await testPrisma.user.create({
      data: { id: repeatedLookupUserId, email: `${repeatedLookupUserId}@test.invalid`, name: "Repeated Lookup Test" }
    });
    mockSession(repeatedLookupUserId);

    const SYSTEM_USER_ID = "system-ai-cache";
    await testPrisma.user.upsert({
      where: { id: SYSTEM_USER_ID },
      update: {},
      create: { id: SYSTEM_USER_ID, email: "system-ai-cache@chunkmaster.app", name: "System AI Cache" },
    });

    // Seed cached system cards so repeated requests hit cache and stay off the AI provider.
    const suffix = randomUUID().slice(0, 8);
    const jumpWord = `jump-${suffix}`;
    const words = ["cat", "dog", "fly", "run", "sit"].map((word) => `${word}-${suffix}`);
    words.push(jumpWord);
    for (const word of words) {
      await testPrisma.card.create({
        data: {
          userId: SYSTEM_USER_ID,
          chunk: word,
          meaning: `${word} meaning`,
          example: `${word} example`,
          wordType: "N/A",
        },
      });
    }

    for (const word of words.slice(0, 5)) {
      const req = new NextRequest("http://localhost:3000/api/ai/generate", {
        method: "POST",
        body: JSON.stringify({ chunk: word }),
        headers: { "Content-Type": "application/json" },
      });
      await POST(req);
    }

    // 6th cached request should still succeed; route-level rate limiting is removed.
    const req = new NextRequest("http://localhost:3000/api/ai/generate", {
      method: "POST",
      body: JSON.stringify({ chunk: jumpWord }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.meaning).toBe(`${jumpWord} meaning`);

    // Clean up
    await testPrisma.card.deleteMany({ where: { userId: SYSTEM_USER_ID, chunk: { in: words } } });
    await testPrisma.user.delete({ where: { id: repeatedLookupUserId } });
  });

  it("returns 502 with a clear error message when AI and all fallbacks fail (cache miss)", async () => {
    mockSession(TEST_USER_ID);

    const originalKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = "fake-key-for-test";
    mockGenerateContent.mockRejectedValue(Object.assign(new Error("Model overloaded"), { status: 503 }));
    const originalOrKey = process.env.OPENROUTER_API_KEY;
    delete process.env.OPENROUTER_API_KEY;

    const req = new NextRequest("http://localhost:3000/api/ai/generate", {
      method: "POST",
      body: JSON.stringify({ chunk: "absolutely-nonexistent-word-xyz-999" }),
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
