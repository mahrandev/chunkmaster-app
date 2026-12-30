import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { classroomReply } from "@/lib/discord/classroom";
import { materialWords } from "@/lib/discord/material-words";
import { handleInteraction } from "@/lib/discord/interactions";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { discordRequest } from "@/lib/discord/http";
import { syncAfterPlacement } from "@/lib/discord/sync";
import { GET as readClub } from "@/app/api/discord/club/route";
import { accountReply, publishRecap } from "@/lib/discord/command-data";
import { lessons } from "@/lib/discord/lessons";
import { testSettings as env } from "./settings";

let userId: string;
let discordId: string;
let roles: Set<string>;
let writes: string[];
let fault: "lost" | "limit" | "missing" | "denied" | undefined;
const users: string[] = [];
const origin = env.DISCORD_ORIGIN;
const extra = "100000000000000009";
const linked = env.DISCORD_ROLE_LINKED;
const a1 = env.DISCORD_ROLE_A1;
const b1 = env.DISCORD_ROLE_B1;

vi.mock("@/lib/auth", () => ({ auth: async () => userId ? { user: { id: userId } } : null }));

async function student() {
  const id = randomUUID();
  await prisma.user.create({ data: { id, email: id + "@example.invalid" } });
  users.push(id);
  return id;
}

async function provider(url: string, init: RequestInit) {
  const path = new URL(url).pathname.replace("/api/v10", "");
  if (path === "/oauth2/token") return Response.json({ access_token: "ephemeral" });
  if (path === "/oauth2/token/revoke") return new Response(null, { status: 204 });
  if (path === "/users/@me") return Response.json({ id: discordId, username: "student" });
  const member = "/guilds/" + env.DISCORD_GUILD_ID + "/members/" + discordId;
  if (path === member) {
    if (fault === "limit") return Response.json({ retry_after: 120 }, { status: 429 });
    if (fault === "missing") return Response.json({ code: 10007 }, { status: 404 });
    return Response.json({ user: { id: discordId }, roles: [...roles] });
  }
  if (!path.startsWith(member + "/roles/")) throw new Error("Unexpected request");
  const role = path.split("/").at(-1)!;
  if (fault === "denied") return Response.json({}, { status: 403 });
  writes.push(init.method + " " + role);
  if (init.method === "PUT") roles.add(role);
  if (init.method === "DELETE") roles.delete(role);
  if (fault === "lost") throw new Error("Simulated response loss");
  return new Response(null, { status: 204 });
}

beforeEach(async () => {
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  vi.stubEnv("DISCORD_DRAIN", "false");
  vi.stubGlobal("fetch", provider);
  userId = await student();
  discordId = "2" + String(Date.now()) + String(Math.random()).slice(2, 7).padEnd(5, "0");
  roles = new Set([extra]);
  writes = [];
  fault = undefined;
});

afterEach(async () => {
  await prisma.user.deleteMany({ where: { id: { in: users.splice(0) } } });
  await prisma.discordClass.deleteMany({ where: { guildId: env.DISCORD_GUILD_ID } });
  await prisma.speakingRecap.deleteMany();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function call(action: string, cookie = "", options: { query?: string; confirmation?: string; origin?: string } = {}) {
  const method = ["status", "callback"].includes(action) ? "GET" : "POST";
  const url = origin + "/api/discord/" + action + (options.query ?? "");
  return discordRequest(new NextRequest(url, { method, headers: {
    origin: options.origin ?? origin, cookie, "x-discord-confirmation": options.confirmation ?? "",
  } }), action);
}

async function begin() {
  const start = await call("start");
  const authorize = new URL((await start.json()).url);
  expect(authorize.searchParams.get("scope")).toBe("identify");
  const query = "?code=sample&state=" + authorize.searchParams.get("state");
  const cookie = start.headers.get("set-cookie")!.split(";")[0];
  return { cookie, query };
}

async function preview() {
  const { cookie, query } = await begin();
  const back = await call("callback", cookie, { query });
  expect(back.headers.get("location")).toBe(origin + "/settings?discord=preview#discord");
  const next = back.headers.get("set-cookie")!.split(";")[0];
  const state = await (await call("status", next)).json();
  expect(state).toMatchObject({ kind: "preview", username: "student" });
  return () => call("confirm", next, state);
}

async function link() {
  const confirm = await preview();
  return (await confirm()).json();
}

// Account command fixtures do not consume the separate OAuth route's per-IP budget.
async function syncedLearner() {
  await prisma.discordLink.create({ data: {
    userId, discordUserId: discordId, guildId: env.DISCORD_GUILD_ID, status: "synced", appliedLevel: "A1",
  } });
}

it("publishes from a private preview, checks in once and requires private staff approval", async () => {
  await syncedLearner();
  const keys = generateKeyPairSync("ed25519");
  vi.stubEnv("DISCORD_PUBLIC_KEY", Buffer.from(keys.publicKey.export({ format: "jwk" }).x!, "base64url").toString("hex"));
  vi.stubEnv("DISCORD_COMMANDS", "true");
  vi.stubEnv("DISCORD_ACCOUNT_COMMANDS", "true");
  vi.stubEnv("DISCORD_ATTENDANCE", "true");
  vi.stubEnv("DISCORD_STAFF_ROLES", env.DISCORD_REVIEW_ROLES);
  const app = env.DISCORD_CLIENT_ID;
  const channel = "100000000000000055";
  const teacher = { user: { id: extra }, roles: [env.DISCORD_REVIEW_ROLES] };
  const learner = { user: { id: discordId }, roles: [linked] };
  let seq = 100;
  type Output = { content: string; flags?: number; components: { components: { custom_id: string }[] }[] };
  async function send(member: typeof teacher, data: object, original?: Output) {
    const body = JSON.stringify({
      id: "400000000000000" + ++seq, token: "offline", application_id: app,
      guild_id: env.DISCORD_GUILD_ID, channel_id: channel, member, type: original ? 3 : 2, data,
      message: original && { ...original, author: { id: app } },
    });
    const time = String(Math.floor(Date.now() / 1000));
    const tasks: (() => Promise<void>)[] = [];
    const response = await handleInteraction(new Request(origin, { method: "POST", body, headers: {
      "x-signature-timestamp": time,
      "x-signature-ed25519": sign(null, Buffer.from(time + body), keys.privateKey).toString("hex"),
    } }), task => tasks.push(task));
    expect(response.status).toBe(200);
    const ack = await response.json();
    let result: Output = ack.data;
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      result = { ...ack.data, ...JSON.parse(String(init.body)) };
      return Response.json({});
    });
    for (const task of tasks) await task();
    return result;
  }
  const preview = await send(teacher, { name: "session", options: [{ name: "lesson", value: "Kitchen" }] });
  expect(preview.flags).toBe(64);
  const click = (msg: Output) => ({ custom_id: msg.components[0].components[0].custom_id });
  const announcement = await send(teacher, click(preview), preview);
  expect(announcement.flags).toBe(0);
  expect(announcement.components[0].components[0]).toMatchObject({ custom_id: expect.stringMatching(/^check:/), style: 3 });
  expect(click(announcement).custom_id).toMatch(/^check:/);
  expect((await send(learner, click(announcement), announcement)).content).toContain("waiting");
  expect((await send(learner, click(announcement), announcement)).content).toContain("Already");
  const roster = await send(teacher, { name: "attendance" });
  expect(roster.flags).toBe(64);
  expect(roster.content).toContain(discordId);
  const select = { ...click(roster), values: [discordId] };
  expect((await send(learner, select, roster)).content).toContain("Only the instructor");
  const events = () => prisma.xpEvent.count({ where: { userId, sourceType: "DISCORD_SPEAKING" } });
  expect(await events()).toBe(0);
  expect((await send(teacher, select, roster)).content).toContain("+5 XP: 1");
  expect((await send(teacher, select, roster)).content).toContain("No new approvals");
  await accountReply({ kind: "attendance", user: discordId, lessonTitle: "Manual" }, env.DISCORD_GUILD_ID);
  expect(await events()).toBe(1);
  expect((await prisma.user.findUniqueOrThrow({ where: { id: userId } })).speakingDays).toBe(1);
  const close = roster.components[1].components.at(-1)!;
  const confirmation = await send(teacher, close, roster);
  expect((await send(teacher, click(confirmation), confirmation)).content).toContain("Session closed");
  expect((await send(learner, click(announcement), announcement)).content).toContain("No active");
  expect(await prisma.discordCheckIn.count({ where: { userId } })).toBe(0);
});

it("isolates classes, expires buttons, and excludes disconnected learners from approvals", async () => {
  await syncedLearner();
  const base = { kind: "classroom" as const, channel: extra, id: discordId, user: extra };
  const guild = env.DISCORD_GUILD_ID;
  const now = new Date();
  const publish = { ...base, action: "publish" as const, announcement: "Lunch", lessonTitle: "Lunch" };
  await classroomReply(publish, guild, now);
  expect((await classroomReply({ ...publish, id: extra }, guild, now)).content).toContain("already");
  const check = { ...base, action: "check" as const, user: discordId };
  expect((await classroomReply(check, extra, now)).content).toContain("No active");
  expect((await classroomReply({ ...check, channel: linked }, guild, now)).content).toContain("No active");
  expect((await classroomReply(check, guild, new Date(+now + 90 * 60000))).content).toContain("ended");
  await Promise.all([classroomReply(check, guild, now), classroomReply(check, guild, now)]);
  expect(await prisma.discordCheckIn.count({ where: { userId } })).toBe(1);
  const approve = { ...base, action: "approve" as const, selected: [discordId] };
  expect((await classroomReply({ ...approve, user: discordId }, guild, now)).content).toContain("other learners");
  await prisma.discordLink.update({ where: { userId }, data: { unlinkAt: now } });
  expect((await classroomReply(approve, guild, now)).content).toContain("No new");
  await prisma.discordLink.delete({ where: { userId } });
  expect(await prisma.discordCheckIn.count({ where: { userId } })).toBe(0);
  expect((await classroomReply(approve, guild, new Date(+now + 86400000))).content).toContain("No active");
});

it("paginates large classes and approves only selected check-ins once under concurrent clicks", async () => {
  const guildId = env.DISCORD_GUILD_ID;
  const base = { kind: "classroom" as const, channel: extra, id: discordId, user: extra };
  const ids = Array.from({ length: 21 }, () => randomUUID());
  users.push(...ids);
  const members = ids.map((userId, i) => ({
    userId, guildId, discordUserId: "2000000000000000" + String(10 + i), status: "synced",
  }));
  await prisma.user.createMany({ data: ids.map(id => ({ id, email: id + "@example.invalid" })) });
  await prisma.discordLink.createMany({ data: members });
  await classroomReply({ ...base, action: "publish", announcement: "Breakfast", lessonTitle: "Breakfast" }, guildId);
  await prisma.discordCheckIn.createMany({ data: ids.map(userId => ({ userId, classId: base.id })) });
  const page = await classroomReply({ ...base, action: "page", page: 1 }, guildId);
  expect(page.components[0].components[0]).toMatchObject({ type: 3, max_values: 1 });
  const selected = members.slice(0, 3).map(m => m.discordUserId);
  const run = () => classroomReply({ ...base, action: "approve", selected }, guildId);
  await Promise.all([run(), run()]);
  expect(await prisma.user.count({ where: { id: { in: ids }, xp: 5 } })).toBe(3);
  expect(await prisma.discordCheckIn.count({ where: { classId: base.id, approvedAt: null } })).toBe(18);
});

it("adds the PDF word list once without replacing previously learned cards", async () => {
  await syncedLearner();
  await prisma.card.create({ data: { userId, chunk: "Chop!", meaning: "Mine", reps: 7 } });
  const { cards } = materialWords("chop | cut ; pan | a cooking container | طاسة | Use the pan. | noun ; Pan! | duplicate")!;
  const save = () => accountReply({ kind: "words", user: discordId, cards }, env.DISCORD_GUILD_ID);
  await Promise.all([save(), save()]);
  expect(await prisma.card.findMany({ where: { userId }, orderBy: { reps: "desc" } })).toMatchObject([
    { chunk: "Chop!", meaning: "Mine", reps: 7 },
    { chunk: "pan", wordType: "Noun", meaningAr: "طاسة", example: "Use the pan." },
  ]);
});

it("serializes two saves, preserves a manually edited card and stops on unlink", async () => {
  await link();
  const lesson = lessons[0];
  const job = { kind: "save" as const, user: discordId, lesson };
  await prisma.card.create({ data: { userId, chunk: "  I'm   originally from...", meaning: "My own definition", reps: 7 } });
  const save = () => accountReply(job, env.DISCORD_GUILD_ID);
  await Promise.all([save(), save()]);
  const cards = await prisma.card.findMany({ where: { userId } });
  expect(cards).toHaveLength(lesson.phrases.length);
  expect(cards).toContainEqual(expect.objectContaining({ meaning: "My own definition", reps: 7 }));
  expect(cards).toContainEqual(expect.objectContaining({ chunk: lesson.phrases[2][0], reps: 0, meaningAr: lesson.phrases[2][2] }));
  await call("unlink");
  await accountReply({ ...job, lesson: lessons[1] }, env.DISCORD_GUILD_ID);
  expect(await prisma.card.count({ where: { userId } })).toBe(cards.length);
});

it("awards one speaking bonus per UTC day and keeps the profile and standings private", async () => {
  await link();
  const job = { kind: "attendance" as const, user: discordId, lessonTitle: "Kitchen vocabulary" };
  const today = new Date("2026-12-27T18:00:00Z");
  const award = () => accountReply(job, env.DISCORD_GUILD_ID, today);
  await Promise.all([award(), award()]);
  await accountReply({ ...job, lessonTitle: "Travel tips" }, env.DISCORD_GUILD_ID, today);
  await accountReply(job, env.DISCORD_GUILD_ID, new Date("2026-12-28T00:00:00Z"));
  expect(await prisma.xpEvent.count({ where: { userId, sourceType: "DISCORD_SPEAKING" } })).toBe(2);
  await prisma.xpEvent.deleteMany({ where: { userId, sourceType: "DISCORD_SPEAKING" } });
  const profile = await accountReply({ kind: "profile", user: discordId }, env.DISCORD_GUILD_ID);
  expect(profile.flags).toBe(64);
  expect(profile.content).toContain("10 XP");
  expect(profile.content).toContain("First Words");
  const scores = await accountReply({ kind: "speaking", user: discordId }, env.DISCORD_GUILD_ID);
  expect(scores.content).toContain("You · 2");
  expect(scores.content).not.toContain(discordId);
  const other = await accountReply({ kind: "profile", user: discordId }, extra);
  expect(other.content).not.toContain("XP");
});

async function allowRetry() {
  await prisma.discordLink.update({ where: { userId }, data: { retryAt: null } });
}

it("previews identity without a bot and cannot grant access even after a mode switch", async () => {
  vi.stubEnv("DISCORD_MODE", "identity");
  vi.stubEnv("DISCORD_BOT_TOKEN", "");
  vi.stubEnv("DISCORD_GUILD_ID", "");
  const confirm = await preview();
  const challenge = await prisma.discordChallenge.findUniqueOrThrow({ where: { userId } });
  expect(challenge.discordUserId).toBeNull();
  expect((await confirm()).status).toBe(404);
  expect((await call("sync")).status).toBe(404);
  expect((await call("unlink")).status).toBe(404);
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
  expect((await confirm()).status).toBe(409);
  expect(await prisma.discordLink.count({ where: { userId } })).toBe(0);
  expect(writes).toEqual([]);
});

it("requires sign-in and same-origin POST", async () => {
  expect((await call("start", "", { origin: "https://other.invalid" })).status).toBe(403);
  userId = "";
  expect((await call("start")).status).toBe(401);
});
it("binds callback to a browser and account and consumes state just once", async () => {
  const { cookie, query } = await begin();
  const first = userId;
  userId = await student();
  expect((await call("callback", cookie, { query })).headers.get("location")).toContain("failed");
  userId = first;
  expect((await call("callback", "", { query })).headers.get("location")).toContain("failed");
  expect((await call("callback", cookie, { query })).headers.get("location")).toContain("preview");
  expect((await call("callback", cookie, { query })).headers.get("location")).toContain("failed");
  expect(writes).toEqual([]);
});
it("denial consumes state with no access", async () => {
  const { cookie, query } = await begin();
  const denied = await call("callback", cookie, { query: query.replace("code=sample", "error=access_denied") });
  expect(denied.headers.get("location")).toContain("cancelled");
  expect((await call("callback", cookie, { query })).headers.get("location")).toContain("failed");
  expect(writes).toEqual([]);
});
it("rejects an expired preview without writing roles", async () => {
  const confirm = await preview();
  await prisma.discordChallenge.update({ where: { userId }, data: { expiresAt: new Date(0) } });
  expect((await confirm()).status).toBe(409);
  expect(writes).toEqual([]);
});
it("cancels an identity preview without leaving an association", async () => {
  const { cookie, query } = await begin();
  const back = await call("callback", cookie, { query });
  const next = back.headers.get("set-cookie")!.split(";")[0];
  const state = await (await call("status", next)).json();
  expect((await call("cancel", next, state)).status).toBe(200);
  expect((await call("confirm", next, state)).status).toBe(409);
  expect(writes).toEqual([]);
});
it("blocks disabled requests and prevents linking while draining", async () => {
  vi.stubEnv("DISCORD_MODE", "off");
  expect((await call("start")).status).toBe(404);
  vi.stubEnv("DISCORD_MODE", "test");
  vi.stubEnv("DISCORD_DRAIN", "true");
  expect((await call("start")).status).toBe(503);
  expect(writes).toEqual([]);
});
it("allows a Discord-only pilot ID, promotes after placement and keeps best on relink", async () => {
  vi.stubEnv("DISCORD_PILOT_USER_IDS", discordId);
  const confirm = await preview();
  expect(writes).toEqual([]);
  const results = await Promise.all([confirm(), confirm()]);
  expect(results.map(r => r.status).sort()).toEqual([200, 409]);
  expect(roles).toEqual(new Set([extra, linked, a1]));
  await allowRetry();
  await prisma.user.update({ where: { id: userId }, data: { cefrLevel: "B1" } });
  await syncAfterPlacement(userId, "B1");
  expect(roles).toEqual(new Set([extra, linked, b1]));
  await allowRetry();
  await prisma.user.update({ where: { id: userId }, data: { cefrLevel: "A2" } });
  expect((await (await call("sync")).json()).level).toBe("B1");
  expect((await (await call("unlink")).json()).kind).toBe("empty");
  expect(writes.slice(-2)).toEqual(["DELETE " + linked, "DELETE " + b1]);
  expect(roles).toEqual(new Set([extra]));
  expect((await link()).level).toBe("B1");
});
it("blocks another student from binding an existing Discord ID", async () => {
  await link();
  userId = await student();
  const confirm = await preview();
  expect((await confirm()).status).toBe(409);
  expect((await (await call("status")).json()).kind).toBe("empty");
});
it.each([b1, env.DISCORD_REVIEW_ROLES])("holds manual or protected role %s for review", async role => {
  roles.add(role);
  expect((await link()).status).toBe("review");
  expect(writes).toEqual([]);
  await allowRetry();
  await call("unlink");
  expect(roles.has(role)).toBe(true);
});
it("reconciles a lost grant without replacing unrelated roles", async () => {
  fault = "lost";
  expect((await link()).status).toBe("retry");
  fault = undefined;
  await allowRetry();
  await Promise.all([call("sync"), call("sync")]);
  expect(writes).toEqual(["PUT " + a1, "PUT " + linked]);
  expect(roles.has(extra)).toBe(true);
});
it("respects 429 across page visits", async () => {
  fault = "limit";
  const result = await link();
  expect(result.status).toBe("limited");
  expect(Date.parse(result.retryAt)).toBeGreaterThan(Date.now() + 115000);
  fault = undefined;
  await call("sync");
  expect(writes).toEqual([]);
});
it("offers joining without forced enrollment", async () => {
  fault = "missing";
  expect((await link()).status).toBe("join");
  expect(writes).toEqual([]);
});
it("keeps a failed unlink pending and permits only revocation in drain mode", async () => {
  await link();
  fault = "denied";
  vi.stubEnv("DISCORD_DRAIN", "true");
  expect((await (await call("unlink")).json()).removing).toBe(true);
  expect(roles.has(linked)).toBe(true);
  fault = undefined;
  await allowRetry();
  expect((await (await call("sync")).json()).kind).toBe("empty");
  expect(roles).toEqual(new Set([extra]));
});

it("limits recap pages and opt-in saves to synced members of the configured guild", async () => {
  await syncedLearner();
  vi.stubEnv("DISCORD_ACCOUNT_COMMANDS", "true");
  const guild = env.DISCORD_GUILD_ID;
  const job = { kind: "recap" as const, title: "First impressions", grammar: "to be", sound: "Contractions",
    topic: "introductions", id: "700000000000000001" };
  const read = (suffix = "") => readClub(new Request(origin + "/api/discord/club" + suffix));
  const beforeRecap = await (await read()).json();
  expect(beforeRecap.completedTopics).toEqual({});
  await publishRecap(job, guild, origin);
  await publishRecap(job, guild, origin);
  await publishRecap({ ...job, id: "700000000000000002" }, extra, origin);
  expect(await prisma.card.count({ where: { userId } })).toBe(0);
  const preview = await read();
  expect(preview.headers.get("cache-control")).toContain("no-store");
  const previewBody = await preview.json();
  expect(previewBody.archive.items).toHaveLength(1);
  expect(previewBody.completedTopics).toEqual({ introductions: new Date().toISOString().slice(0, 10) });
  expect((await (await read("?recap=700000000000000002")).json()).archive.items).toHaveLength(0);
  const save = { kind: "recards" as const, id: job.id, user: discordId };
  await Promise.all([accountReply(save, guild), accountReply(save, guild)]);
  expect(await prisma.card.count({ where: { userId } })).toBe(3);
  vi.stubEnv("DISCORD_PILOT_USER_IDS", extra);
  const restricted = await (await read()).json();
  expect(restricted.archive).toBeUndefined();
  expect(restricted.completedTopics).toEqual({ introductions: new Date().toISOString().slice(0, 10) });
});
