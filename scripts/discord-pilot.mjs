// Local pilot only. Does not open tunnels, register commands or change portal settings.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import { parse } from "dotenv";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url);
const { botSettings } = load("../src/lib/discord/interactions.ts");
const { discordConfig, snowflake } = load("../src/lib/discord/config.ts");
const { MAX_INTERACTION_BYTES } = load("../src/lib/discord/verify.ts");
const route = "/api/discord/interactions";

export function pilotSettings(root, database, fixture, activate) {
  const read = name => {
    const file = join(root, name);
    return existsSync(file) ? parse(readFileSync(file)) : {};
  };
  const main = fixture ? {} : read(".env.discord-main.local");
  const values = fixture ?? read(".env.discord-pilot.local");
  if (activate && values.DISCORD_MODE !== "test") {
    throw new Error("Pilot remains disabled. Set DISCORD_MODE=test only in the separate pilot file after approval.");
  }
  if (!fixture && (!main.DISCORD_CLIENT_ID || values.DISCORD_CLIENT_ID === main.DISCORD_CLIENT_ID ||
      values.DISCORD_GUILD_ID === main.DISCORD_GUILD_ID)) {
    throw new Error("Use a separate Discord application and test guild. Check the official mapping.");
  }
  const required = ["CLIENT_ID", "CLIENT_SECRET", "BOT_TOKEN", "PUBLIC_KEY", "GUILD_ID", "INVITE",
    "ROLE_LINKED", "ROLE_A1", "ROLE_A2", "ROLE_B1", "ROLE_B2", "REVIEW_ROLES", "STAFF_ROLES",
    "PILOT_USER_IDS", "PILOT_CHANNEL_IDS"];
  const missing = required.filter(key => !values["DISCORD_" + key]?.trim());
  if (missing.length) throw new Error("Missing test fields (DISCORD_): " + missing.join(", "));
  const optional = ["SCHEDULE", "MATERIALS_CHANNEL_ID", "ROOM_A1", "ROOM_A2", "ROOM_B1", "ROOM_B2"];
  const env = {
    ...Object.fromEntries([...required, ...optional].map(key =>
      ["DISCORD_" + key, values["DISCORD_" + key]?.trim() ?? ""])),
    DISCORD_MODE: "test", DISCORD_ORIGIN: "http://localhost:3000", DISCORD_DRAIN: "false",
    DISCORD_COMMANDS: "true", DISCORD_ACCOUNT_COMMANDS: "true", DISCORD_ATTENDANCE: "true",
  };
  const settings = botSettings({ ...env, DATABASE_URL: database });
  const users = new Set(env.DISCORD_PILOT_USER_IDS.split(","));
  const channels = new Set(env.DISCORD_PILOT_CHANNEL_IDS.split(","));
  const ids = [...users, ...channels, ...optional.slice(1).map(key => env["DISCORD_" + key]).filter(Boolean)];
  if (!settings || !settings.staff.length || settings.staff.length !== env.DISCORD_STAFF_ROLES.split(",").length ||
      users.size < 2 || users.size > 5 || ids.some(id => !snowflake.safeParse(id).success) ||
      (settings.materialsChannelId && !channels.has(settings.materialsChannelId))) {
    throw new Error("Check test roles, IDs, key, invite, 2-5 participants and allowed channels including materials.");
  }
  return env;
}

export async function auditServer(env) {
  const { auditPilot } = load("../src/lib/discord/pilot-audit.ts");
  const result = await auditPilot(discordConfig(env), {
    publicKey: env.DISCORD_PUBLIC_KEY,
    channelIds: env.DISCORD_PILOT_CHANNEL_IDS.split(","),
    voiceIds: ["A1", "A2", "B1", "B2"].map(level => env["DISCORD_ROOM_" + level]).filter(Boolean),
    materialsId: env.DISCORD_MATERIALS_CHANNEL_ID,
  }).catch(() => null);
  if (!result) throw new Error("Could not verify test app, invite and server membership.");
  if (result.issues.length) throw new Error(result.issues.join("\n"));
  console.log("Test guild checks passed. Visible voice/stage rooms:", result.visibleRooms);
}

// Give a future HTTPS tunnel a single POST endpoint, never the Next server or OAuth callbacks.
export async function startInteractionPort(origin) {
  const server = createServer({ requestTimeout: 10000 }, async (req, res) => {
    const reject = code => res.writeHead(code).end();
    if (req.method !== "POST" || req.url !== route) return reject(404);
    const signature = req.headers["x-signature-ed25519"];
    const timestamp = req.headers["x-signature-timestamp"];
    if (!signature || !timestamp) return reject(401);
    const chunks = [];
    let size = 0;
    try {
      for await (const chunk of req) {
        size += chunk.length;
        if (size > MAX_INTERACTION_BYTES) return reject(413);
        chunks.push(chunk);
      }
      const response = await fetch(origin + route, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(4000),
        headers: { "content-type": "application/json", "x-signature-ed25519": signature,
          "x-signature-timestamp": timestamp },
        body: Buffer.concat(chunks),
      });
      if (!response.ok) return reject(response.status);
      res.writeHead(response.status, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(await response.text());
    } catch { res.destroy(); }
  });
  server.listen(56294, "127.0.0.1");
  await once(server, "listening");
  return server;
}
