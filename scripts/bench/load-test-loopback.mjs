// Loopback-ONLY staged load test (1 -> 5 -> 10 -> 25 -> 50 -> 100 optional).
// Hard-blocks every non-loopback host and refuses redirects before sending any packet.
// Uses a fresh disposable PostgreSQL 17 cluster on port 56295 with synthetic data only.

import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { encode } from "next-auth/jwt";
import { runStudyStages } from "./study-stages.mjs";

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../../", import.meta.url));
const PG_PORT = 56295;
const PG_BIN =
  process.env.PGBIN ||
  (process.platform === "win32" ? "C:/Program Files/PostgreSQL/17/bin" : "");
const exe = (name) => join(PG_BIN, name + (process.platform === "win32" ? ".exe" : ""));
const rand = () => randomBytes(32).toString("hex");

const outArg = process.argv.find((a) => a.startsWith("--out="));
const outPath = outArg ? outArg.slice("--out=".length) : "";

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost"]);
function assertLoopbackUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (!LOOPBACK_HOSTS.has(parsed.hostname)) {
    throw new Error(`ABORTED: non-loopback target blocked (${parsed.hostname})`);
  }
}

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return Number(sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)].toFixed(2));
}

async function main() {
  const buildOnly = process.argv.includes("--study-build");
  if (process.env.VERCEL_ENV || (!buildOnly && !existsSync(join(root, ".next/BUILD_ID")))) {
    throw new Error("Build locally first with isolated `npx next build`.");
  }

  const pgPassword = rand();
  const dbUrl = `postgresql://postgres:${pgPassword}@127.0.0.1:${PG_PORT}/postgres`;
  const tempRoot = resolve(tmpdir());
  const workDir = mkdtempSync(join(tempRoot, "cm-load-"));
  const pgData = join(workDir, "pg");
  const pwFile = join(workDir, "pw");
  const opts = { cwd: root, windowsHide: true, stdio: "ignore" };
  let pgStarted = false;
  let db = null;
  let app = null;
  const httpServer = createServer();
  const localFetch = globalThis.fetch;

  // Hard egress blocker
  globalThis.fetch = async (input, init) => {
    const req = new Request(input, init);
    assertLoopbackUrl(req.url);
    return localFetch(req);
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
      ["-D", pgData, "-l", join(workDir, "pg.log"), "-o", `-h 127.0.0.1 -p ${PG_PORT}`, "-w", "start"],
      opts
    );
    pgStarted = true;

    const loadEnv = {
      ...process.env,
      NODE_ENV: "production",
      DATABASE_URL: dbUrl,
      DIRECT_URL: dbUrl,
      DATABASE_POOL_MAX: process.argv.includes("--study") ? "3" : "5",
      AUTH_SECRET: rand(),
      AUTH_TRUST_HOST: "true",
      NEXT_TELEMETRY_DISABLED: "1",
      SENTRY_DSN: "",
      NEXT_PUBLIC_SENTRY_DSN: "",
      PLACEMENT_AI_PRESSURE_MODE: "heuristic",
      GEMINI_API_KEY: "",
      OPENROUTER_API_KEY: "",
      GROQ_API_KEY: "",
      CEREBRAS_API_KEY: "",
      MISTRAL_API_KEY: "",
      CLOUDFLARE_ACCOUNT_ID: "",
      CLOUDFLARE_API_TOKEN: "",
      DISCORD_MODE: "",
    };

    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], {
      ...opts,
      env: loadEnv,
    });

    if (buildOnly) {
      execFileSync(process.execPath, ["node_modules/next/dist/bin/next", "build"], {
        ...opts,
        env: { ...loadEnv, SENTRY_AUTH_TOKEN: "" },
        stdio: "inherit",
      });
      return;
    }

    if (process.argv.includes("--study-integration")) {
      execFileSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "--config", "vitest.study-local.config.ts"], {
        ...opts,
        env: { ...loadEnv, NODE_ENV: "test", API_BUDGET_MODE: "local", DEEPGRAM_API_KEY: "" },
        stdio: "inherit",
      });
      return;
    }

    db = new pg.Client({ connectionString: dbUrl });
    await db.connect();

    // Seed 2 distinct synthetic students to verify zero cross-account leakage
    const u1 = randomUUID();
    const u2 = randomUUID();
    await db.query(
      'INSERT INTO "User" (id, name, email, xp, "cefrLevel", "updatedAt") VALUES ($1,$2,$3,$4,$5,NOW()),($6,$7,$8,$9,$10,NOW())',
      [u1, "Load User One", "u1@load.invalid", 111, "A2", u2, "Load User Two", "u2@load.invalid", 222, "B1"]
    );
    for (let i = 0; i < 40; i++) {
      await db.query(
        'INSERT INTO "Card" (id,"userId",chunk,meaning,"wordType",category,"updatedAt") VALUES ($1,$2,$3,$4,$5,$6,NOW())',
        [randomUUID(), i % 2 === 0 ? u1 : u2, i === 0 ? "alpha" : `word-${i}`, `m-${i}`, "n.", "Daily Conversation"]
      );
    }

    httpServer.listen(0, "127.0.0.1");
    await once(httpServer, "listening");
    const { port } = httpServer.address();
    const origin = `http://localhost:${port}`;
    Object.assign(process.env, loadEnv, { AUTH_URL: origin, NEXTAUTH_URL: origin });

    const next = require("next");
    app = next({ dev: false, hostname: "127.0.0.1", port });
    await app.prepare();
    httpServer.on("request", app.getRequestHandler());

    const salt = "authjs.session-token";
    if (process.argv.includes("--study")) {
      assertLoopbackUrl(origin);
      const stages = await runStudyStages({
        db, origin, salt, secret: loadEnv.AUTH_SECRET, percentile,
        paced: process.argv.includes("--paced"),
      });
      if (outPath) writeFileSync(outPath, JSON.stringify(stages, null, 2));
      if (stages.some(stage => !stage.passed)) process.exitCode = 1;
      return;
    }
    const c1 = `${salt}=${await encode({ secret: loadEnv.AUTH_SECRET, salt, maxAge: 600, token: { sub: u1, id: u1, name: "Load User One", email: "u1@load.invalid" } })}`;
    const c2 = `${salt}=${await encode({ secret: loadEnv.AUTH_SECRET, salt, maxAge: 600, token: { sub: u2, id: u2, name: "Load User Two", email: "u2@load.invalid" } })}`;

    // Warm-up check + cross-account isolation check
    const paperRes = await localFetch(`${origin}/api/tests/placement?start=1`, { redirect: "error" });
    const paper = (await paperRes.json()).paper;
    const grammarAnswers = Object.fromEntries(paper.grammarVocab.map((q) => [q.id, 0]));
    const readingAnswers = Object.fromEntries(paper.reading.flatMap((p) => p.questions).map((q) => [q.id, 0]));
    const listeningAnswers = Object.fromEntries(paper.listening.flatMap((c) => c.questions).map((q) => [q.id, 0]));
    const writingResponses = Object.fromEntries(paper.writing.map((w) => [w.id, "Learning English helps me communicate with others every day."]));

    // Cross-account isolation check
    const [shell1, shell2] = await Promise.all([
      localFetch(`${origin}/api/layout-shell`, { headers: { cookie: c1 }, redirect: "error" }).then((r) => r.json()),
      localFetch(`${origin}/api/layout-shell`, { headers: { cookie: c2 }, redirect: "error" }).then((r) => r.json()),
    ]);
    const crossAccountLeak =
      shell1?.user?.email !== "u1@load.invalid" || shell2?.user?.email !== "u2@load.invalid";

    // Stages: 1 -> 5 -> 10 -> 25 -> 50 -> 100 (stop on degradation)
    const stageCounts = [1, 5, 10, 25, 50, 100];
    const stages = [];
    let abortedReason = null;

    for (const concurrency of stageCounts) {
      const latencies = [];
      let status2xx = 0;
      let status429 = 0;
      let status5xx = 0;
      let networkErr = 0;
      const tStart = performance.now();

      await Promise.all(
        Array.from({ length: concurrency }, async (_, idx) => {
          const fakeIp = `10.0.${Math.floor(idx / 250)}.${(idx % 250) + 1}`;
          const mode = idx % 5;
          const url =
            mode === 0 ? `${origin}/start` :
            mode === 1 ? `${origin}/` :
            mode === 2 ? `${origin}/tests` :
            mode === 3 ? `${origin}/api/cards/check` :
            `${origin}/api/tests/placement/submit`;
          const init =
            mode === 3
              ? {
                  method: "POST",
                  headers: { cookie: idx % 2 === 0 ? c1 : c2, origin, "content-type": "application/json" },
                  body: JSON.stringify({ chunks: ["alpha", "word-1", "missing"] }),
                  redirect: "error",
                  signal: AbortSignal.timeout(15000),
                }
              : mode === 4
                ? {
                    method: "POST",
                    headers: { origin, "content-type": "application/json", "x-real-ip": fakeIp },
                    body: JSON.stringify({ formId: paper.id, grammarAnswers, readingAnswers, listeningAnswers, writingResponses }),
                    redirect: "error",
                    signal: AbortSignal.timeout(15000),
                  }
                : {
                    headers: mode === 1 && idx % 2 === 0 ? { cookie: c1 } : {},
                    redirect: "error",
                    signal: AbortSignal.timeout(15000),
                  };

          const t0 = performance.now();
          try {
            assertLoopbackUrl(url);
            const res = await localFetch(url, init);
            await res.arrayBuffer();
            latencies.push(performance.now() - t0);
            if (res.status >= 200 && res.status < 300) status2xx += 1;
            else if (res.status === 429) status429 += 1;
            else if (res.status >= 500) status5xx += 1;
          } catch {
            networkErr += 1;
            latencies.push(performance.now() - t0);
          }
        })
      );

      const wallMs = Number((performance.now() - tStart).toFixed(2));
      const pgConns = Number(
        (await db.query("SELECT count(*)::int AS c FROM pg_stat_activity WHERE datname=current_database()")).rows[0].c
      );
      const memMB = Math.round(process.memoryUsage().rss / (1024 * 1024));
      const p50 = percentile(latencies, 50);
      const p95 = percentile(latencies, 95);
      const max = percentile(latencies, 100);
      stages.push({ concurrency, wallMs, status2xx, status429, status5xx, networkErr, p50Ms: p50, p95Ms: p95, maxMs: max, pgConns, rssMB: memMB });

      if (status5xx / concurrency > 0.02 || networkErr > 0 || p95 > 5000) {
        abortedReason = `Stopped after concurrency=${concurrency} (5xx=${status5xx}, netErr=${networkErr}, p95=${p95}ms)`;
        break;
      }
      await delay(200);
    }

    const report = {
      timestamp: new Date().toISOString(),
      crossAccountLeak,
      abortedReason,
      stages,
    };

    if (outPath) writeFileSync(outPath, JSON.stringify(report, null, 2), "utf8");
    console.log(JSON.stringify(report, null, 2));
    if (crossAccountLeak || abortedReason || stages.some(s => s.status2xx + s.status429 !== s.concurrency)) {
      process.exitCode = 1;
    }
  } finally {
    httpServer.close();
    httpServer.closeAllConnections();
    await app?.close();
    await db?.end().catch(() => {});
    globalThis.fetch = localFetch;
    if (pgStarted) {
      try { execFileSync(exe("pg_ctl"), ["-D", pgData, "-m", "fast", "-w", "stop"], opts); } catch {}
    }
    if (dirname(workDir) === tempRoot && workDir.startsWith(join(tempRoot, "cm-load-"))) {
      try { rmSync(workDir, { recursive: true, force: true, maxRetries: 5 }); } catch {}
    }
  }
}

main().then(() => process.exit(process.exitCode ?? 0)).catch((err) => {
  console.error("Load test failed:", err.message || err);
  process.exit(1);
});
