import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readApiJson, rejectUnsafeWrite } from "@/lib/api-write";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/auth", () => ({
  auth: async () => null,
  handlers: {
    GET: async () => new Response(null, { status: 204 }),
    POST: async () => new Response(null, { status: 204 }),
  },
}));

const base = resolve("src/app/api");
const paths = readdirSync(base, { recursive: true, encoding: "utf8" })
  .map(file => file.replaceAll("\\", "/"))
  .filter(file => file.endsWith("/route.ts"))
  .map(file => file.slice(0, -9));
const catalog = new Set(["books", "books/[id]", "career/search", "dictionary/search", "vocabulary/search"]);
const origin = "https://learn.example";
const context = { params: Promise.resolve({ id: "unknown" }) };

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("DISCORD_MODE", "");
  vi.stubEnv("DISCORD_INTERNAL_SECRET", "");
  vi.stubEnv("CRON_SECRET", "local-test-only");
});
afterEach(() => vi.unstubAllEnvs());

function request(path: string, method: string, source = origin) {
  return new NextRequest(origin + "/api/" + path, {
    method,
    headers: { host: "learn.example", origin: source },
  });
}

function anonymousStatus(path: string) {
  if (path.startsWith("auth/")) return 204; // Auth.js boundary stub
  if (path.startsWith("discord/")) return path === "discord/club" ? 200 : 404;
  if (path === "feedback" || path === "tests/placement/submit") return 400;
  if (path === "books/[id]") return 404;
  if (catalog.has(path) || path === "tests/placement") return 200;
  return 401;
}

describe("API access policy", () => {
  it.each(paths)("/api/%s enforces the anonymous and browser-write contracts", async path => {
    const handlers = await import(pathToFileURL(resolve(base, path, "route.ts")).href);
    const methods = Object.keys(handlers).filter(key => /^[A-Z]+$/.test(key));
    expect(methods.length).toBeGreaterThan(0);
    for (const method of methods) {
      const res: Response = await handlers[method](request(path, method), context);
      expect(res.status, method + " " + path).toBe(anonymousStatus(path));
      if (path === "discord/club") expect(await res.json()).toBeNull();
      if (!catalog.has(path)) expect(res.headers.get("cache-control") ?? "").not.toContain("public");
      if (method === "GET" || /^(auth|discord)\//.test(path)) continue;
      const denied = await handlers[method](request(path, method, "https://other.example"), context);
      expect(denied.status, method + " " + path).toBe(403);
    }
  }, 20000);

  it("returns only question prompts and choices to a guest starting placement", async () => {
    const { GET } = await import("@/app/api/tests/placement/route");
    const res = await GET(request("tests/placement?start=1", "GET"));
    const body = await res.json();
    expect(body.isGuest).toBe(true);
    expect(body.paper.grammarVocab.length).toBeGreaterThan(0);
    expect(JSON.stringify(body.paper)).not.toMatch(/"(correctIndex|audioScript)"\s*:/);
  });

  it.each([
    { origin: "https://other.example", "x-forwarded-host": "other.example" },
    { origin: "http://learn.example" },
    { origin: "null" },
    { "sec-fetch-site": "cross-site" },
    { cookie: "test=1" },
  ])("rejects untrusted production metadata %o", headers => {
    const req = new Request(origin + "/api/settings", { method: "DELETE", headers: new Headers(Object.entries(headers)) });
    expect(rejectUnsafeWrite(req)?.status).toBe(403);
  });

  it("limits both announced and actual streamed bytes without breaking Unicode", async () => {
    const req = request("tts", "POST");
    req.headers.set("content-length", "32769");
    expect(rejectUnsafeWrite(req)?.status).toBe(413);
    const bytes = new TextEncoder().encode(JSON.stringify({ phrase: "أهلاً" }));
    const stream = new ReadableStream({ start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    } });
    const init = { method: "POST", body: stream, duplex: "half" };
    expect(await readApiJson(new Request(origin + "/api/tts", init))).toEqual({ phrase: "أهلاً" });
    const large = new Request(origin + "/api/tts", { method: "POST", body: JSON.stringify("أ".repeat(17000)) });
    await expect(readApiJson(large)).rejects.toThrow(RangeError);
  });
});
