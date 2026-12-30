import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createSlidingWindowRateLimiter, getClientIp } from "@/lib/rate-limit";
import { discordOAuthConfig, type DiscordOAuthConfig } from "./config";
import { isPilotUserAllowed, readPilotAllowlist } from "./pilot-guard";
import { authorizeUrl, identify } from "./api";
import { readPracticeLevel } from "./rank";
import { runSync, syncDue } from "./sync";

const ttl = 300;
const nonce = () => randomBytes(32).toString("base64url");
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const expiresAt = () => new Date(Date.now() + ttl * 1000);
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
const ipLimit = createSlidingWindowRateLimiter({ maxRequests: 90, windowMs: 60_000 });
const userLimit = createSlidingWindowRateLimiter({ maxRequests: 20, windowMs: 60_000 });
const json = (data: object, status = 200) => NextResponse.json(data, { headers, status });
const fail = (status: number) => json({ error: status === 409 ? "conflict" : "unavailable" }, status);
const cookie = "cm_discord_check";
type Context = { c: DiscordOAuthConfig; userId: string; req: NextRequest; browser: string };

// A preview issued by a different client or without a guild cannot authorize a link later.
function proofFor(c: DiscordOAuthConfig, value: string) {
  return hash([c.clientId, c.guildId ?? "identity", value].join(":"));
}

function bind(res: NextResponse, c: DiscordOAuthConfig, value: string) {
  res.cookies.set(cookie, value, {
    path: "/api/discord", httpOnly: true, secure: c.secure, sameSite: "lax", maxAge: value ? ttl : 0,
  });
  return res;
}

async function start({ c, userId }: Context) {
  if (c.drain) return fail(503);
  if (await prisma.discordLink.findUnique({ where: { userId } })) return fail(409);
  const state = nonce();
  const browser = nonce();
  const data = { proof: proofFor(c, browser + "." + state), expiresAt: expiresAt(), username: null, discordUserId: null };
  await prisma.discordChallenge.deleteMany({ where: { expiresAt: { lte: new Date() } } });
  await prisma.discordChallenge.upsert({ where: { userId }, create: { userId, ...data }, update: data });
  return bind(json({ url: authorizeUrl(c, state) }), c, browser);
}

function redirect(c: DiscordOAuthConfig, result: "cancelled" | "failed" | "preview") {
  return NextResponse.redirect(c.origin + "/settings?discord=" + result + "#discord", { status: 303, headers });
}

async function callback({ c, userId, req, browser }: Context) {
  const query = req.nextUrl.searchParams;
  const state = query.get("state");
  if (c.drain || !browser || !state) return redirect(c, "failed");
  const proof = proofFor(c, browser + "." + state);
  const where = { userId, proof, discordUserId: null, expiresAt: { gt: new Date() } };
  const consumed = nonce();
  const result = await prisma.discordChallenge.updateMany({ where, data: { proof: consumed } });
  if (!result.count) return redirect(c, "failed");
  const code = query.get("code");
  if (!code || query.has("error")) {
    await prisma.discordChallenge.deleteMany({ where: { userId, proof: consumed } });
    return bind(redirect(c, "cancelled"), c, "");
  }
  const identity = await identify(c, code);
  if (!isPilotUserAllowed(readPilotAllowlist(), [identity.id])) {
    await prisma.discordChallenge.deleteMany({ where: { userId, proof: consumed } });
    return bind(redirect(c, "failed"), c, "");
  }
  const next = nonce();
  const preview = await prisma.discordChallenge.updateMany({
    where: { userId, proof: consumed, expiresAt: { gt: new Date() } },
    data: { proof: proofFor(c, next), username: identity.username,
      discordUserId: c.guildId === null ? null : identity.id, expiresAt: expiresAt() },
  });
  if (!preview.count) return redirect(c, "failed");
  return bind(redirect(c, "preview"), c, next);
}

async function status({ c, userId, browser }: Context, checkPromotion = true) {
  const link = await prisma.discordLink.findUnique({ where: { userId } });
  if (link) {
    if (link.guildId !== c.guildId) return fail(409);
    const level = checkPromotion && !c.drain && link.status === "synced" && !link.unlinkAt
      ? await readPracticeLevel(userId) : null;
    return json({
      kind: "linked", status: link.status, removing: Boolean(link.unlinkAt),
      level: link.appliedLevel, retryAt: link.retryAt && link.retryAt > new Date() ? link.retryAt : null,
      due: (!c.drain || !!link.unlinkAt) && syncDue(link, level ?? "A1"),
      promoted: !!level && level !== link.appliedLevel,
    });
  }
  if (!browser || c.drain) return json({ kind: "empty" });
  const preview = await prisma.discordChallenge.findFirst({
    where: { userId, proof: proofFor(c, browser), expiresAt: { gt: new Date() }, username: { not: null } },
  });
  if (!preview) return json({ kind: "empty" });
  return json({
    kind: "preview", username: preview.username, confirmation: hash(preview.proof),
    level: await readPracticeLevel(userId),
  });
}

async function finish(ctx: Context, confirm: boolean) {
  const { c, userId, req, browser } = ctx;
  const proof = proofFor(c, browser);
  if (!browser || hash(proof) !== req.headers.get("x-discord-confirmation")) return fail(409);
  if (!confirm) {
    await prisma.discordChallenge.deleteMany({ where: { userId, proof } });
    return bind(json({ kind: "empty" }), c, "");
  }
  if (c.guildId === null) return fail(404);
  if (c.drain) return fail(503);
  const linked = await prisma.$transaction(async tx => {
    const where = { userId, proof, expiresAt: { gt: new Date() } };
    const preview = await tx.discordChallenge.findFirst({ where });
    if (!preview?.discordUserId || !isPilotUserAllowed(readPilotAllowlist(), [preview.discordUserId]) || !(await tx.discordChallenge.deleteMany({ where })).count) return false;
    const created = await tx.discordLink.createMany({
      data: [{ userId, discordUserId: preview.discordUserId, guildId: c.guildId }], skipDuplicates: true,
    });
    return created.count === 1;
  });
  if (!linked) return bind(fail(409), c, "");
  await runSync(c, userId);
  return bind(await status(ctx, false), c, "");
}

async function act(ctx: Context, action: string) {
  switch (action) {
    case "start": return start(ctx);
    case "callback": return callback(ctx);
    case "confirm": return finish(ctx, true);
    case "cancel": return finish(ctx, false);
    case "status": return status(ctx);
    case "sync":
    case "unlink":
      if (ctx.c.guildId === null) return fail(404);
      await runSync(ctx.c, ctx.userId, action === "unlink");
      return status(ctx, false);
    default: return fail(404);
  }
}

export async function discordRequest(req: NextRequest, action: string) {
  const c = discordOAuthConfig();
  if (!c) return fail(404);
  const isCallback = action === "callback";
  const reject = (code: number) => isCallback ? redirect(c, "failed") : fail(code);
  try {
    if (new URL(req.url).origin !== c.origin || (req.method === "POST" && req.headers.get("origin") !== c.origin)) {
      return reject(403);
    }
    if (ipLimit.isRateLimited(getClientIp(req))) return reject(429);
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) return reject(401);
    if (userLimit.isRateLimited(userId)) return reject(429);
    return await act({ req, c, userId, browser: req.cookies.get(cookie)?.value ?? "" }, action);
  } catch {
    // Never forward OAuth codes, identity, provider errors or database details.
    return reject(503);
  }
}
