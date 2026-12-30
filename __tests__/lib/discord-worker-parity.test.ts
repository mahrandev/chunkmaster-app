import { generateKeyPairSync, sign } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { handleWorkerRequest, resetWorkerRateLimitersForTest, type WorkerEnv } from "../../workers/discord-bot/src/index";
import { signRelayPayload, verifyRelaySignature } from "@/lib/discord/relay-auth";
import { isPilotChannelAllowed, isPilotUserAllowed, readPilotAllowlist } from "@/lib/discord/pilot-guard";
import { sha256Hex } from "@/lib/discord/sha256";
import { createHash } from "node:crypto";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const PUBLIC_KEY_HEX = Buffer.from(
  publicKey.export({ format: "jwk" }).x as string,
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
const INTERNAL_SECRET = "s".repeat(48);

function makeEnv(overrides: Partial<WorkerEnv> = {}): WorkerEnv {
  return {
    DISCORD_COMMANDS: "true",
    DISCORD_DRAIN: "false",
    DISCORD_PUBLIC_KEY: PUBLIC_KEY_HEX,
    DISCORD_CLIENT_ID: CLIENT_ID,
    DISCORD_GUILD_ID: GUILD_ID,
    DISCORD_BOT_TOKEN: "synthetic-bot-token",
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
    SITE_ORIGIN: "http://127.0.0.1:3999",
    WORKER_PDF_MODE: "edge",
    ...overrides,
  };
}

let seq = 1000;
function signedInteraction(
  command: string,
  opts: {
    user?: string;
    roles?: string[];
    options?: Array<{ name: string; value: string; type?: number }>;
    resolved?: Record<string, unknown>;
    interactionId?: string;
    timestampSec?: number;
    tamperSig?: boolean;
    channelId?: string;
  } = {}
) {
  const id = opts.interactionId ?? `40000000000000${++seq}`;
  const body = JSON.stringify({
    id,
    token: `tok_${id}`,
    type: 2,
    application_id: CLIENT_ID,
    guild_id: GUILD_ID,
    channel_id: opts.channelId ?? CHANNEL_ID,
    member: {
      user: { id: opts.user ?? STUDENT_ID },
      roles: opts.roles ?? [LINKED_ROLE, A1_ROLE],
    },
    data: {
      name: command,
      type: 1,
      options: opts.options ?? [],
      ...(opts.resolved ? { resolved: opts.resolved } : {}),
    },
  });
  const ts = String(opts.timestampSec ?? Math.floor(Date.now() / 1000));
  const sigHex = sign(null, Buffer.from(ts + body), privateKey).toString("hex");
  return new Request("http://127.0.0.1:8787/interactions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-signature-timestamp": ts,
      "x-signature-ed25519": opts.tamperSig ? "0".repeat(128) : sigHex,
    },
    body,
  });
}

describe("Cloudflare Worker Discord parity & security", () => {
  beforeEach(() => {
    resetWorkerRateLimitersForTest();
    vi.restoreAllMocks();
  });

  it("matches Node crypto SHA-256 identically", () => {
    for (const sample of ["", "hello", "chop | يقطّع\npan | طاسة"]) {
      expect(sha256Hex(sample)).toBe(createHash("sha256").update(sample).digest("hex"));
    }
  });

  it("verifies HMAC relay signatures and rejects stale/tampered payloads", async () => {
    const body = '{"interactionId":"1","guildId":"2","job":{"kind":"profile"}}';
    const { timestamp, signature } = await signRelayPayload(INTERNAL_SECRET, body);
    expect(await verifyRelaySignature(INTERNAL_SECRET, timestamp, signature, body)).toBe(true);
    expect(await verifyRelaySignature(INTERNAL_SECRET, timestamp, signature, body + "x")).toBe(false);
    const oldTs = String(Math.floor(Date.now() / 1000) - 120);
    const oldSig = await signRelayPayload(INTERNAL_SECRET, body, Number(oldTs));
    expect(await verifyRelaySignature(INTERNAL_SECRET, oldTs, oldSig.signature, body)).toBe(false);
  });

  it("enforces signature, timestamp skew, replay dedupe, and student staff denial", async () => {
    const pending: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => pending.push(p) };
    const env = makeEnv();

    expect((await handleWorkerRequest(signedInteraction("help", { tamperSig: true }), env, ctx)).status).toBe(401);
    expect(
      (await handleWorkerRequest(
        signedInteraction("help", { timestampSec: Math.floor(Date.now() / 1000) - 600 }),
        env,
        ctx
      )).status
    ).toBe(401);

    const dupId = "500000000000000001";
    const first = await (await handleWorkerRequest(signedInteraction("help", { interactionId: dupId }), env, ctx)).json();
    const second = await (await handleWorkerRequest(signedInteraction("help", { interactionId: dupId }), env, ctx)).json();
    expect(first.type).toBe(4);
    expect(first.data.content).toContain("ChunkMaster");
    expect(second.data.content).toContain("wait a minute");

    const denied = await (await handleWorkerRequest(
      signedInteraction("session", { options: [{ name: "lesson", value: "Denied" }] }),
      env,
      ctx
    )).json();
    expect(denied.data.content).toContain("Only the instructor");
  });

  it("handles stateless commands at Edge (0 outbound fetches) and defers DB jobs via signed relay", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url);
      if (url.pathname === "/api/discord/internal/execute") {
        return Response.json({ reply: { content: "**ChunkMaster · A1**\n5 XP", components: [], allowed_mentions: { parse: [] } } });
      }
      return Response.json({});
    });
    const pending: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => pending.push(p) };
    const env = makeEnv();

    for (const cmd of ["help", "link", "level", "schedule", "topic", "roleplay", "game"]) {
      const res = await handleWorkerRequest(signedInteraction(cmd), env, ctx);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.type).toBe(4);
    }
    expect(fetchSpy).not.toHaveBeenCalled();

    const profRes = await handleWorkerRequest(signedInteraction("profile"), env, ctx);
    expect((await profRes.json()).type).toBe(5);
    await Promise.all(pending);
    expect(fetchSpy).toHaveBeenCalledTimes(2); // 1 relay + 1 Discord webhook PATCH
  });

  it("enforces pilot user/channel allowlist while leaving empty allowlist open", () => {
    const restricted = readPilotAllowlist({
      DISCORD_PILOT_USER_IDS: STUDENT_ID,
      DISCORD_PILOT_CHANNEL_IDS: CHANNEL_ID,
    });
    expect(isPilotUserAllowed(restricted, [STUDENT_ID])).toBe(true);
    expect(isPilotUserAllowed(restricted, [TEACHER_ID])).toBe(false);
    expect(isPilotChannelAllowed(restricted, CHANNEL_ID)).toBe(true);
    expect(isPilotChannelAllowed(restricted, MATERIALS_ID)).toBe(false);

    const open = readPilotAllowlist({});
    expect(isPilotUserAllowed(open, [TEACHER_ID])).toBe(true);
    expect(isPilotChannelAllowed(open, MATERIALS_ID)).toBe(true);
  });

  it("validates small PDF at Edge, rejects >10 MB and bad magic bytes", async () => {
    const pdfBytes = Buffer.from("%PDF-1.4\n%%EOF\n");
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("cdn.discordapp.com")) {
        if (url.includes("bad.pdf")) return new Response(Buffer.from("NOT_PDF"), { headers: { "Content-Type": "application/pdf" } });
        return new Response(pdfBytes, { headers: { "Content-Type": "application/pdf" } });
      }
      if (url.includes("/messages") && !url.includes("/webhooks/")) {
        return Response.json({ id: "900000000000000001" });
      }
      return Response.json({});
    });
    const env = makeEnv();
    const pending: Promise<unknown>[] = [];
    const ctx = { waitUntil: (p: Promise<unknown>) => pending.push(p) };

    const okUpload = await handleWorkerRequest(
      signedInteraction("set-material", {
        user: TEACHER_ID,
        roles: [STAFF_ROLE],
        options: [
          { name: "lesson", value: "Small Lesson" },
          { name: "file", value: "600000000000000001", type: 11 },
        ],
        resolved: {
          attachments: {
            "600000000000000001": {
              id: "600000000000000001",
              filename: "ok.pdf",
              size: pdfBytes.length,
              content_type: "application/pdf",
              url: "https://cdn.discordapp.com/attachments/1/2/ok.pdf",
            },
          },
        },
      }),
      env,
      ctx
    );
    expect((await okUpload.json()).type).toBe(5);
    await Promise.all(pending);
    expect(fetchSpy.mock.calls.length).toBe(3); // download + upload + webhook PATCH

    const oversized = await (
      await handleWorkerRequest(
        signedInteraction("set-material", {
          user: TEACHER_ID,
          roles: [STAFF_ROLE],
          options: [
            { name: "lesson", value: "Huge PDF" },
            { name: "file", value: "600000000000000002", type: 11 },
          ],
          resolved: {
            attachments: {
              "600000000000000002": {
                id: "600000000000000002",
                filename: "huge.pdf",
                size: 11 * 1024 * 1024,
                content_type: "application/pdf",
                url: "https://cdn.discordapp.com/attachments/1/2/huge.pdf",
              },
            },
          },
        }),
        env,
        ctx
      )
    ).json();
    expect(oversized.type).toBe(4);
    expect(oversized.data.content).toContain("10 MB");

    // 9.5 MB valid PDF at Edge (just under 10 MB cap)
    const bigPdf = new Uint8Array(Math.floor(9.5 * 1024 * 1024));
    bigPdf.set(Buffer.from("%PDF-1.4\n"), 0);
    fetchSpy.mockImplementationOnce(async () =>
      new Response(bigPdf, { headers: { "Content-Type": "application/pdf" } })
    );
    const pendingBig: Promise<unknown>[] = [];
    const ctxBig = { waitUntil: (p: Promise<unknown>) => pendingBig.push(p) };
    const nearCapRes = await handleWorkerRequest(
      signedInteraction("set-material", {
        user: TEACHER_ID,
        roles: [STAFF_ROLE],
        options: [
          { name: "lesson", value: "Large Valid PDF" },
          { name: "file", value: "600000000000000003", type: 11 },
        ],
        resolved: {
          attachments: {
            "600000000000000003": {
              id: "600000000000000003",
              filename: "large.pdf",
              size: bigPdf.byteLength,
              content_type: "application/pdf",
              url: "https://cdn.discordapp.com/attachments/1/2/large.pdf",
            },
          },
        },
      }),
      env,
      ctxBig
    );
    expect((await nearCapRes.json()).type).toBe(5);
    await Promise.all(pendingBig);

    // Bad-magic file claiming to be PDF
    let badWebhookBody = "";
    fetchSpy.mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      if (url.includes("cdn.discordapp.com")) {
        return new Response(Buffer.from("NOT_A_PDF_HEADER"), {
          headers: { "Content-Type": "application/pdf" },
        });
      }
      if (url.includes("/webhooks/")) {
        badWebhookBody = String(init?.body ?? "");
      }
      return Response.json({});
    });
    const pendingBad: Promise<unknown>[] = [];
    const ctxBad = { waitUntil: (p: Promise<unknown>) => pendingBad.push(p) };
    const badRes = await handleWorkerRequest(
      signedInteraction("set-material", {
        user: TEACHER_ID,
        roles: [STAFF_ROLE],
        options: [
          { name: "lesson", value: "Fake PDF" },
          { name: "file", value: "600000000000000004", type: 11 },
        ],
        resolved: {
          attachments: {
            "600000000000000004": {
              id: "600000000000000004",
              filename: "fake.pdf",
              size: 16,
              content_type: "application/pdf",
              url: "https://cdn.discordapp.com/attachments/1/2/bad.pdf",
            },
          },
        },
      }),
      env,
      ctxBad
    );
    expect((await badRes.json()).type).toBe(5);
    await Promise.all(pendingBad);
    expect(badWebhookBody).toContain("not a valid PDF");
  });
});
