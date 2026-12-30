import { describe, it, expect } from "vitest";
import { discordConfig, discordOAuthConfig } from "@/lib/discord/config";
import { practiceLevel } from "@/lib/discord/rank";
import { syncDue } from "@/lib/discord/sync";

import { testSettings } from "../discord/settings";

const pilot = {
  NODE_ENV: "test" as const,
  ...testSettings,
  DATABASE_URL: "postgresql://postgres@127.0.0.1:56293/postgres",
};

describe("Discord practice", () => {
  it.each([
    { VERCEL_ENV: "production" }, { VERCEL_ENV: "preview" }, { DISCORD_CLIENT_SECRET: "" },
    { DISCORD_ORIGIN: "https://example.org" }, { DATABASE_URL: "postgresql://remote.invalid/postgres" },
  ])("blocks identity preview outside the local setup %j", overrides => {
    expect(discordOAuthConfig({ ...pilot, DISCORD_MODE: "identity", ...overrides })).toBeNull();
  });
  it.each([
    [null, null, 0, "A1"], ["A1", null, 99, "A1"], [null, null, 100, "A2"],
    ["A2", "B1", 0, "B1"], ["B2", "B1", 100, "B2"],
  ] as const)("account %s, previous %s, A1 at %d%% gives %s", (base, best, percent, expected) => {
    expect(practiceLevel(base, best, { A1: { availableTotalCount: 5, overallPercent: percent } })).toBe(expected);
  });
  it("rejects malformed data and empty levels", () => {
    expect(() => practiceLevel("unknown", null, {})).toThrow();
    expect(practiceLevel(null, null, { A1: { availableTotalCount: 0, overallPercent: 100 } })).toBe("A1");
  });
  it("enables the local pilot only on the isolated database", () => {
    expect(discordConfig(pilot)?.guildId).toBe(testSettings.DISCORD_GUILD_ID);
  });
  it.each([
    { DATABASE_URL: undefined }, { DATABASE_URL: "invalid" },
    { DATABASE_URL: "postgresql://remote.invalid:56293/postgres" },
    { DATABASE_URL: pilot.DATABASE_URL + "?host=remote.invalid" },
    { DISCORD_MODE: "off" }, { DISCORD_MODE: "production" }, { VERCEL_ENV: "production" },
    { DISCORD_LIVE_GUILD_ID: testSettings.DISCORD_GUILD_ID, DISCORD_GUILD_ID: testSettings.DISCORD_GUILD_ID }, { DISCORD_ROLE_A1: testSettings.DISCORD_ROLE_LINKED },
    { DISCORD_INVITE: "https://discord.gg.example.org/a" }, { DISCORD_ORIGIN: "https://example.org" },
    { DISCORD_ROLE_B2: testSettings.DISCORD_REVIEW_ROLES },
  ])("rejects unsafe configuration %j", overrides => {
    expect(discordConfig({ ...pilot, ...overrides })).toBeNull();
  });
  it("only requests work when eligible", () => {
    const link = { status: "synced", retryAt: null, unlinkAt: null, appliedLevel: "A2", failures: 0, leaseUntil: null };
    expect(syncDue(null, "A2")).toBe(false);
    expect(syncDue(link, "A1")).toBe(false);
    expect(syncDue(link, "B1")).toBe(true);
    expect(syncDue({ ...link, failures: 3 }, "B1")).toBe(false);
    expect(syncDue({ ...link, status: "review" }, "B1")).toBe(false);
    expect(syncDue({ ...link, retryAt: new Date(Date.now() + 60000) }, "B1")).toBe(false);
  });
});

