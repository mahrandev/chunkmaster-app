// Launch the compiled site with a fresh, password-protected loopback database.
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { parse } from "dotenv";

const root = fileURLToPath(new URL("../", import.meta.url));
const integration = process.argv.includes("--integration");
const rehearsal = process.argv.includes("--rehearsal");
const upgrade = process.argv.includes("--upgrade");
const pilot = process.argv.includes("--pilot");
const pilotCheck = process.argv.includes("--pilot-check");
const preflight = process.argv.includes("--preflight");
const check = integration || rehearsal || upgrade || pilot || pilotCheck || preflight || process.argv.includes("--check");
const origin = "http://localhost:3000";
const pg = process.env.PGBIN || (process.platform === "win32" ? "C:/Program Files/PostgreSQL/17/bin" : "");
const random = () => randomBytes(32).toString("hex");
const executable = name => join(pg, name + (process.platform === "win32" ? ".exe" : ""));

function credentials() {
  if (check) return { DISCORD_CLIENT_ID: "100000000000000001", DISCORD_CLIENT_SECRET: random() };
  const file = join(root, ".env.discord.local");
  const values = existsSync(file) ? parse(readFileSync(file)) : {};
  const { DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET } = values;
  const official = join(root, ".env.discord-main.local");
  if (existsSync(official) && DISCORD_CLIENT_ID && DISCORD_CLIENT_ID === parse(readFileSync(official)).DISCORD_CLIENT_ID) {
    throw new Error("The old identity app is now official. Use a dedicated test application.");
  }
  if (!/^[1-9]\d{16,19}$/.test(DISCORD_CLIENT_ID ?? "") || !DISCORD_CLIENT_SECRET?.trim()) {
    throw new Error("Set DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET in .env.discord.local first.");
  }
  return { DISCORD_CLIENT_ID, DISCORD_CLIENT_SECRET };
}

async function verify(server) {
  for (let attempt = 0; attempt < 45; attempt++) {
    if (server.exitCode !== null) throw new Error("Local server stopped before verification.");
    const response = await fetch(origin + "/api/discord/status", {
      redirect: "manual", signal: AbortSignal.timeout(4000),
    }).catch(() => null);
    if (!response) { await delay(500); continue; }
    if (response.status !== 401 || !response.headers.get("cache-control")?.includes("no-store")) {
      throw new Error("Expected a private, sign-in-only identity endpoint. Rebuild the site.");
    }
    const settings = await fetch(origin + "/settings", { redirect: "manual", signal: AbortSignal.timeout(10000) });
    if (!settings.ok) throw new Error("Settings unavailable.");
    console.log("Local identity endpoint ready. Open " + origin + "/settings#discord");
    return;
  }
  throw new Error("Local server did not start.");
}

async function main() {
  if (process.argv.length > 3 || (process.argv.length === 3 && !check)) throw new Error("Choose one supported mode.");
  if (process.env.VERCEL_ENV || (!preflight && !upgrade && !integration && !existsSync(join(root, ".next/BUILD_ID")))) {
    throw new Error("Run a local Next.js build first. Hosted environments are disabled.");
  }
  const client = credentials();
  const password = random();
  const env = {
    ...process.env, ...client,
    DATABASE_URL: "postgresql://postgres:" + password + "@127.0.0.1:56293/postgres",
    DIRECT_URL: "", AUTH_URL: origin, NEXTAUTH_URL: origin, AUTH_SECRET: random(), AUTH_TRUST_HOST: "true",
    DISCORD_MODE: "identity", DISCORD_ORIGIN: origin, DISCORD_DRAIN: "false",
    DISCORD_BOT_TOKEN: "", DISCORD_GUILD_ID: "", NEXT_TELEMETRY_DISABLED: "1",
    SENTRY_DSN: "", NEXT_PUBLIC_SENTRY_DSN: "",
  };
  let bridge;
  let checkBridge;
  if (pilot || pilotCheck || preflight) {
    const { pilotSettings, auditServer } = await import("./discord-pilot.mjs");
    const fixture = pilotCheck ? await import("../__tests__/discord/interaction-port.mjs") : null;
    Object.assign(env, pilotSettings(root, env.DATABASE_URL, fixture?.settings, pilot));
    if (preflight) {
      console.log("Local test settings valid. No network calls. Optional PDF channel:", Boolean(env.DISCORD_MATERIALS_CHANNEL_ID));
      return;
    }
    if (pilot) await auditServer(env);
    checkBridge = fixture?.checkBridge;
  }
  const temp = resolve(tmpdir());
  const dir = mkdtempSync(join(temp, "cm-discord-"));
  const data = join(dir, "pg");
  const pwfile = join(dir, "password");
  const options = { cwd: root, windowsHide: true, stdio: "ignore" };
  const stop = ["-D", data, "-m", "fast", "-w", "stop"];
  let started = false;
  let server;
  const interrupt = () => server?.kill();
  try {
    writeFileSync(pwfile, password, { mode: 0o600, flag: "wx" });
    execFileSync(executable("initdb"), [
      "-D", data, "-U", "postgres", "-A", "scram-sha-256", "--pwfile", pwfile, "--encoding=UTF8", "--locale=C",
    ], options);
    rmSync(pwfile);
    execFileSync(executable("pg_ctl"), [
      "-D", data, "-l", join(dir, "local.log"), "-o", "-h 127.0.0.1 -p 56293", "-w", "start",
    ], options);
    started = true;
    if (upgrade) {
      const { verifyUpgrade } = await import("./bench/verify-upgrade.mjs");
      await verifyUpgrade({ root, dir, env, executable });
      return;
    }
    execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], { ...options, env });
    if (rehearsal) {
      execFileSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "diff",
        "--from-config-datasource", "--to-schema", "prisma/schema.prisma", "--exit-code"],
        { ...options, stdio: "inherit", env });
      execFileSync(process.execPath, ["__tests__/discord/rehearsal.mjs"], {
        ...options, stdio: "inherit", timeout: 120000,
        env: { ...env, NODE_ENV: "production", CM_DISCORD_REHEARSAL: "loopback" },
      });
      return;
    }
    if (integration) {
      execFileSync(process.execPath, ["node_modules/vitest/vitest.mjs", "run", "--config", "vitest.discord.config.ts"],
        { ...options, stdio: "inherit", env: { ...env, NODE_ENV: "test" } });
      return;
    }
    server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-H", "localhost", "-p", "3000"],
      { ...options, env });
    const closed = new Promise(resolveExit => server.once("exit", resolveExit));
    process.once("SIGINT", interrupt);
    process.once("SIGTERM", interrupt);
    await verify(server);
    if (pilot || pilotCheck) {
      const { startInteractionPort } = await import("./discord-pilot.mjs");
      bridge = await startInteractionPort(origin);
      if (checkBridge) await checkBridge();
      else console.log("Local POST only on 127.0.0.1:56294. Unlink test accounts before shutting down.");
    }
    if (!check || pilot) await closed;
  } finally {
    bridge?.close();
    if (server && server.exitCode === null && !server.killed) server.kill();
    if (started) execFileSync(executable("pg_ctl"), stop, options);
    if (dirname(dir) === temp && dir.startsWith(join(temp, "cm-discord-")) && !existsSync(join(data, "postmaster.pid"))) {
      rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}

main().catch(error => {
  if (rehearsal && error.status != null) {
    console.error("Rehearsal failed. Check the last completed checkpoint and local build.");
    process.exitCode = 1;
    return;
  }
  console.error(error.status != null || error.code ? "Local startup failed. Check PostgreSQL and free ports 3000 and 56293." : error.message);
  process.exitCode = 1;
});
