import { describe, expect, it, vi } from "vitest";
import { unstable_cache } from "next/cache";
import { migrationDatabaseUrl, runtimeDatabaseUrl } from "@/lib/database-url";
import { pronounce } from "@/lib/common-pronunciation";
import { synthesizeSpeechWithFallback } from "@/lib/tts-orchestrator";

vi.mock("next/cache", () => ({ unstable_cache: vi.fn((fn: unknown) => fn) }));
vi.mock("@/lib/tts-orchestrator", () => ({ synthesizeSpeechWithFallback: vi.fn() }));

describe("database targets", () => {
  const direct = "postgresql://ep-test-123.us-east-1.aws.neon.tech/app?sslmode=require";
  const pooled = direct.replace("123.", "123-pooler.");
  it("shares app connections but migrates on the same direct endpoint", () => {
    expect(runtimeDatabaseUrl(direct)).toBe(pooled);
    expect(runtimeDatabaseUrl(pooled)).toBe(pooled);
    expect(migrationDatabaseUrl(pooled, direct.replace("test", "other"))).toBe(direct);
    expect(migrationDatabaseUrl(pooled, direct)).toBe(direct);
  });
  it("never replaces a local database with a hosted direct URL", () => {
    const local = "postgresql://127.0.0.1:56295/postgres";
    expect(runtimeDatabaseUrl(local)).toBe(local);
    expect(migrationDatabaseUrl(local, direct)).toBe(local);
  });
});

describe("common pronunciations", () => {
  const input = { text: "agree", voiceGender: "male", lang: "en-US" } as const;
  const audio = { audioDataUrl: "data:audio/mp3;base64,YQ==", provider: "mock",
    model: "test", voice: "male", accent: "en-US" } as const;
  it("shares pending pronunciation only for the same public word, accent and voice", async () => {
    vi.mocked(synthesizeSpeechWithFallback).mockResolvedValue(audio);
    await Promise.all([pronounce(input, "listener1"), pronounce(input, "listener2"),
      pronounce({ ...input, lang: "en-GB" }, "listener1"),
      pronounce({ ...input, voiceGender: "female" }, "listener1")]);
    expect(synthesizeSpeechWithFallback).toHaveBeenCalledTimes(3);
  });
  it("keeps personal text out of the shared queue", async () => {
    vi.mocked(synthesizeSpeechWithFallback).mockResolvedValue(audio);
    const privateText = { ...input, text: "A learner's private note" };
    await Promise.all([pronounce(privateText, "listener1"), pronounce(privateText, "listener2")]);
    expect(synthesizeSpeechWithFallback).toHaveBeenCalledTimes(2);
  });
  it("serves cached public audio after the cap but blocks new synthesis", async () => {
    vi.stubEnv("API_DAILY_TTS_TOTAL", "0");
    vi.mocked(unstable_cache).mockReturnValueOnce(async () => audio);
    await expect(pronounce(input, "limited")).resolves.toEqual(audio);
    await expect(pronounce(input, "limited")).rejects.toMatchObject({ reason: "limited" });
    expect(synthesizeSpeechWithFallback).not.toHaveBeenCalled();
  });
  it("releases the pending slot after an upstream failure", async () => {
    vi.mocked(synthesizeSpeechWithFallback).mockRejectedValueOnce(new Error("busy")).mockResolvedValueOnce(audio);
    await expect(pronounce(input, "listener1")).rejects.toThrow("busy");
    await expect(pronounce(input, "listener1")).resolves.toEqual(audio);
  });
});
