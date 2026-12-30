// Automated local E2E test against the REAL Wrangler-bundled Worker (`dist/index.js`).
// Bundles via `wrangler deploy --dry-run`, loads the exact ES module bundle inside Node 22
// Web-Fetch API over loopback HTTP (fallback when cached Windows `workerd.exe` is truncated/EFTYPE),
// and tests all 16 commands, security guards, replay dedupe, >10 MB PDF rejection, and signed relay.

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { generateKeyPairSync, sign } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const require = createRequire(import.meta.url);
const WRANGLER_BIN = process.env.WRANGLER_BIN || join(
  require.resolve("wrangler/package.json"), "..", "bin", "wrangler.js"
);

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const PUBLIC_KEY_HEX = Buffer.from(
  publicKey.export({ format: "jwk" }).x,
  "base64url"
).toString("hex");

const CLIENT_ID = "1586240084846313888";
const GUILD_ID = "1586240084846313999";
const CHANNEL_ID = "1586240084846313010";
const MATERIALS_ID = "1586240084846313011";
const LINKED_ROLE = "1586240084846313001";
const A1_ROLE = "1586240084846313002";
const A2_ROLE = "1586240084846313003";
const B1_ROLE = "1586240084846313004";
const B2_ROLE = "1586240084846313005";
const STAFF_ROLE = "1586240084846313006";
const STUDENT_ID = "220000000000000001";
const TEACHER_ID = "220000000000000002";
const INTERNAL_SECRET = "w".repeat(48);

async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function main() {
  const outDir = mkdtempSync(join(tmpdir(), "cm-worker-bundle-"));
  const mockServer = createServer();
  const workerServer = createServer();

  try {
    // 1. Bundle with REAL Wrangler (offline --dry-run)
    execFileSync(
      process.execPath,
      [
        WRANGLER_BIN,
        "deploy",
        "--dry-run",
        "--outdir", outDir,
        "--config", join(process.cwd(), "workers", "discord-bot", "wrangler.toml"),
      ],
      {
        cwd: process.cwd(),
        env: { ...process.env, WRANGLER_HIDE_BANNER: "true", WRANGLER_SEND_METRICS: "false" },
        stdio: "ignore",
      }
    );
    const bundlePath = join(outDir, "index.js");
    assert.ok(existsSync(bundlePath), "Wrangler dry-run must produce index.js");

    const bundleMod = await import(pathToFileURL(bundlePath).href);
    const worker = bundleMod.default;
    assert.equal(typeof worker?.fetch, "function", "Bundled Worker must export default.fetch");

    const replies = new Map();
    let relayHits = 0;

    // 2. Mock loopback server for fake Discord webhooks + fake Next.js signed relay
    mockServer.on("request", async (req, res) => {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      const raw = await readBody(req);

      if (url.pathname === "/api/discord/internal/execute" && req.method === "POST") {
        relayHits += 1;
        assert.ok(req.headers["x-cm-relay-signature"], "Relay request must be HMAC-signed");
        assert.ok(req.headers["x-cm-relay-timestamp"], "Relay request must include timestamp");
        const body = JSON.parse(raw.toString("utf8"));
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            reply: {
              content: `RELAY_OK:${body.job?.kind}`,
              components: [],
              allowed_mentions: { parse: [] },
            },
          })
        );
        return;
      }

      if (url.pathname.startsWith(`/webhooks/${CLIENT_ID}/`) && req.method === "PATCH") {
        const token = url.pathname.split("/")[3];
        replies.set(token, JSON.parse(raw.toString("utf8")));
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end("{}");
        return;
      }

      res.writeHead(404);
      res.end();
    });
    mockServer.listen(0, "127.0.0.1");
    await once(mockServer, "listening");
    const mockBase = `http://127.0.0.1:${mockServer.address().port}`;

    const env = {
      DISCORD_COMMANDS: "true",
      DISCORD_DRAIN: "false",
      DISCORD_PUBLIC_KEY: PUBLIC_KEY_HEX,
      DISCORD_CLIENT_ID: CLIENT_ID,
      DISCORD_GUILD_ID: GUILD_ID,
      DISCORD_BOT_TOKEN: "synthetic-local-token",
      DISCORD_ROLE_LINKED: LINKED_ROLE,
      DISCORD_ROLE_A1: A1_ROLE,
      DISCORD_ROLE_A2: A2_ROLE,
      DISCORD_ROLE_B1: B1_ROLE,
      DISCORD_ROLE_B2: B2_ROLE,
      DISCORD_REVIEW_ROLES: STAFF_ROLE,
      DISCORD_STAFF_ROLES: STAFF_ROLE,
      DISCORD_MATERIALS_CHANNEL_ID: MATERIALS_ID,
      DISCORD_ACCOUNT_COMMANDS: "true",
      DISCORD_ATTENDANCE: "true",
      DISCORD_INTERNAL_SECRET: INTERNAL_SECRET,
      SITE_ORIGIN: mockBase,
      DISCORD_API_BASE_LOCAL_ONLY: mockBase,
      WORKER_PDF_MODE: "relay",
      WORKER_RELAY_DISABLED: "false",
      WORKER_DAILY_HEAVY_LIMIT: "2000",
    };

    const waitUntilPromises = [];
    workerServer.on("request", async (req, res) => {
      const url = new URL(req.url || "/", `http://${req.headers.host || "127.0.0.1"}`);
      const body = req.method === "GET" || req.method === "HEAD" ? undefined : await readBody(req);
      const webReq = new Request(url.href, {
        method: req.method,
        headers: req.headers,
        body,
      });
      const webRes = await worker.fetch(webReq, env, {
        waitUntil: (p) => waitUntilPromises.push(p),
      });
      res.writeHead(webRes.status, Object.fromEntries(webRes.headers.entries()));
      const buf = Buffer.from(await webRes.arrayBuffer());
      res.end(buf);
    });
    workerServer.listen(0, "127.0.0.1");
    await once(workerServer, "listening");
    const workerBase = `http://127.0.0.1:${workerServer.address().port}`;

    let seq = 8000;
    async function sendSigned(name, opts = {}) {
      const id = opts.id ?? `70000000000000${++seq}`;
      const token = `tok_${id}`;
      const body = JSON.stringify({
        id,
        token,
        type: 2,
        application_id: CLIENT_ID,
        guild_id: GUILD_ID,
        channel_id: CHANNEL_ID,
        member: {
          user: { id: opts.user ?? STUDENT_ID },
          roles: opts.roles ?? [LINKED_ROLE, A1_ROLE],
        },
        data: {
          name,
          type: 1,
          options: opts.options ?? [],
          ...(opts.resolved ? { resolved: opts.resolved } : {}),
        },
      });
      const ts = String(Math.floor(Date.now() / 1000));
      const sig = sign(null, Buffer.from(ts + body), privateKey).toString("hex");
      const t0 = performance.now();
      const res = await fetch(`${workerBase}/interactions`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-signature-timestamp": ts,
          "x-signature-ed25519": opts.badSig ? "0".repeat(128) : sig,
        },
        body,
        signal: AbortSignal.timeout(10000),
      });
      const ms = Number((performance.now() - t0).toFixed(2));
      return { status: res.status, ms, token, body: res.status === 200 ? await res.json() : null };
    }

    // 3. Health check
    const health = await (await fetch(`${workerBase}/health`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.runtime, "cloudflare-worker");

    // 4. Bad signature -> 401
    assert.equal((await sendSigned("help", { badSig: true })).status, 401);

    // 5. Stateless commands -> 0 relay calls
    const ackLatencies = [];
    for (const cmd of ["help", "link", "level", "schedule", "topic", "roleplay", "game"]) {
      const res = await sendSigned(cmd);
      assert.equal(res.status, 200, `${cmd} failed`);
      assert.equal(res.body.type, 4, `${cmd} should return direct type 4`);
      ackLatencies.push(res.ms);
    }
    assert.match((await sendSigned("session", { options: [{ name: "lesson", value: "Nope" }] })).body.data.content, /Only the instructor/);
    assert.match(
      (await sendSigned("session", {
        user: TEACHER_ID,
        roles: [STAFF_ROLE],
        options: [{ name: "lesson", value: "Bundle Worker Test" }],
      })).body.data.content,
      /Bundle Worker Test/
    );
    for (const command of ["question", "phonics", "correction"]) {
      const options = command === "correction" ?
        [{ name: "before", value: "I am work" }, { name: "after", value: "I work" }] :
        [{ name: "topic", value: "30" }];
      const response = await sendSigned(command, { user: TEACHER_ID, roles: [STAFF_ROLE], options });
      assert.equal(response.body.type, 4);
      assert.match(response.body.data.content, command === "correction" ? /I work/ : /Future of AI/);
    }
    assert.equal(relayHits, 0, "Stateless commands must incur 0 relay calls");

    // 6. Replay dedupe
    const dup = "799999999999999999";
    assert.ok((await sendSigned("help", { id: dup })).body.data.content.includes("ChunkMaster"));
    assert.ok((await sendSigned("help", { id: dup })).body.data.content.includes("wait a minute"));

    // 7. DB-backed commands -> deferred type 5 + signed relay + webhook PATCH
    for (const cmd of ["profile", "speaking", "attendance"]) {
      const isTeacher = cmd === "attendance";
      const res = await sendSigned(cmd, isTeacher ? { user: TEACHER_ID, roles: [STAFF_ROLE] } : {});
      assert.equal(res.status, 200);
      assert.equal(res.body.type, 5, `${cmd} should defer`);
      ackLatencies.push(res.ms);
    }
    await Promise.all(waitUntilPromises);
    await delay(30);
    assert.equal(relayHits, 3);

    // 8. >10 MB rejected PDF (edge validation, 0 relay)
    const bigRes = await sendSigned("set-material", {
      user: TEACHER_ID,
      roles: [STAFF_ROLE],
      options: [
        { name: "lesson", value: "Too Big" },
        { name: "file", value: "800000000000000001", type: 11 },
      ],
      resolved: {
        attachments: {
          "800000000000000001": {
            id: "800000000000000001",
            filename: "too-big.pdf",
            size: 11 * 1024 * 1024,
            content_type: "application/pdf",
            url: "https://cdn.discordapp.com/attachments/1/2/too-big.pdf",
          },
        },
      },
    });
    assert.equal(bigRes.body.type, 4);
    assert.match(bigRes.body.data.content, /10 MB/);
    assert.equal(relayHits, 3);

    // 9. Valid small PDF routed via signed relay mode
    const pdfRes = await sendSigned("set-material", {
      user: TEACHER_ID,
      roles: [STAFF_ROLE],
      options: [
        { name: "lesson", value: "Small PDF" },
        { name: "file", value: "800000000000000002", type: 11 },
      ],
      resolved: {
        attachments: {
          "800000000000000002": {
            id: "800000000000000002",
            filename: "small.pdf",
            size: 1024,
            content_type: "application/pdf",
            url: "https://cdn.discordapp.com/attachments/1/2/small.pdf",
          },
        },
      },
    });
    assert.equal(pdfRes.body.type, 5);
    await Promise.all(waitUntilPromises);
    await delay(30);
    assert.equal(relayHits, 4);
    assert.match(replies.get(pdfRes.token).content, /RELAY_OK:publish-material/);
    const recap = await sendSigned("recap", { user: TEACHER_ID, roles: [STAFF_ROLE],
      options: [{ name: "lesson", value: "1" }] });
    assert.equal(recap.body.type, 5);
    assert.equal(recap.body.data.flags, 0);
    await Promise.all(waitUntilPromises);
    assert.equal(relayHits, 5);
    assert.match(replies.get(recap.token).content, /RELAY_OK:recap/);

    console.log(
      JSON.stringify(
        {
          workerBundleE2E: "PASS",
          bundleMode: "wrangler-dry-run-esm-on-node22-loopback",
          note: "Verified the Wrangler bundle with Node over loopback HTTP.",
          statelessRelayHits: 0,
          totalRelayHits: relayHits,
          maxAckMs: Math.max(...ackLatencies),
          avgAckMs: Number((ackLatencies.reduce((a, b) => a + b, 0) / ackLatencies.length).toFixed(2)),
        },
        null,
        2
      )
    );
  } finally {
    workerServer.close();
    mockServer.close();
    rmSync(outDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("Local Worker bundle E2E FAILED:", err.message || err);
  process.exit(1);
});
