import { z } from "zod";
import { snowflake, type DiscordConfig } from "./config";

const bits = z.string().regex(/^\d+$/).transform(value => BigInt(value));
const roleSchema = z.object({
  id: snowflake, name: z.string(), position: z.number(), permissions: bits, managed: z.boolean(),
});
const channelSchema = z.object({
  id: snowflake, type: z.number(),
  permission_overwrites: z.array(z.object({
    id: snowflake, type: z.number(), allow: bits, deny: bits,
  })).optional(),
});
const connect = BigInt(1 << 20);
const manageRoles = BigInt(1 << 28);
const sensitive = BigInt((1 << 1) | (1 << 2) | (1 << 3) | (1 << 4) | (1 << 5) |
  (1 << 13) | (1 << 22) | (1 << 23) | (1 << 24) | (1 << 28) | (1 << 29)) | (BigInt(1) << BigInt(40));

function inspectRoles(c: DiscordConfig, roles: z.infer<typeof roleSchema>[], assigned: string[]) {
  const issues: string[] = [];
  const botRoles = roles.filter(role => assigned.includes(role.id));
  const highest = Math.max(...botRoles.map(role => role.position));
  const permissions = roles.filter(role => role.id === c.guildId || assigned.includes(role.id))
    .reduce((mask, role) => mask | role.permissions, BigInt(0));
  if (!(permissions & manageRoles)) issues.push("The bot lacks Manage Roles.");
  if (permissions & (sensitive ^ manageRoles)) issues.push("The bot has unnecessary moderation privileges.");
  for (const [name, id] of Object.entries(c.roles)) {
    const role = roles.find(item => item.id === id);
    if (!role || role.name !== name || role.managed || role.position >= highest || (role.permissions & sensitive)) {
      issues.push("Check permissions, name and position for " + name + ".");
    }
  }
  if (c.reviewRoles.some(id => !roles.some(role => role.id === id && role.position > highest))) {
    issues.push("Protected roles must exist above the bot.");
  }
  if (roles.some(role => role.position < highest && !role.managed && (role.permissions & sensitive))) {
    issues.push("A privileged role is below the bot.");
  }
  return issues;
}

function inspectVoice(c: DiscordConfig, channels: z.infer<typeof channelSchema>[]) {
  const issues: string[] = [];
  const voice = channels.filter(channel => channel.type === 2 || channel.type === 13);
  if (!voice.length) issues.push("No visible voice or stage rooms to verify.");
  for (const channel of voice) {
    const rules = channel.permission_overwrites ?? [];
    const everyoneDenied = rules.some(rule => rule.type === 0 && rule.id === c.guildId && (rule.deny & connect));
    const linkedAllowed = rules.some(rule => rule.type === 0 && rule.id === c.roles.Linked && (rule.allow & connect));
    const bypass = rules.some(rule => (rule.type !== 0 || rule.id !== c.roles.Linked) && (rule.allow & connect));
    if (!everyoneDenied || !linkedAllowed || bypass) issues.push("Review Connect overrides in room " + channel.id + ".");
  }
  return { visibleRooms: voice.length, issues };
}

// Only read the test server. Never print provider payloads, invite codes or credentials.
export async function auditPilot(c: DiscordConfig, mapping?: {
  publicKey: string;
  channelIds: string[];
  voiceIds: string[];
  materialsId?: string;
}) {
  if (c.secure || c.drain) throw new Error("Inactive pilot");
  async function read(path: string) {
    const res = await fetch("https://discord.com/api/v10" + path, {
      method: "GET", headers: { Authorization: "Bot " + c.bot },
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error("Discord unavailable");
    return res.json();
  }
  const app = z.object({
    id: z.literal(c.clientId), bot: z.object({ id: snowflake }),
    redirect_uris: z.array(z.string()).optional(), verify_key: z.string().optional(),
  }).parse(await read("/applications/@me"));
  if (mapping && app.verify_key?.toLowerCase() !== mapping.publicKey.toLowerCase()) {
    return { visibleRooms: 0, issues: ["The verification key does not match the test app."] };
  }
  const invite = z.object({ guild: z.object({ id: snowflake }) })
    .parse(await read("/invites/" + c.invite.split("/").at(-1)));
  if (invite.guild.id !== c.guildId) return { visibleRooms: 0, issues: ["Invitation points to a different guild."] };
  const guild = "/guilds/" + c.guildId;
  const member = z.object({ roles: z.array(snowflake) }).parse(await read(guild + "/members/" + app.bot.id));
  const roles = roleSchema.array().parse(await read(guild + "/roles"));
  const channels = channelSchema.array().parse(await read(guild + "/channels"));
  const result = inspectVoice(c, channels);
  if (mapping) {
    const types = new Map(channels.map(channel => [channel.id, channel.type]));
    if (mapping.channelIds.some(id => !types.has(id))) result.issues.push("A pilot channel is missing or hidden.");
    if (mapping.voiceIds.some(id => ![2, 13].includes(types.get(id) ?? -1))) {
      result.issues.push("A configured level room is not a visible voice or stage channel.");
    }
    if (mapping.materialsId && types.get(mapping.materialsId) !== 0) {
      result.issues.push("Choose a visible text channel for lesson materials.");
    }
  }
  result.issues.push(...inspectRoles(c, roles, member.roles));
  if (!app.redirect_uris?.includes(c.callback)) result.issues.push("Verify the registered OAuth redirect.");
  return result;
}
