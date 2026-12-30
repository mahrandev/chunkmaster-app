// Run exclusively via scripts/discord-identity.mjs --rehearsal with a fresh PostgreSQL cluster.
// No production routes, authentication shortcuts or Discord credentials are added to the site.
import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";
import { encode } from "next-auth/jwt";

const require = createRequire(import.meta.url);
const { testSettings: env } = require("./settings.ts");
const { isPilotDatabase } = require("../../src/lib/discord/config.ts");
if (process.env.CM_DISCORD_REHEARSAL !== "loopback" || process.env.VERCEL_ENV ||
    !isPilotDatabase(process.env.DATABASE_URL) || !process.env.AUTH_SECRET) {
  throw new Error("Use the disposable local rehearsal launcher.");
}

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const student = "210000000000000001";
const teacher = "210000000000000002";
const room = "210000000000000003";
const materials = "210000000000000004";
const uploadId = "210000000000000005";
const originalRole = "210000000000000006";
const roles = new Set([originalRole]);
const replies = new Map();
const mistakes = [];
const localFetch = globalThis.fetch;
const uploadUrl = "https://cdn.discordapp.com/attachments/" + room + "/" + uploadId + "/kitchen.pdf";
let post;
let seq = 100;
const guild = env.DISCORD_GUILD_ID;
const client = env.DISCORD_CLIENT_ID;
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
const ui = process.env.CM_PLAN_BROWSER === "1" ? await import("./plan-browser.mjs") : null;

function kitchenPdf() {
  const text = "BT /F1 16 Tf 40 720 Td (Kitchen practice: chop, pan) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + text.length + " >>\nstream\n" + text + "\nendstream",
  ];
  let pdf = "%PDF-1.4\n";
  let table = "xref\n0 6\n0000000000 65535 f \n";
  objects.forEach((obj, i) => {
    table += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += (i + 1) + " 0 obj\n" + obj + "\nendobj\n";
  });
  return Buffer.from(pdf + table + "trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n" + pdf.length + "\n%%EOF\n");
}
const pdf = kitchenPdf();

// Replace only external HTTP. Next still handles its real routing, auth, after() and SQL.
async function provider(input, init) {
  const request = new Request(input, init);
  const url = new URL(request.url);
  if (url.hostname === "127.0.0.1" || url.hostname === "localhost") return localFetch(request);
  if (ui && url.hostname === "generativelanguage.googleapis.com") return ui.coach(request);
  if (request.url === uploadUrl) return new Response(pdf, { headers: { "Content-Type": "application/pdf" } });
  assert.equal(url.origin, "https://discord.com");
  const path = url.pathname.replace(/^\/api\/v10/, "");
  const json = Response.json.bind(Response);
  const ok = () => new Response(null, { status: 204 });
  if (path === "/oauth2/token") return json({ access_token: "mock" });
  if (path === "/oauth2/token/revoke") return ok();
  if (path === "/users/@me") return json({ id: student, username: "student" });
  if (path.startsWith("/webhooks/" + client + "/")) {
    assert.equal(request.method, "PATCH");
    const body = await request.json();
    assert.deepEqual(body.allowed_mentions.parse, []);
    replies.set(path.split("/")[3], body);
    return json({});
  }
  assert.equal(request.headers.get("authorization"), "Bot " + env.DISCORD_BOT_TOKEN);
  const member = "/guilds/" + guild + "/members/" + student;
  if (path === member) return json({ user: { id: student }, roles: [...roles] });
  if (path.startsWith(member + "/roles/")) {
    const role = path.split("/").at(-1);
    assert.ok(["PUT", "DELETE"].includes(request.method));
    if (request.method === "PUT") roles.add(role);
    else roles.delete(role);
    return ok();
  }
  if (path === "/channels/" + materials + "/messages" && request.method === "POST") {
    const form = await request.formData();
    const file = form.get("files[0]");
    assert.equal(file.type, "application/pdf");
    assert.deepEqual(Buffer.from(await file.arrayBuffer()), pdf);
    post = JSON.parse(form.get("payload_json"));
    assert.deepEqual(post.allowed_mentions.parse, []);
    return json({ id: "220000000000000001" });
  }
  throw new Error("Unrecognized outbound operation");
}

globalThis.fetch = async (...args) => {
  try { return await provider(...args); }
  catch (error) { mistakes.push(error.message); throw error; }
};

let origin;
let cookie;
async function local(path, init = {}) {
  const response = await localFetch(origin + path, { redirect: "manual", signal: AbortSignal.timeout(15000), ...init });
  if (mistakes.length) throw new Error(mistakes[0]);
  return response;
}
async function account(action, confirmation) {
  const response = await local("/api/discord/" + action, {
    method: /^(status|callback)/.test(action) ? "GET" : "POST",
    headers: { cookie, origin, "x-discord-confirmation": confirmation ?? "" },
  });
  for (const value of response.headers.getSetCookie()) {
    if (value.startsWith("cm_discord_check=")) cookie = cookie.split(";")[0] + "; " + value.split(";")[0];
  }
  if (action.startsWith("callback")) {
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("location"), origin + "/settings?discord=preview#discord");
    return;
  }
  assert.equal(response.status, 200, action + " returned " + response.status);
  return response.json();
}
async function link(level) {
  const { url } = await account("link/start");
  const params = new URL(url).searchParams;
  assert.equal(params.get("scope"), "identify");
  assert.equal(params.get("redirect_uri"), origin + "/api/discord/callback");
  await account("callback?code=offline&state=" + encodeURIComponent(params.get("state")));
  const preview = await account("status");
  assert.equal(preview.kind, "preview");
  assert.equal(preview.level, level);
  assert.deepEqual([...roles], [originalRole]);
  const linked = await account("confirm", preview.confirmation);
  assert.equal(linked.status, "synced");
  assert.equal(linked.level, level);
  assert.deepEqual(roles, new Set([originalRole, env.DISCORD_ROLE_LINKED, env["DISCORD_ROLE_" + level]]));
}

async function interact(who, command, { options = {}, message, values, attachment, publicReply = false } = {}) {
  const id = "300000000000000" + ++seq;
  const channel = message === post && post ? materials : room;
  const data = message ? { custom_id: command, component_type: values ? 3 : 2, values } : {
    name: command, type: 1,
    options: Object.entries(options).map(([name, value]) => ({ name, value, type: name === "file" ? 11 : 3 })),
    resolved: attachment && { attachments: { [uploadId]: attachment } },
  };
  const body = JSON.stringify({
    id, token: id, type: message ? 3 : 2, application_id: client, guild_id: guild, channel_id: channel,
    member: { roles: who === teacher ? [env.DISCORD_REVIEW_ROLES] : [...roles], user: { id: who } },
    data, message: message && { ...message, author: { id: client } },
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const response = await local("/api/discord/interactions", { method: "POST", body, headers: {
    "content-type": "application/json", "x-signature-timestamp": timestamp,
    "x-signature-ed25519": sign(null, Buffer.from(timestamp + body), privateKey).toString("hex"),
  } });
  assert.equal(response.status, 200, command + " HTTP " + response.status);
  const ack = await response.json();
  assert.equal(Boolean(ack.data?.flags & 64), !publicReply, command + " visibility");
  if (ack.type === 4) return ack.data;
  assert.equal(ack.type, 5);
  for (let i = 0; i < 160 && !replies.has(id); i++) {
    if (mistakes.length) throw new Error(mistakes[0]);
    await delay(50);
  }
  assert.ok(replies.has(id), "Missing deferred reply for " + command);
  return { ...ack.data, ...replies.get(id) };
}
function click(actor, message, prefix, values, publicReply = false) {
  const action = message.components.flatMap(row => row.components).find(item => item.custom_id?.startsWith(prefix + ":"));
  assert.ok(action, "Missing " + prefix + " control");
  return interact(actor, action.custom_id, { message, values, publicReply });
}

async function run() {
  const userId = randomUUID();
  const name = "Test Learner";
  const email = userId + "@example.invalid";
  await db.query('INSERT INTO "User" (id, name, email, "updatedAt") VALUES ($1,$2,$3,NOW())', [userId, name, email]);
  const salt = "authjs.session-token";
  cookie = salt + "=" + await encode({
    secret: process.env.AUTH_SECRET, salt, maxAge: 300, token: { sub: userId, id: userId, name, email },
  });
  assert.equal((await local("/api/discord/status")).status, 401);
  assert.equal((await local("/api/discord/interactions", { method: "POST", body: "{}" })).status, 401);
  assert.equal((await local("/settings", { headers: { cookie } })).status, 200);
  assert.equal((await account("status")).kind, "empty");
  const linkPrompt = await interact(student, "link");
  assert.equal(linkPrompt.components[0].components[0].url, origin + "/settings#discord");
  assert.match((await interact(teacher, "schedule")).content, /No dates published/);
  await link("A1");
  if (ui) await ui.makePlan({ origin, cookie });
  console.log("PASS 1: Next.js, private endpoints, local Auth.js session, OAuth preview, A1 + Linked");

  const help = await interact(student, "help");
  assert.doesNotMatch(help.content, /session|set-material|attendance/);
  assert.match((await interact(student, "session", { options: { lesson: "Denied" } })).content, /Only the instructor/);
  const preview = await interact(teacher, "session", { options: { lesson: "Cooking lunch", level: "A1" } });
  const announcement = await click(teacher, preview, "publish", undefined, true);
  assert.match(announcement.content, /Cooking lunch/);
  assert.match((await click(student, announcement, "check")).content, /waiting/);
  const userXp = async () => (await db.query('SELECT xp FROM "User" WHERE id=$1', [userId])).rows[0].xp;
  assert.equal(await userXp(), 0);
  const roster = await interact(teacher, "attendance");
  assert.match(roster.content, new RegExp(student));
  assert.match((await click(teacher, roster, "approve", [student])).content, /\+5 XP: 1/);
  assert.match((await click(teacher, roster, "approve", [student])).content, /No new/);
  assert.equal(await userXp(), 5);
  const confirmation = await click(teacher, roster, "close");
  assert.match((await click(teacher, confirmation, "finish")).content, /Session closed/);
  console.log("PASS 2: student denied, private preview, public Check In, private roster, repeated approval = 5 XP, close");

  for (const command of ["topic", "roleplay", "game"]) {
    const activity = await interact(student, command, { options: { topic: "5" }, publicReply: true });
    assert.match(activity.content, /eating out/i);
  }
  const upload = await interact(teacher, "set-material", {
    options: { file: uploadId, lesson: "Cooking lunch", notes: "Try these two words",
      words: "chop | cut into pieces | يقطّع | Chop the onion. | Verb ; pan | a cooking container | طاسة" },
    attachment: { id: uploadId, filename: "kitchen.pdf", size: pdf.length, content_type: "application/pdf", url: uploadUrl },
  });
  assert.match(upload.content, /Published/);
  assert.ok(post);
  assert.match((await click(student, post, "words")).content, /2 added/);
  assert.match((await click(student, post, "words")).content, /0 added/);
  const cards = async () => (await (await local("/api/cards", { headers: { cookie } })).json()).cards;
  const saved = await cards();
  assert.deepEqual(saved.map(c => c.chunk), ["chop", "pan"]);
  assert.equal(saved[0].wordType, "Verb");
  assert.equal(saved[1].meaningAr, "طاسة");
  const profile = await interact(student, "profile");
  assert.match(profile.content, /5 XP.*2 cards/);
  assert.match(profile.content, /Speaking days · 1/);
  console.log("PASS 3: peer activities, exact PDF bytes, bilingual vocabulary, duplicate save, website cards and Discord profile");

  // Observe the real per-learner window and let the first role-sync cooldown elapse.
  assert.match((await interact(student, "speaking")).content, /wait a minute/);
  console.log("Waiting for the 60-second account limit and role-sync cooldown...");
  await delay(61000);
  const standings = await interact(student, "speaking");
  assert.match(standings.content, /You · 1/);
  assert.doesNotMatch(standings.content, /Test Learner|example.invalid/);
  const prompt = { options: { topic: "1", number: "1" }, publicReply: true };
  const first = await interact(teacher, "question", prompt);
  assert.match(first.content, /Tell me a little/);
  assert.match((await interact(teacher, "correction", {
    options: { before: "I am work", after: "I work" }, publicReply: true,
  })).content, /I work/);
  assert.match((await interact(teacher, "phonics", { options: { topic: "1" }, publicReply: true })).content, /Contractions/);
  assert.equal((await interact(teacher, "question", prompt)).content, first.content);
  const recap = await interact(teacher, "recap", {
    options: { lesson: "1", words: "pan | a container | طاسة", correction: "I am work → I work" }, publicReply: true,
  });
  assert.match(recap.content, /First Impressions/);
  assert.match((await click(student, recap, "recards")).content, /0 added/);
  const headers = { cookie };
  const club = await (await local("/api/discord/club", { headers })).json();
  assert.equal(club.member.days, 1);
  assert.equal(club.archive.items[0].cards[0].chunk, "pan");
  assert.equal((await (await local("/api/discord/club")).json()).archive, undefined);
  assert.match((await local("/api/discord/open", { headers })).headers.get("location"), /discord\.com\/channels/);
  console.log("PASS 4: 16 commands, before/after, recap, private club access, role routing and rate recovery");
  if (ui) await ui.checkRecap({ origin, cookie, recap, first });

  // Supply the saved exam result. Advance only the second retry timestamp in the fixture.
  async function place(level) {
    await db.query('UPDATE "User" SET "cefrLevel"=$1 WHERE id=$2', [level, userId]);
    if (level === "A2") await db.query('UPDATE "DiscordLink" SET "retryAt"=NULL WHERE "userId"=$1', [userId]);
    assert.equal((await account("sync")).level, "B1");
    assert.deepEqual(roles, new Set([originalRole, env.DISCORD_ROLE_LINKED, env.DISCORD_ROLE_B1]));
  }
  await place("B1");
  await place("A2");
  assert.match((await interact(student, "level")).content, /B1/);
  assert.equal((await account("unlink")).kind, "empty");
  assert.deepEqual([...roles], [originalRole]);
  assert.equal((await (await local("/api/discord/club", { headers })).json()).archive, undefined);
  assert.equal((await local("/api/discord/open", { headers })).headers.get("location"), origin + "/settings#discord");
  assert.equal((await cards()).length, ui ? 5 : 2);
  assert.equal(await userXp(), 5);
  await link("B1");
  assert.equal((await account("unlink")).kind, "empty");
  assert.deepEqual([...roles], [originalRole]);
  assert.deepEqual(mistakes, []);
  console.log("PASS 5: A1 → B1, retained after A2, unlink, preserved cards/XP, relink B1, managed roles removed");
}

const hostname = "127.0.0.1";
const server = createServer();
let app;
try {
  await db.connect();
  server.listen(0, hostname);
  await once(server, "listening");
  const { port } = server.address();
  // NextURL canonicalizes loopback IPs to localhost before the origin check.
  origin = "http://localhost:" + port;
  Object.assign(process.env, env, {
    AUTH_URL: origin, NEXTAUTH_URL: origin, AUTH_GOOGLE_ID: "offline", AUTH_GOOGLE_SECRET: "offline",
    DISCORD_ORIGIN: origin, DISCORD_DRAIN: "false", DISCORD_COMMANDS: "true",
    DISCORD_ACCOUNT_COMMANDS: "true", DISCORD_ATTENDANCE: "true", DISCORD_SCHEDULE: "",
    DISCORD_MATERIALS_CHANNEL_ID: materials, DISCORD_STAFF_ROLES: env.DISCORD_REVIEW_ROLES,
    DISCORD_PUBLIC_KEY: Buffer.from(publicKey.export({ format: "jwk" }).x, "base64url").toString("hex"),
  });
  const next = require("next");
  app = next({ dev: false, hostname, port });
  await app.prepare();
  server.on("request", app.getRequestHandler());
  await run();
} catch (error) {
  // Next installs an uncaughtException listener. Always propagate a failed checkpoint to the launcher.
  console.error(error);
  process.exitCode = 1;
} finally {
  server.close();
  server.closeAllConnections();
  await app?.close();
  await db.end();
  globalThis.fetch = localFetch;
}
// The compiled app owns a separate idle PostgreSQL pool in this disposable child.
process.exit(process.exitCode ?? 0);
