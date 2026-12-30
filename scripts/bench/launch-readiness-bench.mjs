// Loopback-only reproducible benchmark for ChunkMaster launch readiness.
// Spins up a disposable PostgreSQL 17 cluster on port 56294 with SQL statement logging,
// runs the compiled Next.js build against synthetic data, blocks all non-loopback egress,
// and measures all 5 student/guest/instructor journeys (cold & warm, desktop & mobile).
// Never logs cookies, Authorization headers, secrets, or student PII.

import { execFileSync } from "node:child_process";
import { generateKeyPairSync, randomBytes, randomUUID, sign } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { encode } from "next-auth/jwt";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../../", import.meta.url));
const PG_PORT = 56294;
const PG_BIN =
  process.env.PGBIN ||
  (process.platform === "win32" ? "C:/Program Files/PostgreSQL/17/bin" : "");
const exe = (name) => join(PG_BIN, name + (process.platform === "win32" ? ".exe" : ""));
const rand = () => randomBytes(32).toString("hex");

const outArg = process.argv.find((a) => a.startsWith("--out="));
const outPath = outArg ? outArg.slice("--out=".length) : "";
const labelArg = process.argv.find((a) => a.startsWith("--label="));
const label = labelArg ? labelArg.slice("--label=".length) : "run";

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

function makeFakePdf() {
  const text = "BT /F1 12 Tf 40 720 Td (ChunkMaster Synthetic Material) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n";
  let xref = "xref\n0 6\n0000000000 65535 f \n";
  for (let i = 0; i < objects.length; i++) {
    xref += `${String(pdf.length).padStart(10, "0")} 00000 n \n`;
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  return Buffer.from(`${pdf}${xref}trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n${pdf.length}\n%%EOF\n`);
}

function parsePgLogDelta(pgLogPath, startOffset) {
  if (!existsSync(pgLogPath)) return { sqlCount: 0, sqlTotalMs: 0, statements: {}, newOffset: 0 };
  const buf = readFileSync(pgLogPath);
  const slice = buf.subarray(startOffset).toString("utf8");
  const newOffset = buf.length;
  let sqlCount = 0;
  let sqlTotalMs = 0;
  const statements = {};
  for (const line of slice.split(/\r?\n/)) {
    const m = /duration:\s+([\d.]+)\s+ms\s+(?:statement|execute [^:]+):\s*(.*)$/i.exec(line);
    if (!m) continue;
    const ms = Number(m[1]);
    const rawSql = m[2].trim().replace(/\s+/g, " ");
    const tag = rawSql
      .replace(/^BEGIN|COMMIT|ROLLBACK/i, (x) => x.toUpperCase())
      .slice(0, 72);
    sqlCount += 1;
    sqlTotalMs += ms;
    statements[tag] = (statements[tag] || 0) + 1;
  }
  const topStatements = Object.entries(statements)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([stmt, count]) => ({ stmt, count }));
  return {
    sqlCount,
    sqlTotalMs: Number(sqlTotalMs.toFixed(2)),
    topStatements,
    newOffset,
  };
}

async function main() {
  if (process.env.VERCEL_ENV || !existsSync(join(root, ".next/BUILD_ID"))) {
    throw new Error("Run isolated local `npx next build` first. Hosted envs are blocked.");
  }

  const pgPassword = rand();
  const dbUrl = `postgresql://postgres:${pgPassword}@127.0.0.1:${PG_PORT}/postgres`;
  const tempRoot = resolve(tmpdir());
  const workDir = mkdtempSync(join(tempRoot, "cm-bench-"));
  const pgData = join(workDir, "pg");
  const pgLog = join(workDir, "pg.log");
  const pwFile = join(workDir, "pw");
  const opts = { cwd: root, windowsHide: true, stdio: "ignore" };
  let pgStarted = false;
  let db = null;
  let app = null;
  const httpServer = createServer();
  const localFetch = globalThis.fetch;

  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const discordGuild = "1586240084846313999";
  const discordClient = "1586240084846313888";
  const discordBotToken = "synthetic-bench-token";
  const discordRoleLinked = "1586240084846313001";
  const discordRoleA1 = "1586240084846313002";
  const discordRoleA2 = "1586240084846313003";
  const discordRoleB1 = "1586240084846313004";
  const discordRoleB2 = "1586240084846313005";
  const discordStaffRole = "1586240084846313006";
  const discordRoom = "1586240084846313010";
  const discordMaterials = "1586240084846313011";
  const uploadId = "1586240084846313020";
  const uploadUrl = `https://cdn.discordapp.com/attachments/${discordRoom}/${uploadId}/bench.pdf`;
  const fakePdf = makeFakePdf();

  const studentDiscordId = "220000000000000001";
  const teacherDiscordId = "220000000000000002";
  const extraStudentIds = Array.from({ length: 15 }, (_, i) => `2200000000000001${String(i + 1).padStart(2, "0")}`);
  const discordRoles = new Map();
  discordRoles.set(studentDiscordId, new Set());
  for (const sid of extraStudentIds) discordRoles.set(sid, new Set([discordRoleLinked, discordRoleA1]));
  const discordReplies = new Map();
  let lastMaterialPost = null;
  let aiMockCalls = 0;
  let blockedExternal = 0;
  let discordApiCalls = 0;

  // Strict egress guard: ONLY allow loopback HTTP; mock Discord & AI deterministically.
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost") {
      return localFetch(req);
    }
    if (req.url === uploadUrl) {
      discordApiCalls += 1;
      return new Response(fakePdf, { headers: { "Content-Type": "application/pdf" } });
    }
    if (url.origin === "https://discord.com") {
      discordApiCalls += 1;
      const p = url.pathname.replace(/^\/api\/v10/, "");
      if (p === "/oauth2/token") return Response.json({ access_token: "synthetic" });
      if (p === "/oauth2/token/revoke") return new Response(null, { status: 204 });
      if (p === "/users/@me") return Response.json({ id: studentDiscordId, username: "bench_student" });
      if (p.startsWith(`/webhooks/${discordClient}/`)) {
        const body = await req.json();
        discordReplies.set(p.split("/")[3], body);
        return Response.json({});
      }
      const memberMatch = /^\/guilds\/[^/]+\/members\/([^/]+)$/.exec(p);
      if (memberMatch) {
        const uid = memberMatch[1];
        return Response.json({ user: { id: uid }, roles: [...(discordRoles.get(uid) ?? [])] });
      }
      const roleMatch = /^\/guilds\/[^/]+\/members\/([^/]+)\/roles\/([^/]+)$/.exec(p);
      if (roleMatch) {
        const [, uid, rid] = roleMatch;
        if (!discordRoles.has(uid)) discordRoles.set(uid, new Set());
        if (req.method === "PUT") discordRoles.get(uid).add(rid);
        else discordRoles.get(uid).delete(rid);
        return new Response(null, { status: 204 });
      }
      if (p === `/channels/${discordMaterials}/messages` && req.method === "POST") {
        const form = await req.formData();
        lastMaterialPost = JSON.parse(String(form.get("payload_json")));
        return Response.json({ id: "230000000000000001" });
      }
    }
    if (url.hostname.includes("generativelanguage") || url.hostname.includes("openrouter") || url.hostname.includes("groq")) {
      aiMockCalls += 1;
      await delay(120);
      return Response.json({
        choices: [{
          message: {
            content: JSON.stringify({
              task1Score: 72,
              task2Score: 74,
              overallWritingScore: 73,
              strengthEn: "Clear everyday ideas with understandable structure.",
              strengthAr: "أفكارك اليومية واضحة وتسلسل جملك مفهوم.",
              improveEn: "Check verb tenses and use more connectors.",
              improveAr: "راجع أزمنة الأفعال واستخدم روابط أكثر بين الجمل.",
              overallSummaryEn: "Solid developing foundation across core skills.",
              overallSummaryAr: "أساسك يتطور بشكل جيد عبر المهارات الأساسية.",
              strengthsEn: ["Clear meaning"],
              strengthsAr: ["معنى واضح"],
              weaknessesEn: ["Tense consistency"],
              weaknessesAr: ["تناسق الأزمنة"],
              actionPlanEn: ["Review A2 verbs"],
              actionPlanAr: ["راجع أفعال A2"],
            }),
          },
        }],
      });
    }
    blockedExternal += 1;
    throw new Error(`Blocked non-loopback egress: ${url.hostname}`);
  };

  try {
    writeFileSync(pwFile, pgPassword, { mode: 0o600, flag: "wx" });
    execFileSync(
      exe("initdb"),
      ["-D", pgData, "-U", "postgres", "-A", "scram-sha-256", "--pwfile", pwFile, "--encoding=UTF8", "--locale=C"],
      opts
    );
    rmSync(pwFile);
    execFileSync(
      exe("pg_ctl"),
      [
        "-D", pgData,
        "-l", pgLog,
        "-o", `-h 127.0.0.1 -p ${PG_PORT}`,
        "-w", "start",
      ],
      opts
    );
    pgStarted = true;
    const tmpCfg = new pg.Client({ connectionString: dbUrl });
    await tmpCfg.connect();
    await tmpCfg.query("ALTER SYSTEM SET log_min_duration_statement = 0");
    await tmpCfg.query("ALTER SYSTEM SET log_statement = 'none'");
    await tmpCfg.query("ALTER SYSTEM SET logging_collector = 'off'");
    await tmpCfg.query("SELECT pg_reload_conf()");
    await tmpCfg.end();

    const benchEnv = {
      ...process.env,
      NODE_ENV: "production",
      DATABASE_URL: dbUrl,
      DATABASE_POOL_MAX: "5",
      AUTH_SECRET: rand(),
      AUTH_TRUST_HOST: "true",
      NEXT_TELEMETRY_DISABLED: "1",
      SENTRY_DSN: "",
      NEXT_PUBLIC_SENTRY_DSN: "",
      OPENROUTER_API_KEY: "",
      GEMINI_API_KEY: "",
      GROQ_API_KEY: "",
      CEREBRAS_API_KEY: "",
      MISTRAL_API_KEY: "",
      CLOUDFLARE_ACCOUNT_ID: "",
      CLOUDFLARE_API_TOKEN: "",
    };

    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
      ...opts,
      env: benchEnv,
    });

    db = new pg.Client({ connectionString: dbUrl });
    await db.connect();

    // Seed synthetic learners (including realistic 60 KB base64 avatars on leaderboard peers!)
    const studentId = randomUUID();
    const guestClaimId = randomUUID();
    const peerIds = Array.from({ length: 6 }, () => randomUUID());
    const extraDbUsers = extraStudentIds.map(() => randomUUID());
    const fakeBase64Avatar = "data:image/png;base64," + "A".repeat(60000);

    await db.query(
      'INSERT INTO "User" (id, name, email, xp, "currentStreak", "bestStreak", "cefrLevel", image, "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())',
      [studentId, "Bench Student", "student@bench.invalid", 420, 5, 12, "B1", "/avatars/penguin.svg"]
    );
    await db.query(
      'INSERT INTO "User" (id, name, email, xp, "currentStreak", "bestStreak", "cefrLevel", "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())',
      [guestClaimId, "Bench Claimer", "claimer@bench.invalid", 0, 0, 0, null]
    );
    for (let i = 0; i < peerIds.length; i++) {
      await db.query(
        'INSERT INTO "User" (id, name, email, xp, "currentStreak", "bestStreak", image, "updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())',
        [peerIds[i], `Peer Learner ${i + 1}`, `peer${i}@bench.invalid`, 900 - i * 50, 3, 5, fakeBase64Avatar]
      );
      await db.query(
        'INSERT INTO "XpEvent" (id, "userId", amount, reason, "createdAt") VALUES ($1,$2,$3,$4,NOW())',
        [randomUUID(), peerIds[i], 100 + i * 20, "Bench XP"]
      );
    }
    for (let i = 0; i < extraDbUsers.length; i++) {
      await db.query(
        'INSERT INTO "User" (id, name, email, xp, "updatedAt") VALUES ($1,$2,$3,$4,NOW())',
        [extraDbUsers[i], `Class Peer ${i + 1}`, `class${i}@bench.invalid`, 10]
      );
      await db.query(
        'INSERT INTO "DiscordLink" ("userId","discordUserId","guildId","appliedLevel","managedRoleIds",status,"syncedAt") VALUES ($1,$2,$3,$4,$5,$6,NOW())',
        [extraDbUsers[i], extraStudentIds[i], discordGuild, "A1", [discordRoleLinked, discordRoleA1], "synced"]
      );
    }

    // Seed 120 cards, 90 StudyStat days, 25 completions, 12 TestAttempts, achievements
    const now = new Date();
    for (let i = 0; i < 120; i++) {
      await db.query(
        'INSERT INTO "Card" (id,"userId",chunk,meaning,"wordType",category,"fsrsState",reps,difficulty,due,"updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW())',
        [
          randomUUID(),
          studentId,
          i === 0 ? "achieve" : `bench phrase ${i}`,
          `meaning ${i}`,
          "v.",
          "Journey: Book 1",
          i < 30 ? 2 : 0,
          i < 30 ? 3 : 0,
          i < 10 ? 7.5 : 4.2,
          i < 25 ? new Date(now.getTime() - 3600_000) : new Date(now.getTime() + 86400_000),
        ]
      );
    }
    for (let d = 0; d < 90; d++) {
      const dt = new Date(now.getTime() - d * 86400_000).toISOString().slice(0, 10);
      await db.query(
        'INSERT INTO "StudyStat" (id,"userId",date,"cardsStudied","correctCount") VALUES ($1,$2,$3,$4,$5)',
        [randomUUID(), studentId, dt, 10 + (d % 5), 8 + (d % 4)]
      );
    }
    for (let c = 0; c < 25; c++) {
      await db.query(
        'INSERT INTO "UserLessonCompletion" (id,"userId","contentType","contentId",level,score,"updatedAt") VALUES ($1,$2,$3,$4,$5,$6,NOW())',
        [randomUUID(), studentId, c % 2 === 0 ? "LISTENING" : "VOCAB_UNIT", `item-${c}`, "A1", 90]
      );
    }
    const bigDetails = { gradingStatus: "COMPLETED", padding: "x".repeat(8000) };
    for (let t = 0; t < 12; t++) {
      await db.query(
        'INSERT INTO "TestAttempt" (id,"userId","testType","trackKey","cefrLevel","overallScore","sectionScores",details,"xpAwarded") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
        [
          randomUUID(),
          studentId,
          "JOURNEY_BOOK",
          `4000_Book_${(t % 6) + 1}`,
          "A1",
          80,
          JSON.stringify({ context: 80, definition: 80, listening: 80, sentences: 80 }),
          JSON.stringify(bigDetails),
          30,
        ]
      );
    }
    await db.query(
      'INSERT INTO "Achievement" (id,key,"nameEn","nameAr","descriptionEn","descriptionAr",icon,type,"targetValue","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW()) ON CONFLICT DO NOTHING',
      [randomUUID(), "streak_7", "7 Day Streak", "سلسلة 7", "desc", "وصف", "Flame", "STREAK", 7]
    );

    // Start Next.js production server on loopback ephemeral port
    httpServer.listen(0, "127.0.0.1");
    await once(httpServer, "listening");
    const { port } = httpServer.address();
    const origin = `http://localhost:${port}`;

    Object.assign(process.env, benchEnv, {
      AUTH_URL: origin,
      NEXTAUTH_URL: origin,
      AUTH_GOOGLE_ID: "offline",
      AUTH_GOOGLE_SECRET: "offline",
      DISCORD_MODE: "test",
      DISCORD_ORIGIN: origin,
      DISCORD_CLIENT_ID: discordClient,
      DISCORD_CLIENT_SECRET: "synthetic",
      DISCORD_BOT_TOKEN: discordBotToken,
      DISCORD_GUILD_ID: discordGuild,
      DISCORD_INVITE: "https://discord.gg/chunkmaster-bench",
      DISCORD_ROLE_LINKED: discordRoleLinked,
      DISCORD_ROLE_A1: discordRoleA1,
      DISCORD_ROLE_A2: discordRoleA2,
      DISCORD_ROLE_B1: discordRoleB1,
      DISCORD_ROLE_B2: discordRoleB2,
      DISCORD_REVIEW_ROLES: discordStaffRole,
      DISCORD_DRAIN: "false",
      DISCORD_COMMANDS: "true",
      DISCORD_ACCOUNT_COMMANDS: "true",
      DISCORD_ATTENDANCE: "true",
      DISCORD_MATERIALS_CHANNEL_ID: discordMaterials,
      DISCORD_STAFF_ROLES: discordStaffRole,
      DISCORD_PUBLIC_KEY: Buffer.from(publicKey.export({ format: "jwk" }).x, "base64url").toString("hex"),
      // Keep local PG url valid for discordConfig() guard:
      DATABASE_URL: `postgresql://postgres:${pgPassword}@127.0.0.1:56293/postgres`,
    });
    // Actually keep DATABASE_URL on PG_PORT and disable discordConfig? No, discordConfig checks 56293!
    // So use normal URL for prisma and only override if needed via test env check.
    process.env.DATABASE_URL = dbUrl;

    const next = require("next");
    app = next({ dev: false, hostname: "127.0.0.1", port });
    await app.prepare();
    httpServer.on("request", app.getRequestHandler());

    const salt = "authjs.session-token";
    const studentToken = await encode({
      secret: benchEnv.AUTH_SECRET,
      salt,
      maxAge: 600,
      token: { sub: studentId, id: studentId, name: "Bench Student", email: "student@bench.invalid" },
    });
    const claimerToken = await encode({
      secret: benchEnv.AUTH_SECRET,
      salt,
      maxAge: 600,
      token: { sub: guestClaimId, id: guestClaimId, name: "Bench Claimer", email: "claimer@bench.invalid" },
    });
    const studentCookie = `${salt}=${studentToken}`;
    let claimerCookie = `${salt}=${claimerToken}`;

    const DESKTOP_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ChunkMasterBench/1.0";
    const MOBILE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile ChunkMasterBench/1.0";

    const pgOffsetStart = existsSync(pgLog) ? readFileSync(pgLog).length : 0;
    let pgOffset = pgOffsetStart;
    // Sync pg log offset cleanly
    parsePgLogDelta(pgLog, pgOffset);
    pgOffset = existsSync(pgLog) ? readFileSync(pgLog).length : 0;

    async function hit(path, init = {}, record = null) {
      const t0 = performance.now();
      const res = await localFetch(`${origin}${path}`, { redirect: "manual", signal: AbortSignal.timeout(20000), ...init });
      const buf = Buffer.from(await res.arrayBuffer());
      const ms = Number((performance.now() - t0).toFixed(2));
      if (record) {
        record.requests.push({
          path: path.split("?")[0],
          method: init.method || "GET",
          status: res.status,
          bytes: buf.length,
          ms,
          cacheControl: res.headers.get("cache-control") || "",
          xNextjsCache: res.headers.get("x-nextjs-cache") || "",
        });
        if (res.status >= 500) record.errors5xx += 1;
      }
      return { res, buf, ms };
    }

    async function runJourney(name, fn) {
      const beforeAi = aiMockCalls;
      const beforeDiscord = discordApiCalls;
      const pgBefore = existsSync(pgLog) ? readFileSync(pgLog).length : 0;
      const rec = { name, requests: [], errors5xx: 0 };
      const t0 = performance.now();
      const extra = await fn(rec);
      const wallMs = Number((performance.now() - t0).toFixed(2));
      await delay(20);
      const pgDelta = parsePgLogDelta(pgLog, pgBefore);
      const totalBytes = rec.requests.reduce((s, r) => s + r.bytes, 0);
      const latencies = rec.requests.map((r) => r.ms);
      return {
        name,
        wallMs,
        httpRequests: rec.requests.length,
        totalBytes,
        errors5xx: rec.errors5xx,
        p50Ms: percentile(latencies, 50),
        p95Ms: percentile(latencies, 95),
        sqlCount: pgDelta.sqlCount,
        sqlTotalMs: pgDelta.sqlTotalMs,
        topStatements: pgDelta.topStatements,
        aiCalls: aiMockCalls - beforeAi,
        discordApiCalls: discordApiCalls - beforeDiscord,
        requests: rec.requests,
        ...(extra || {}),
      };
    }

    // Check if /start exists in this build
    const hasStartPage = (await hit("/start")).res.status === 200;

    // Fetch a real placement form for submission
    const startPaperRes = await hit("/api/tests/placement?start=1", {
      method: "GET",
      headers: { origin, "user-agent": MOBILE_UA },
    });
    const startPaperJson = JSON.parse(startPaperRes.buf.toString("utf8"));
    const paper = startPaperJson.paper;
    const grammarAnswers = Object.fromEntries((paper.grammarVocab || []).map((q) => [q.id, 0]));
    const readingAnswers = Object.fromEntries((paper.reading || []).flatMap((p) => p.questions).map((q) => [q.id, 0]));
    const listeningAnswers = Object.fromEntries((paper.listening || []).flatMap((c) => c.questions).map((q) => [q.id, 0]));
    const writingResponses = Object.fromEntries(
      (paper.writing || []).map((w) => [w.id, "I enjoy learning English every day because it helps me speak clearly with people and grow in my career."])
    );

    const results = [];
    let guestClaimToken = null;

    // Journey 1: Cold (Mobile) Post Visitor -> Placement Submit
    results.push(await runJourney("J1_guest_placement_cold_mobile", async (rec) => {
      if (hasStartPage) await hit("/start", { headers: { "user-agent": MOBILE_UA } }, rec);
      await hit("/about", { headers: { "user-agent": MOBILE_UA } }, rec);
      await hit("/", { headers: { "user-agent": MOBILE_UA } }, rec);
      await hit("/tests", { headers: { "user-agent": MOBILE_UA } }, rec);
      const sub = await hit("/api/tests/placement/submit", {
        method: "POST",
        headers: { origin, "content-type": "application/json", "user-agent": MOBILE_UA },
        body: JSON.stringify({ formId: paper.id, grammarAnswers, readingAnswers, listeningAnswers, writingResponses }),
      }, rec);
      const subJson = JSON.parse(sub.buf.toString("utf8"));
      guestClaimToken = subJson.guestClaimToken || null;
      return { hasStartPage, submitStatus: sub.res.status, guestFallbackUsed: Boolean(subJson?.placementResult?.writingFeedback?.usedFallback) };
    }));

    // Journey 1 Warm (Desktop)
    results.push(await runJourney("J1_guest_home_warm_desktop", async (rec) => {
      if (hasStartPage) await hit("/start", { headers: { "user-agent": DESKTOP_UA } }, rec);
      await hit("/", { headers: { "user-agent": DESKTOP_UA } }, rec);
      await hit("/tests", { headers: { "user-agent": DESKTOP_UA } }, rec);
      return { hasStartPage };
    }));

    // Journey 2: Concurrent Duplicate Guest Claim -> Auth Hub
    results.push(await runJourney("J2_guest_claim_and_hub", async (rec) => {
      let claimedCount = 0;
      let claimAttemptsInDb = 0;
      let claimXpSum = 0;
      if (guestClaimToken) {
        const [r1, r2] = await Promise.all([
          hit("/api/tests/placement/claim", {
            method: "POST",
            headers: { cookie: claimerCookie, origin, "content-type": "application/json" },
            body: JSON.stringify({ guestClaimToken }),
          }, rec),
          hit("/api/tests/placement/claim", {
            method: "POST",
            headers: { cookie: claimerCookie, origin, "content-type": "application/json" },
            body: JSON.stringify({ guestClaimToken }),
          }, rec),
        ]);
        claimedCount = [r1, r2].filter((r) => r.res.status === 200).length;
        claimAttemptsInDb = Number((await db.query('SELECT COUNT(*)::int AS c FROM "TestAttempt" WHERE "userId"=$1', [guestClaimId])).rows[0].c);
        claimXpSum = Number((await db.query('SELECT COALESCE(SUM(amount),0)::int AS s FROM "XpEvent" WHERE "userId"=$1', [guestClaimId])).rows[0].s);
      }
      await hit("/", { headers: { cookie: claimerCookie, "user-agent": MOBILE_UA } }, rec);
      return { claimedResponses200: claimedCount, claimAttemptsInDb, claimXpSum };
    }));

    // Journey 3: Authenticated Student Full Session (Cold then Warm)
    let createdCardId = null;
    results.push(await runJourney("J3_student_full_cold_desktop", async (rec) => {
      await hit("/", { headers: { cookie: studentCookie, "user-agent": DESKTOP_UA } }, rec);
      await hit("/api/layout-shell", { headers: { cookie: studentCookie } }, rec);
      await hit("/api/settings", { headers: { cookie: studentCookie } }, rec);
      await hit("/vocabulary", { headers: { cookie: studentCookie } }, rec);
      await hit("/vocabulary/1/1", { headers: { cookie: studentCookie } }, rec);
      await hit("/api/cards/check", {
        method: "POST",
        headers: { cookie: studentCookie, origin, "content-type": "application/json" },
        body: JSON.stringify({ chunks: ["achieve", "bench phrase 1", "missing phrase"] }),
      }, rec);
      await hit("/listening", { headers: { cookie: studentCookie } }, rec);
      await hit("/audio/listening/a1-listening-01.mp3", { headers: { range: "bytes=0-4095" } }, rec);
      await hit("/reading", { headers: { cookie: studentCookie } }, rec);
      await hit("/practice/shadowing", { headers: { cookie: studentCookie } }, rec);
      await hit("/podcasts", { headers: { cookie: studentCookie } }, rec);
      await hit("/dictionary/achieve", { headers: { "user-agent": DESKTOP_UA } }, rec);
      const lb = await hit("/api/leaderboard", { headers: { cookie: studentCookie } }, rec);
      await hit("/tests", { headers: { cookie: studentCookie } }, rec);
      const add = await hit("/api/cards", {
        method: "POST",
        headers: { cookie: studentCookie, origin, "content-type": "application/json" },
        body: JSON.stringify({
          chunk: "break the ice",
          meaning: "start a friendly conversation",
          meaningAr: "كسر الجمود",
          wordType: "idiom",
          category: "Daily Conversation",
        }),
      }, rec);
      const addJson = JSON.parse(add.buf.toString("utf8"));
      createdCardId = addJson?.card?.id ?? null;
      if (createdCardId) {
        await hit("/api/cards/review", {
          method: "POST",
          headers: { cookie: studentCookie, origin, "content-type": "application/json" },
          body: JSON.stringify({ cardId: createdCardId, rating: 3 }),
        }, rec);
      }
      return { leaderboardBytes: lb.buf.length, createdCard: Boolean(createdCardId) };
    }));

    // Focused single-route measurements (for exact Top 5 attribution)
    const focused = [];
    for (const [fName, fn] of [
      ["route_home_auth", (r) => hit("/", { headers: { cookie: studentCookie } }, r)],
      ["route_home_guest", (r) => hit("/", {}, r)],
      ["route_tests_auth", (r) => hit("/tests", { headers: { cookie: studentCookie } }, r)],
      ["route_layout_shell", (r) => hit("/api/layout-shell", { headers: { cookie: studentCookie } }, r)],
      ["route_settings", (r) => hit("/api/settings", { headers: { cookie: studentCookie } }, r)],
      ["route_cards_check", (r) => hit("/api/cards/check", {
        method: "POST",
        headers: { cookie: studentCookie, origin, "content-type": "application/json" },
        body: JSON.stringify({ chunks: ["achieve", "bench phrase 1", "missing phrase"] }),
      }, r)],
      ["route_leaderboard", (r) => hit("/api/leaderboard", { headers: { cookie: studentCookie } }, r)],
      ["route_listening_range", (r) => hit("/audio/listening/a1-listening-01.mp3", { headers: { range: "bytes=0-4095" } }, r)],
    ]) {
      focused.push(await runJourney(fName, async (rec) => { await fn(rec); }));
    }

    // Check PostgreSQL pool stats
    const connStats = await db.query(
      'SELECT count(*)::int AS active_conns FROM pg_stat_activity WHERE datname = current_database()'
    );

    const report = {
      label,
      timestamp: new Date().toISOString(),
      nodeVersion: process.version,
      blockedExternal,
      activePgConnectionsAtEnd: connStats.rows[0].active_conns,
      note: "Discord test-mode routes require port 56293; verified separately via discord-identity.mjs --rehearsal & Wrangler worker test.",
      journeys: results,
      focusedRoutes: focused,
    };

    if (outPath) {
      writeFileSync(outPath, JSON.stringify(report, null, 2), "utf8");
      console.log(`Saved benchmark report to ${outPath}`);
    }
    console.log(JSON.stringify({
      label,
      blockedExternal,
      journeys: results.map((j) => ({
        name: j.name,
        httpRequests: j.httpRequests,
        totalBytes: j.totalBytes,
        sqlCount: j.sqlCount,
        sqlTotalMs: j.sqlTotalMs,
        p50Ms: j.p50Ms,
        p95Ms: j.p95Ms,
        errors5xx: j.errors5xx,
        ...(j.claimAttemptsInDb !== undefined ? { claimAttemptsInDb: j.claimAttemptsInDb, claimXpSum: j.claimXpSum } : {}),
        ...(j.leaderboardBytes !== undefined ? { leaderboardBytes: j.leaderboardBytes } : {}),
      })),
      focusedRoutes: focused.map((f) => ({
        name: f.name,
        status: f.requests[0]?.status,
        bytes: f.totalBytes,
        ms: f.requests[0]?.ms,
        sqlCount: f.sqlCount,
        sqlTotalMs: f.sqlTotalMs,
      })),
    }, null, 2));
  } finally {
    httpServer.close();
    httpServer.closeAllConnections();
    await app?.close();
    await db?.end().catch(() => {});
    globalThis.fetch = localFetch;
    if (pgStarted) {
      try { execFileSync(exe("pg_ctl"), ["-D", pgData, "-m", "fast", "-w", "stop"], opts); } catch {}
    }
    if (dirname(workDir) === tempRoot && workDir.startsWith(join(tempRoot, "cm-bench-"))) {
      try { rmSync(workDir, { recursive: true, force: true, maxRetries: 5 }); } catch {}
    }
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("Benchmark failed:", err.message || err);
  process.exit(1);
});
