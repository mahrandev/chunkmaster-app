import { describe, expect, it, vi } from "vitest";
import { captureMessage, init } from "@sentry/nextjs";
import { handleApiError } from "@/lib/error-handler";

vi.mock("@sentry/nextjs", () => ({ captureMessage: vi.fn(), init: vi.fn() }));

describe("API error privacy", () => {
  it("keeps provider error contents out of the response, console and monitoring", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const response = handleApiError(new Error("sensitive-sample"), "Failed to generate");
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Failed to generate" });
    expect(captureMessage).toHaveBeenCalledWith("[API Error] Failed to generate", "error");
    expect(JSON.stringify(log.mock.calls)).not.toContain("sensitive-sample");
  });

  it("strips private fields from API error and transaction events, and drops Discord events", async () => {
    await import("../../src/sentry.server.config");
    const config = vi.mocked(init).mock.calls[0][0]!;
    const event = {
      request: { url: "https://example.invalid/api/cards?q=private", method: "POST",
        headers: { cookie: "private" }, data: "private" },
      user: { id: "private" }, breadcrumbs: [{ message: "private" }],
    };
    const safe = { request: { method: "POST" } };
    const discord = { transaction: "GET /api/discord/callback" };
    expect(await config.beforeSend!({ ...event, type: undefined }, {})).toEqual(safe);
    expect(await config.beforeSendTransaction!({ ...event, type: "transaction" }, {}))
      .toEqual({ ...safe, type: "transaction" });
    expect(await config.beforeSend!({ ...discord, type: undefined }, {})).toBeNull();
    expect(await config.beforeSendTransaction!({ ...discord, type: "transaction" }, {})).toBeNull();
  });
});
