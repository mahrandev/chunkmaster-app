import { createSlidingWindowRateLimiter } from "../rate-limit";
import { discordConfig, snowflake } from "./config";
import { isPilotChannelAllowed, isPilotUserAllowed, readPilotAllowlist } from "./pilot-guard";
import { message, resolveCommand, type BotSettings, type Job, type Reply } from "./practice-commands";
import {
  interactionPayloadSchema,
  parseInteractionCommand,
  readBoundedRequestBytes,
  verifyDiscordSignature,
} from "./verify";

const commandLimit = createSlidingWindowRateLimiter({ maxRequests: 12, windowMs: 60000 });
const databaseLimit = createSlidingWindowRateLimiter({ maxRequests: 4, windowMs: 60000 });
const guildLimit = createSlidingWindowRateLimiter({ maxRequests: 60, windowMs: 60000 });
const fresh = createSlidingWindowRateLimiter({ maxRequests: 1, windowMs: 300000, maxEntries: 4000 });
const headers = { "Cache-Control": "private, no-store" };
const empty = (status: number) => new Response(null, { status, headers });
const respond = (type: number, data?: unknown) => Response.json({ type, data }, { headers });

export type InteractionSettings = BotSettings & {
  publicKey: string;
  bot: string;
};

export function botSettings(env: NodeJS.ProcessEnv = process.env): InteractionSettings | null {
  const c = discordConfig(env);
  const key = env.DISCORD_PUBLIC_KEY;
  if (!c || c.drain || env.DISCORD_COMMANDS !== "true" || !key || !/^[\da-f]{64}$/i.test(key)) return null;
  const staff = env.DISCORD_STAFF_ROLES?.split(",").filter(id => c.reviewRoles.includes(id)) ?? [];
  const materialsChannel = snowflake.safeParse(env.DISCORD_MATERIALS_CHANNEL_ID);
  return {
    publicKey: key, clientId: c.clientId, guildId: c.guildId, roles: c.roles, origin: c.origin, staff,
    bot: c.bot,
    materialsChannelId: materialsChannel.success ? materialsChannel.data : null,
    accounts: env.DISCORD_ACCOUNT_COMMANDS === "true",
    attendance: env.DISCORD_ATTENDANCE === "true",
    schedule: env.DISCORD_SCHEDULE?.trim().slice(0, 1500) ?? "",
  };
}

export async function executeBotJob(job: Job, c: InteractionSettings): Promise<Reply> {
  if (job.kind !== "publish-material" && (!c.accounts ||
    ((job.kind === "attendance" || job.kind === "classroom") && !c.attendance))) {
    return message("This action is currently paused.");
  }
  if (job.kind === "recap") {
    const { publishRecap } = await import("./command-data");
    return publishRecap(job, c.guildId, c.origin);
  }
  if (job.kind === "classroom") {
    const { classroomReply } = await import("./classroom");
    return classroomReply(job, c.guildId, new Date(), c.origin);
  }
  if (job.kind === "publish-material") {
    if (!c.materialsChannelId) {
      return message("Materials channel is not configured yet.");
    }
    const { publishMaterial } = await import("./materials");
    return publishMaterial(job, {
      guildId: c.guildId,
      bot: c.bot,
      materialsChannelId: c.materialsChannelId,
    });
  }
  const { accountReply } = await import("./command-data");
  return accountReply(job, c.guildId, new Date(), c.origin);
}

async function complete(job: Job, c: InteractionSettings, token: string) {
  let result: Reply;
  try {
    result = await executeBotJob(job, c);
  } catch {
    result = message("ChunkMaster could not confirm this action. Try again later.");
  }
  // The initial acknowledgement fixes visibility. Never log the interaction token or retry a mutation.
  try {
    const url = "https://discord.com/api/v10/webhooks/" + c.clientId + "/" + token + "/messages/@original";
    await fetch(url, {
      method: "PATCH", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(5000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: result.content, components: result.components, allowed_mentions: result.allowed_mentions }),
    });
  } catch {
    // Expired replies cannot be recovered by running the original command again.
  }
}

export async function handleInteraction(request: Request, defer: (work: () => Promise<void>) => void) {
  const c = botSettings();
  if (!c) return empty(404);
  const bodyRead = await readBoundedRequestBytes(request);
  if (!bodyRead.ok) return empty(bodyRead.status);
  if (!(await verifyDiscordSignature(request, bodyRead.raw, c.publicKey))) return empty(401);
  let body;
  try { body = JSON.parse(new TextDecoder().decode(bodyRead.raw)); } catch { return empty(400); }
  if (body?.type === 1) return respond(1);
  const parsed = interactionPayloadSchema.safeParse(body);
  if (!parsed.success) return empty(400);
  const event = parsed.data;
  if (event.application_id !== c.clientId || event.guild_id !== c.guildId) return empty(403);
  const cmd = parseInteractionCommand(event);
  if (!cmd) return respond(4, message("Unknown action. Try /help."));
  const allowlist = readPilotAllowlist();
  if (!isPilotUserAllowed(allowlist, [cmd.user]) || !isPilotChannelAllowed(allowlist, cmd.channel)) {
    return respond(4, message("This command is currently restricted to the pilot participants and channel."));
  }
  const slow = () => respond(4, message("Please wait a minute before trying again."));
  if (fresh.isRateLimited(event.id) || commandLimit.isRateLimited(cmd.user)) return slow();
  const answer = resolveCommand(cmd, c);
  if ("content" in answer) return respond(4, answer);
  const staff = cmd.administrator || c.staff.some(role => cmd.roles.includes(role));
  if ((!staff && databaseLimit.isRateLimited(cmd.user)) || guildLimit.isRateLimited(c.guildId)) return slow();
  defer(() => complete(answer, c, event.token));
  return respond(5, { flags: answer.kind === "recap" || (answer.kind === "classroom" && answer.action === "publish") ? 0 : 64 });
}
