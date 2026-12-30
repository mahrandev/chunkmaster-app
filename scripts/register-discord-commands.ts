import { setTimeout as delay } from "node:timers/promises";
import { commands, staffCommands } from "../src/lib/discord/commands";
import { snowflake } from "../src/lib/discord/config";
import { botSettings } from "../src/lib/discord/interactions";

// No network by default. Upsert these slash commands individually to preserve unrelated commands.
async function main() {
  const args = process.argv.slice(2);
  if (!args.length) {
    console.log("Offline preview:", commands.map(cmd => "/" + cmd.name).join(" "));
    console.log("Hidden by default except for administrators:", staffCommands.join(", "));
    console.log("Allow Instructor and Admin in Integrations, or supply a one-time DISCORD_COMMAND_PERMISSIONS_TOKEN during registration.");
    return;
  }
  const settings = botSettings();
  if (!settings || args.length !== 2 || args[0] !== "--apply" || args[1] !== settings.guildId) {
    throw new Error("Check the enabled server configuration and exact target guild.");
  }
  const base = "https://discord.com/api/v10";
  const headers = {
    Authorization: "Bot " + process.env.DISCORD_BOT_TOKEN,
    "Content-Type": "application/json",
  };
  async function send(path: string, body?: string, bearer?: string) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await fetch(base + path, {
        headers: bearer ? { ...headers, Authorization: "Bearer " + bearer } : headers,
        redirect: "error", signal: AbortSignal.timeout(8000),
        method: bearer ? "PUT" : body ? "POST" : "GET", body,
      });
      if (res.ok) return res.json();
      const retry = Number(res.headers.get("retry-after"));
      if (res.status !== 429 || attempt || !Number.isFinite(retry) || retry <= 0 || retry > 60) break;
      await delay(Math.ceil(retry * 1000));
    }
    throw new Error("Discord rejected the request.");
  }
  const expectedEndpoint =
    process.env.DISCORD_INTERACTIONS_ENDPOINT_URL?.trim() ||
    settings.origin + "/api/discord/interactions";
  const app = await send("/applications/@me");
  if (app.id !== settings.clientId || app.verify_key?.toLowerCase() !== settings.publicKey.toLowerCase() ||
    app.interactions_endpoint_url !== expectedEndpoint) {
    throw new Error("Application, public key or endpoint mismatch.");
  }
  const path = "/applications/" + settings.clientId + "/guilds/" + settings.guildId + "/commands";
  const active = commands.filter(cmd => {
    if (cmd.name === "attendance") return settings.attendance && settings.accounts && settings.staff.length;
    if (cmd.name === "recap") return settings.staff.length && settings.accounts;
    if (staffCommands.includes(cmd.name) && cmd.name !== "set-material") return settings.staff.length;
    if (cmd.name === "set-material") return Boolean(settings.staff.length && settings.materialsChannelId);
    return settings.accounts || !["profile", "speaking"].includes(cmd.name);
  });
  const bearer = process.env.DISCORD_COMMAND_PERMISSIONS_TOKEN?.trim();
  const permissions = [
    { type: 1, id: settings.guildId, permission: false },
    ...Array.from(new Set(settings.staff), id => ({ type: 1, id, permission: true })),
  ];
  if (settings.staff.includes(settings.guildId) || permissions.length > 100) throw new Error("Invalid staff roles.");
  for (const cmd of active) {
    const result = await send(path, JSON.stringify(cmd));
    if (result.name !== cmd.name || result.guild_id !== settings.guildId) throw new Error("Unexpected command.");
    if (staffCommands.includes(cmd.name)) {
      const id = snowflake.parse(result.id);
      if (result.default_member_permissions !== "0") throw new Error("Unexpected command visibility.");
      if (bearer) {
        const updated = await send(path + "/" + id + "/permissions", JSON.stringify({ permissions }), bearer);
        if (updated.id !== id || updated.guild_id !== settings.guildId || updated.application_id !== settings.clientId ||
            updated.permissions?.length !== permissions.length ||
            !permissions.every(rule => updated.permissions.some((p: typeof rule) =>
              p.id === rule.id && p.type === rule.type && p.permission === rule.permission))) {
          throw new Error("Check command permissions.");
        }
      } else {
        console.warn("Verify /" + cmd.name + " in Integrations. Deny @everyone and allow Instructor and Admin only.");
      }
    }
    console.log("Registered /" + cmd.name);
  }
}

main().catch(() => {
  console.error("Registration stopped. Verify the target, credentials, endpoint and Discord limits before retrying.");
  process.exitCode = 1;
});
