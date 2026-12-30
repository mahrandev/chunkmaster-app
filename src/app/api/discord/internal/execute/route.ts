import { z } from "zod";
import { createSlidingWindowRateLimiter } from "@/lib/rate-limit";
import { snowflake } from "@/lib/discord/config";
import { botSettings, executeBotJob } from "@/lib/discord/interactions";
import { message, type Job } from "@/lib/discord/practice-commands";
import {
  MIN_RELAY_SECRET_LENGTH,
  RELAY_HEADER_SIGNATURE,
  RELAY_HEADER_TIMESTAMP,
  verifyRelaySignature,
} from "@/lib/discord/relay-auth";
import { readBoundedRequestBytes } from "@/lib/discord/verify";

export const runtime = "nodejs";

const replayGuard = createSlidingWindowRateLimiter({
  maxRequests: 1,
  windowMs: 5 * 60_000,
  maxEntries: 4000,
});

const relayEnvelopeSchema = z.object({
  interactionId: snowflake,
  guildId: snowflake,
  job: z.record(z.string(), z.unknown()),
});

const headers = { "Cache-Control": "private, no-store" };

/**
 * POST /api/discord/internal/execute
 * Signed server-to-server relay invoked ONLY by the Cloudflare Worker for DB-backed
 * Discord jobs (preserving Prisma interactive transactions, FOR UPDATE locks, and XP dedupe).
 * Disabled (404) unless DISCORD_INTERNAL_SECRET (>= 32 chars) and botSettings() are enabled.
 */
export async function POST(request: Request) {
  const secret = process.env.DISCORD_INTERNAL_SECRET?.trim() ?? "";
  const settings = botSettings();
  if (!settings || secret.length < MIN_RELAY_SECRET_LENGTH) {
    return new Response(null, { status: 404, headers });
  }

  const read = await readBoundedRequestBytes(request, 65_536);
  if (!read.ok) {
    return new Response(null, { status: read.status, headers });
  }
  const rawBody = new TextDecoder().decode(read.raw);

  const timestamp = request.headers.get(RELAY_HEADER_TIMESTAMP) ?? "";
  const signature = request.headers.get(RELAY_HEADER_SIGNATURE) ?? "";
  const valid = await verifyRelaySignature(secret, timestamp, signature, rawBody);
  if (!valid) {
    return new Response(null, { status: 401, headers });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return new Response(null, { status: 400, headers });
  }

  const parsed = relayEnvelopeSchema.safeParse(json);
  if (!parsed.success) {
    return new Response(null, { status: 400, headers });
  }

  const { interactionId, guildId, job } = parsed.data;
  if (guildId !== settings.guildId) {
    return new Response(null, { status: 403, headers });
  }
  if (replayGuard.isRateLimited(interactionId)) {
    return Response.json(
      { duplicate: true, reply: message("This action was already processed.") },
      { status: 409, headers }
    );
  }

  const kind = typeof job.kind === "string" ? job.kind : "";
  if (
    !["recap", "recards", "profile", "speaking", "save", "words", "classroom", "attendance", "publish-material"].includes(kind)
  ) {
    return new Response(null, { status: 400, headers });
  }

  try {
    const reply = await executeBotJob(job as unknown as Job, settings);
    return Response.json({ reply }, { headers });
  } catch {
    return Response.json(
      { reply: message("ChunkMaster could not confirm this action. Try again later.") },
      { status: 500, headers }
    );
  }
}
