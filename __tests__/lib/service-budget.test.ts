import { afterEach, describe, expect, it, vi } from "vitest";
import { budgetResponse, DailyBudget, takeBudget } from "@/lib/service-budget";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("daily provider budgets", () => {
  it("admits the last slot, does not count rejected calls, and resets both limits at UTC midnight", () => {
    const budget = new DailyBudget();
    const caps = { user: 1, total: 2 };
    const midnight = Date.UTC(2027, 0, 1);
    expect(budget.take("first", caps, midnight - 3)).toBe("allowed");
    expect(budget.take("first", caps, midnight - 2)).toBe("limited");
    expect(budget.take("second", caps, midnight - 2)).toBe("allowed");
    expect(budget.take("third", caps, midnight - 1)).toBe("limited");
    expect(budget.take("first", caps, midnight)).toBe("allowed");
  });

  it("limits simultaneous local calls without remote I/O or capping unrelated services", async () => {
    vi.stubEnv("API_BUDGET_MODE", "local");
    vi.stubEnv("API_DAILY_AI_USER", "2");
    const network = vi.fn();
    vi.stubGlobal("fetch", network);
    const calls = await Promise.all(Array.from({ length: 6 }, () => takeBudget("ai", "parallel")));
    expect(calls.filter(x => x === "allowed")).toHaveLength(2);
    expect(await takeBudget("tts", "parallel")).toBe("allowed");
    expect(network).not.toHaveBeenCalled();
  });

  it("sends only a pseudonym and limits to the configured counter, with no redirect or retry", async () => {
    vi.stubEnv("API_BUDGET_MODE", "shared");
    vi.stubEnv("API_BUDGET_URL", "https://counter.invalid/reserve");
    vi.stubEnv("API_BUDGET_SECRET", "x".repeat(40));
    const network = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockRejectedValueOnce(new Error("offline"));
    vi.stubGlobal("fetch", network);
    for (const outcome of ["allowed", "limited", "unavailable"]) {
      expect(await takeBudget("ai", "learner@example.invalid")).toBe(outcome);
    }
    expect(network).toHaveBeenCalledTimes(3);
    const options = network.mock.calls[0][1];
    expect(options.redirect).toBe("error");
    expect(JSON.parse(options.body)).toEqual({
      service: "ai", subject: expect.stringMatching(/^[0-9a-f]{64}$/), limits: { user: 300, total: 30000 },
    });
  });

  it("fails closed before a shared call with unsafe configuration", async () => {
    vi.stubEnv("API_BUDGET_MODE", "shared");
    vi.stubEnv("API_BUDGET_URL", "http://counter.invalid/reserve");
    vi.stubEnv("API_BUDGET_SECRET", "x".repeat(40));
    const network = vi.fn();
    vi.stubGlobal("fetch", network);
    expect(await takeBudget("exam", "candidate")).toBe("unavailable");
    vi.stubEnv("API_DAILY_PLAN_TOTAL", "0");
    expect(await takeBudget("plan", "candidate")).toBe("limited");
    expect(network).not.toHaveBeenCalled();
  });

  it("sends a private 429 with an actual retry time", async () => {
    const response = budgetResponse("limited", true);
    expect(response.status).toBe(429);
    expect(Number(response.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect((await response.json()).error).toContain("اليومي");
  });
});
