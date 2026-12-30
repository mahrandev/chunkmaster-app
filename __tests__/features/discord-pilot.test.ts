import { expect, it, vi } from "vitest";
import { testSettings } from "../discord/settings";
import { discordConfig } from "@/lib/discord/config";
import { auditPilot } from "@/lib/discord/pilot-audit";

const config = discordConfig({
  NODE_ENV: "test", ...testSettings, DATABASE_URL: "postgresql://postgres@127.0.0.1:56293/postgres",
})!;
const botRole = "100000000000000020";
const connect = String(1 << 20);

function simulate(options: { bypass?: number; wrongGuild?: boolean; elevated?: boolean; empty?: boolean } = {}) {
  const roles = Object.entries(config.roles).map(([name, id]) => ({
    id, name, position: 1, managed: false, permissions: "0",
  }));
  roles.push(
    { id: botRole, name: "Bot", position: 2, managed: true, permissions: String((1 << 28) + (options.elevated ? 8 : 0)) },
    { id: config.reviewRoles[0], name: "Admin", position: 3, managed: false, permissions: "8" },
    { id: config.guildId, name: "@everyone", position: 0, managed: false, permissions: "0" },
  );
  const overrides = [
    { id: config.guildId, type: 0, allow: "0", deny: connect },
    { id: config.roles.Linked, type: 0, allow: connect, deny: "0" },
  ];
  if (options.bypass !== undefined) overrides.push({ id: config.roles.A1, type: options.bypass, allow: connect, deny: "0" });
  const guild = "/guilds/" + config.guildId;
  const responses: Record<string, unknown> = {
    "/applications/@me": { id: config.clientId, bot: { id: config.clientId }, redirect_uris: [config.callback], verify_key: "a".repeat(64) },
    "/invites/test": { guild: { id: options.wrongGuild ? config.clientId : config.guildId } },
    [guild + "/members/" + config.clientId]: { roles: [botRole] },
    [guild + "/roles"]: roles,
    [guild + "/channels"]: options.empty ? [] : [2, 13].map(type => ({
      id: "1000000000000000" + (type + 10), type, permission_overwrites: overrides,
    })),
  };
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    expect(init.method).toBe("GET");
    return Response.json(responses[url.replace("https://discord.com/api/v10", "")]);
  });
}

it("checks both visible voice and stage channels without changes", async () => {
  simulate();
  const room = "100000000000000012";
  expect(await auditPilot(config, { publicKey: "A".repeat(64), channelIds: [room], voiceIds: [room] }))
    .toEqual({ visibleRooms: 2, issues: [] });
});

it("blocks a mismatched app key or unavailable pilot channels before launch", async () => {
  simulate();
  const missing = "100000000000000099";
  const mapping = { publicKey: "b".repeat(64), channelIds: [missing], voiceIds: [missing], materialsId: "100000000000000012" };
  expect((await auditPilot(config, mapping)).issues.join(" ")).toContain("verification key");
  const { issues } = await auditPilot(config, { ...mapping, publicKey: "a".repeat(64) });
  expect(issues.join(" ")).toMatch(/pilot channel.*level room.*text channel/);
});

it.each([0, 1])("flags alternate Connect allows on overwrite type %i", async bypass => {
  simulate({ bypass });
  expect((await auditPilot(config)).issues).toHaveLength(2);
});

it.each([
  [{ wrongGuild: true }, "different guild"],
  [{ elevated: true }, "moderation privileges"],
  [{ empty: true }, "No visible"],
] as const)("reports unsafe pilot configuration %j", async (options, reason) => {
  simulate(options);
  expect((await auditPilot(config)).issues.join(" ")).toContain(reason);
});
