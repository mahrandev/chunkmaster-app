// Standalone Cloudflare Worker for ChunkMaster Discord Interactions.
// Imports shared runtime-agnostic logic directly from ../../src/lib/discord/*
// (zero duplicated business rules, zero Prisma/Node dependencies in the Worker bundle).
//
// - Stateless commands (/help, /link, /level, /schedule, /topic, /roleplay, /game, clue,
//   /session preview, unauthorized denials) execute 100% at the Edge: 0 Vercel & 0 Neon calls.
// - Heavy DB jobs (/profile, /speaking, /save, words, /attendance, session publish/check/approve)
//   ACK privately within <3s (`type: 5`) and execute via HMAC-signed relay to Next.js.
// - PDF publishing (/set-material) supports WORKER_PDF_MODE="edge" (default, 9s+12s timeouts)
//   or "relay" (instant fallback to Next.js without redeploying the site).

import { createSlidingWindowRateLimiter } from "../../../src/lib/rate-limit";
import { snowflake } from "../../../src/lib/discord/config";
import { publishMaterial } from "../../../src/lib/discord/materials";
import {
  isPilotChannelAllowed,
  isPilotUserAllowed,
  readPilotAllowlist,
} from "../../../src/lib/discord/pilot-guard";
import {
  message,
  resolveCommand,
  type BotSettings,
  type Job,
  type Reply,
} from "../../../src/lib/discord/practice-commands";
import {
  MIN_RELAY_SECRET_LENGTH,
  RELAY_HEADER_SIGNATURE,
  RELAY_HEADER_TIMESTAMP,
  signRelayPayload,
} from "../../../src/lib/discord/relay-auth";
import {
  interactionPayloadSchema,
  parseInteractionCommand,
  readBoundedRequestBytes,
  verifyDiscordSignature,
} from "../../../src/lib/discord/verify";

export interface WorkerEnv {
  DISCORD_COMMANDS?: string;
  DISCORD_DRAIN?: string;
  DISCORD_PUBLIC_KEY?: string;
  DISCORD_CLIENT_ID?: string;
  DISCORD_GUILD_ID?: string;
  DISCORD_BOT_TOKEN?: string;
  DISCORD_ROLE_LINKED?: string;
  DISCORD_ROLE_A1?: string;
  DISCORD_ROLE_A2?: string;
  DISCORD_ROLE_B1?: string;
  DISCORD_ROLE_B2?: string;
  DISCORD_REVIEW_ROLES?: string;
  DISCORD_STAFF_ROLES?: string;
  DISCORD_MATERIALS_CHANNEL_ID?: string;
  DISCORD_ACCOUNT_COMMANDS?: string;
  DISCORD_ATTENDANCE?: string;
  DISCORD_SCHEDULE?: string;
  DISCORD_PILOT_USER_IDS?: string;
  DISCORD_PILOT_CHANNEL_IDS?: string;
  DISCORD_INTERNAL_SECRET?: string;
  SITE_ORIGIN?: string;
  WORKER_PDF_MODE?: string;
  WORKER_RELAY_DISABLED?: string;
  WORKER_DAILY_HEAVY_LIMIT?: string;
  /** Local loopback testing override ONLY — ignored unless http://127.0.0.1 or http://localhost. */
  DISCORD_API_BASE_LOCAL_ONLY?: string;
}

export interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
}

const commandLimit = createSlidingWindowRateLimiter({ maxRequests: 12, windowMs: 60_000 });
const databaseLimit = createSlidingWindowRateLimiter({ maxRequests: 4, windowMs: 60_000 });
const guildLimit = createSlidingWindowRateLimiter({ maxRequests: 60, windowMs: 60_000 });
const replayGuard = createSlidingWindowRateLimiter({ maxRequests: 1, windowMs: 300_000, maxEntries: 4000 });

// Lightweight per-isolate daily counter for heavy jobs (zero Neon writes).
let dailyBucket = "";
let dailyHeavyCount = 0;

function checkAndIncrementHeavyBudget(limitRaw?: string): boolean {
  const limit = Number(limitRaw ?? 2000);
  if (!Number.isFinite(limit) || limit <= 0) return false;
  const today = new Date().toISOString().slice(0, 10);
  if (dailyBucket !== today) {
    dailyBucket = today;
    dailyHeavyCount = 0;
  }
  if (dailyHeavyCount >= limit) return false;
  dailyHeavyCount += 1;
  return true;
}

const jsonHeaders = { "Cache-Control": "private, no-store" };
const empty = (status: number) => new Response(null, { status, headers: jsonHeaders });
const respond = (type: number, data?: unknown) =>
  Response.json({ type, data }, { headers: jsonHeaders });

function resolveDiscordApiBase(env: WorkerEnv): string {
  const override = env.DISCORD_API_BASE_LOCAL_ONLY?.trim();
  if (override) {
    try {
      const parsed = new URL(override);
      if (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost") {
        return override.replace(/\/+$/, "");
      }
    } catch {
      // Ignore invalid override
    }
  }
  return "https://discord.com/api/v10";
}

function buildWorkerSettings(env: WorkerEnv): (BotSettings & { publicKey: string; bot: string }) | null {
  if (env.DISCORD_COMMANDS !== "true" || env.DISCORD_DRAIN === "true") return null;
  const publicKey = env.DISCORD_PUBLIC_KEY?.trim() ?? "";
  if (!/^[\da-f]{64}$/i.test(publicKey)) return null;
  const clientId = snowflake.safeParse(env.DISCORD_CLIENT_ID);
  const guildId = snowflake.safeParse(env.DISCORD_GUILD_ID);
  const linked = snowflake.safeParse(env.DISCORD_ROLE_LINKED);
  const a1 = snowflake.safeParse(env.DISCORD_ROLE_A1);
  const a2 = snowflake.safeParse(env.DISCORD_ROLE_A2);
  const b1 = snowflake.safeParse(env.DISCORD_ROLE_B1);
  const b2 = snowflake.safeParse(env.DISCORD_ROLE_B2);
  const originRaw = (env.SITE_ORIGIN ?? "").trim().replace(/\/+$/, "");
  if (
    !clientId.success ||
    !guildId.success ||
    !linked.success ||
    !a1.success ||
    !a2.success ||
    !b1.success ||
    !b2.success ||
    !/^https?:\/\//.test(originRaw)
  ) {
    return null;
  }
  const reviewRoles = (env.DISCORD_REVIEW_ROLES ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => snowflake.safeParse(v).success);
  const staff = (env.DISCORD_STAFF_ROLES ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter((v) => reviewRoles.includes(v));
  const materialsChannel = snowflake.safeParse(env.DISCORD_MATERIALS_CHANNEL_ID);
  return {
    publicKey,
    bot: env.DISCORD_BOT_TOKEN?.trim() ?? "",
    clientId: clientId.data,
    guildId: guildId.data,
    origin: originRaw,
    roles: {
      Linked: linked.data,
      A1: a1.data,
      A2: a2.data,
      B1: b1.data,
      B2: b2.data,
    },
    staff,
    materialsChannelId: materialsChannel.success ? materialsChannel.data : null,
    accounts: env.DISCORD_ACCOUNT_COMMANDS === "true",
    attendance: env.DISCORD_ATTENDANCE === "true",
    schedule: env.DISCORD_SCHEDULE?.trim().slice(0, 1500) ?? "",
  };
}

async function runRelayJob(
  job: Job,
  interactionId: string,
  guildId: string,
  env: WorkerEnv
): Promise<Reply> {
  if (env.WORKER_RELAY_DISABLED === "true") {
    return message("Account and classroom actions are temporarily paused. Please try again later.");
  }
  const secret = env.DISCORD_INTERNAL_SECRET?.trim() ?? "";
  const origin = (env.SITE_ORIGIN ?? "").trim().replace(/\/+$/, "");
  if (secret.length < MIN_RELAY_SECRET_LENGTH || !origin) {
    return message("ChunkMaster relay is not configured yet.");
  }

  const rawBody = JSON.stringify({ interactionId, guildId, job });
  const { timestamp, signature } = await signRelayPayload(secret, rawBody);

  try {
    const res = await fetch(`${origin}/api/discord/internal/execute`, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
      headers: {
        "Content-Type": "application/json",
        [RELAY_HEADER_TIMESTAMP]: timestamp,
        [RELAY_HEADER_SIGNATURE]: signature,
      },
      body: rawBody,
    });
    if (res.status === 429) {
      return message("Please wait a minute before trying again.");
    }
    const json = (await res.json().catch(() => null)) as { reply?: Reply } | null;
    if (json?.reply && typeof json.reply.content === "string") {
      return json.reply;
    }
    return message("ChunkMaster could not confirm this action. Check your account and try again.");
  } catch {
    return message("ChunkMaster could not confirm this action. Try again later.");
  }
}

async function completeDeferredJob(
  job: Job,
  interactionId: string,
  settings: BotSettings & { publicKey: string; bot: string },
  token: string,
  env: WorkerEnv
): Promise<void> {
  const apiBase = resolveDiscordApiBase(env);
  let result: Reply;
  try {
    if (job.kind === "publish-material" && env.WORKER_PDF_MODE !== "relay") {
      if (!settings.materialsChannelId || !settings.bot) {
        result = message("Materials channel is not configured yet.");
      } else {
        // Fit cleanly inside Cloudflare Workers 30s waitUntil wall budget (9s + 12s + 4s = 25s).
        result = await publishMaterial(job, {
          guildId: settings.guildId,
          bot: settings.bot,
          materialsChannelId: settings.materialsChannelId,
          apiBase,
          timeouts: { downloadMs: 9_000, uploadMs: 12_000 },
        });
      }
    } else {
      result = await runRelayJob(job, interactionId, settings.guildId, env);
    }
  } catch {
    result = message("ChunkMaster could not confirm this action. Try again later.");
  }

  try {
    const webhookUrl = `${apiBase}/webhooks/${settings.clientId}/${token}/messages/@original`;
    await fetch(webhookUrl, {
      method: "PATCH",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(4_000),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: result.content,
        components: result.components,
        allowed_mentions: result.allowed_mentions,
      }),
    });
  } catch {
    // Expired/failed webhook patch must never re-run a mutation.
  }
}

export function resetWorkerRateLimitersForTest() {
  commandLimit.reset();
  databaseLimit.reset();
  guildLimit.reset();
  replayGuard.reset();
  dailyBucket = "";
  dailyHeavyCount = 0;
}

export async function handleWorkerRequest(
  request: Request,
  env: WorkerEnv,
  ctx: ExecutionContextLike
): Promise<Response> {
  const url = new URL(request.url);
  if (request.method === "GET" && url.pathname === "/health") {
    return Response.json(
      {
        ok: true,
        runtime: "cloudflare-worker",
        commandsEnabled: env.DISCORD_COMMANDS === "true" && env.DISCORD_DRAIN !== "true",
        pdfMode: env.WORKER_PDF_MODE === "relay" ? "relay" : "edge",
        relayDisabled: env.WORKER_RELAY_DISABLED === "true",
      },
      { headers: jsonHeaders }
    );
  }

  if (request.method !== "POST" || (url.pathname !== "/" && url.pathname !== "/interactions")) {
    return empty(404);
  }

  const settings = buildWorkerSettings(env);
  if (!settings) return empty(404);

  const bodyRead = await readBoundedRequestBytes(request);
  if (!bodyRead.ok) return empty(bodyRead.status);
  if (!(await verifyDiscordSignature(request, bodyRead.raw, settings.publicKey))) {
    return empty(401);
  }

  let body: { type?: number } | null;
  try {
    body = JSON.parse(new TextDecoder().decode(bodyRead.raw)) as { type?: number };
  } catch {
    return empty(400);
  }

  if (body?.type === 1) return respond(1);

  const parsed = interactionPayloadSchema.safeParse(body);
  if (!parsed.success) return empty(400);

  const event = parsed.data;
  if (event.application_id !== settings.clientId || event.guild_id !== settings.guildId) {
    return empty(403);
  }

  const cmd = parseInteractionCommand(event);
  if (!cmd) return respond(4, message("Unknown action. Try /help."));

  const allowlist = readPilotAllowlist({
    DISCORD_PILOT_USER_IDS: env.DISCORD_PILOT_USER_IDS,
    DISCORD_PILOT_CHANNEL_IDS: env.DISCORD_PILOT_CHANNEL_IDS,
  });
  if (!isPilotUserAllowed(allowlist, [cmd.user]) || !isPilotChannelAllowed(allowlist, cmd.channel)) {
    return respond(
      4,
      message("This command is currently restricted to the pilot participants and channel.")
    );
  }

  const slow = () => respond(4, message("Please wait a minute before trying again."));
  if (replayGuard.isRateLimited(event.id) || commandLimit.isRateLimited(cmd.user)) {
    return slow();
  }

  const answer = resolveCommand(cmd, settings);
  if ("content" in answer) {
    // 100% stateless edge reply — 0 Vercel requests, 0 Neon queries.
    return respond(4, answer);
  }

  const staff = cmd.administrator || settings.staff.some((role) => cmd.roles.includes(role));
  if ((!staff && databaseLimit.isRateLimited(cmd.user)) || guildLimit.isRateLimited(settings.guildId)) {
    return slow();
  }
  if (!checkAndIncrementHeavyBudget(env.WORKER_DAILY_HEAVY_LIMIT)) {
    return respond(4, message("Daily bot limit reached. Please try again tomorrow."));
  }

  ctx.waitUntil(completeDeferredJob(answer, event.id, settings, event.token, env));
  return respond(5, {
    flags: answer.kind === "recap" || (answer.kind === "classroom" && answer.action === "publish") ? 0 : 64,
  });
}

const worker = {
  fetch(request: Request, env: WorkerEnv, ctx: ExecutionContextLike) {
    return handleWorkerRequest(request, env, ctx);
  },
};

export default worker;
