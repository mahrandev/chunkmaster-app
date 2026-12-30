import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockAuth = vi.fn();
const mockFindUnique = vi.fn();
const mockUpsert = vi.fn();
const mockGenerateContentWithFallback = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => mockAuth(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    aiExplanation: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      upsert: (...args: unknown[]) => mockUpsert(...args),
    },
  },
}));

vi.mock("@/lib/ai-orchestrator", () => ({
  generateContentWithFallback: (...args: unknown[]) => mockGenerateContentWithFallback(...args),
}));

import { POST } from "@/app/api/ai/explain/route";

describe("POST /api/ai/explain (Learn by Specialty)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = "test-gemini-key";
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockFindUnique.mockResolvedValue(null);
    mockUpsert.mockResolvedValue({});
  });

  it("returns 401 when unauthenticated", async () => {
    mockAuth.mockResolvedValue(null);
    const req = new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: "liability", domain: "legal" }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
  });

  it("rejects removed daily_use / custom / unknown domains with 400", async () => {
    for (const payload of [
      { chunk: "agree", action: "daily_use" },
      { chunk: "agree", action: "common_sentences" },
      { chunk: "agree", action: "situations" },
      { chunk: "agree", domain: "custom" },
      { chunk: "agree", domain: "unknown_field" },
    ]) {
      const req = new NextRequest("http://localhost:3000/api/ai/explain", {
        method: "POST",
        body: JSON.stringify(payload),
        headers: { "Content-Type": "application/json" },
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
    }
  });

  it("checks domain cache first and falls back to legacy legal_context cache for legal", async () => {
    mockFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ response: "Legacy cached legal context." });

    const req = new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: "  Breach Of Contract ", domain: "legal" }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.explanation).toBe("Legacy cached legal context.");
    expect(data.domain).toBe("legal");
    expect(mockFindUnique).toHaveBeenNthCalledWith(1, {
      where: { chunk_action: { chunk: "breach of contract", action: "domain:legal" } },
    });
    expect(mockFindUnique).toHaveBeenNthCalledWith(2, {
      where: { chunk_action: { chunk: "breach of contract", action: "legal_context" } },
    });
    expect(mockGenerateContentWithFallback).not.toHaveBeenCalled();
  });

  it("serves existing explanations when new generations have reached their ceiling", async () => {
    vi.stubEnv("API_DAILY_AI_TOTAL", "0");
    const request = () => new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: "reconcile", domain: "accounting_finance" }),
    });
    const blocked = await POST(request());
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBeTruthy();
    mockFindUnique.mockResolvedValueOnce({ response: "Existing explanation" });
    const hit = await POST(request());
    expect(hit.status).toBe(200);
    expect((await hit.json()).explanation).toBe("Existing explanation");
    expect(mockGenerateContentWithFallback).not.toHaveBeenCalled();
  });

  it("caches a new domain explanation when capacity is available", async () => {
    mockGenerateContentWithFallback.mockResolvedValue({
      text: JSON.stringify({
        explanation: "Used in accounting audits.\n- We must **reconcile** the ledger.",
      }),
    });

    const req = new NextRequest("http://localhost:3000/api/ai/explain", {
      method: "POST",
      body: JSON.stringify({ chunk: "reconcile", domain: "accounting_finance" }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.domain).toBe("accounting_finance");
    expect(data.explanation).toContain("reconcile");
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { chunk_action: { chunk: "reconcile", action: "domain:accounting_finance" } },
      })
    );
  });
});
