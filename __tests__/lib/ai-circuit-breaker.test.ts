import { describe, it, expect, beforeEach } from "vitest";
import {
  classifyProviderCooldownMs,
  createAttemptSignal,
  isCooledDown,
  isParentAbortError,
  markCooldown,
  resetCircuitBreakerForTests,
} from "@/lib/ai-circuit-breaker";

describe("ai-circuit-breaker", () => {
  beforeEach(() => {
    resetCircuitBreakerForTests();
  });

  it("records cooldowns and expires them once the TTL elapses", () => {
    const start = 1_000_000;
    expect(isCooledDown("groq:llama-3.3-70b-versatile", start)).toBe(false);

    markCooldown("groq:llama-3.3-70b-versatile", 60_000, start);
    expect(isCooledDown("groq:llama-3.3-70b-versatile", start + 30_000)).toBe(true);
    expect(isCooledDown("groq:llama-3.3-70b-versatile", start + 60_000)).toBe(false);
  });

  it("ignores zero or negative cooldown TTLs", () => {
    markCooldown("groq:model", 0, 1000);
    expect(isCooledDown("groq:model", 1000)).toBe(false);
  });

  it("classifies upstream errors into accurate scopes and TTLs", () => {
    expect(
      classifyProviderCooldownMs(Object.assign(new Error("Unauthorized"), { status: 401 }))
    ).toEqual({ ttlMs: 10 * 60_000, scope: "provider" });

    expect(
      classifyProviderCooldownMs(Object.assign(new Error("Payload too large"), { status: 413 }))
    ).toEqual({ ttlMs: 0, scope: "model" });

    expect(
      classifyProviderCooldownMs(Object.assign(new Error("Daily limit reached"), { status: 402 }))
    ).toEqual({ ttlMs: 15 * 60_000, scope: "model" });

    expect(
      classifyProviderCooldownMs(Object.assign(new Error("Rate limit"), { status: 429 }))
    ).toEqual({ ttlMs: 60_000, scope: "model" });

    expect(
      classifyProviderCooldownMs(new DOMException("The operation was aborted due to timeout", "TimeoutError"))
    ).toEqual({ ttlMs: 10_000, scope: "model" });

    expect(
      classifyProviderCooldownMs(Object.assign(new Error("Overloaded"), { status: 503 }))
    ).toEqual({ ttlMs: 30_000, scope: "model" });
  });

  it("distinguishes per-attempt timeout aborts from parent caller aborts", () => {
    const parent = new AbortController();
    const attemptSignal = createAttemptSignal(parent.signal, 5_000);

    expect(attemptSignal.aborted).toBe(false);
    expect(isParentAbortError(new DOMException("Timeout", "TimeoutError"), parent.signal)).toBe(
      false
    );

    parent.abort(new DOMException("Caller cancelled", "AbortError"));
    expect(attemptSignal.aborted).toBe(true);
    expect(isParentAbortError(new DOMException("Caller cancelled", "AbortError"), parent.signal)).toBe(
      true
    );
  });
});
