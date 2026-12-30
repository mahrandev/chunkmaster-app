// Runtime-agnostic Web Crypto Ed25519 verification & Discord interaction parsing.
// Shared identically between Next.js (/api/discord/interactions) and Cloudflare Workers.
import { z } from "zod";
import { snowflake } from "./config";

export const MAX_INTERACTION_BYTES = 65_536;
export const MAX_SIGNATURE_SKEW_MS = 180_000;

const attachmentSchema = z.object({
  id: snowflake,
  filename: z.string().min(1).max(200),
  size: z.number().int().nonnegative(),
  url: z.string().url(),
  content_type: z.string().optional(),
});

export const interactionPayloadSchema = z.object({
  id: snowflake,
  application_id: snowflake,
  guild_id: snowflake,
  channel_id: snowflake.optional(),
  message: z
    .object({
      author: z.object({ id: snowflake }),
      content: z.string().max(2000),
      flags: z.number().int().optional(),
    })
    .optional(),
  token: z.string().regex(/^[a-zA-Z0-9._~-]{1,512}$/),
  member: z.object({
    roles: z.array(snowflake),
    user: z.object({ id: snowflake }),
    permissions: z.string().regex(/^\d{1,32}$/).optional(),
  }),
  type: z.union([z.literal(2), z.literal(3)]),
  data: z.object({
    name: z.string().optional(),
    custom_id: z.string().optional(),
    values: z.array(snowflake).min(1).max(20).optional(),
    options: z.array(z.object({ name: z.string(), value: z.string() })).max(6).optional(),
    resolved: z
      .object({
        attachments: z.record(snowflake, attachmentSchema).optional(),
      })
      .optional(),
  }),
});

export type VerifiedInteractionEvent = z.infer<typeof interactionPayloadSchema>;

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(hex.length / 2);
  const out = new Uint8Array(buf);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function readBoundedRequestBytes(
  request: Request,
  maxBytes = MAX_INTERACTION_BYTES
): Promise<{ ok: true; raw: Uint8Array } | { ok: false; status: 401 | 413 }> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) {
    return { ok: false, status: 413 };
  }
  const reader = request.body?.getReader();
  if (!reader) return { ok: false, status: 401 };
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return { ok: false, status: 413 };
    }
    chunks.push(value);
  }
  const raw = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    raw.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { ok: true, raw };
}

export async function verifyDiscordSignature(
  request: Request,
  raw: Uint8Array,
  publicKeyHex: string,
  nowMs = Date.now()
): Promise<boolean> {
  const timestamp = request.headers.get("x-signature-timestamp") ?? "";
  const signature = request.headers.get("x-signature-ed25519") ?? "";
  if (
    !/^\d{10}$/.test(timestamp) ||
    Math.abs(nowMs - Number(timestamp) * 1000) > MAX_SIGNATURE_SKEW_MS ||
    !/^[\da-f]{128}$/i.test(signature) ||
    !/^[\da-f]{64}$/i.test(publicKeyHex)
  ) {
    return false;
  }
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      hexToBytes(publicKeyHex),
      { name: "Ed25519" },
      false,
      ["verify"]
    );
    const tsBytes = new TextEncoder().encode(timestamp);
    const messageBuf = new ArrayBuffer(tsBytes.byteLength + raw.byteLength);
    const message = new Uint8Array(messageBuf);
    message.set(tsBytes, 0);
    message.set(raw, tsBytes.byteLength);
    return await crypto.subtle.verify(
      { name: "Ed25519" },
      key,
      hexToBytes(signature),
      message
    );
  } catch {
    return false;
  }
}

export function parseInteractionCommand(event: VerifiedInteractionEvent) {
  const { data, member } = event;
  const actor = {
    user: member.user.id,
    roles: member.roles,
    channel: event.channel_id,
    interactionId: event.id,
    administrator: Boolean(BigInt(member.permissions ?? "0") & BigInt(8)),
  };
  if (event.type === 3) {
    const control = /^(recards|publish|check|approve|page|close|finish|words):([a-f0-9]+)(?::(\d{1,5}))?$/.exec(
      data.custom_id ?? ""
    );
    if (control) {
      const [, name, id, page] = control;
      if (
        !event.channel_id ||
        event.message?.author.id !== event.application_id ||
        (name === "words" ? !/^[a-f0-9]{64}$/.test(id) : !snowflake.safeParse(id).success) ||
        (name === "publish" && !((event.message.flags ?? 0) & 64)) ||
        (name === "approve" && !data.values?.length)
      ) {
        return null;
      }
      return {
        ...actor,
        name,
        options: { id: name === "words" ? "words:" + id : id, page: page ?? "0" },
        original: event.message.content,
        selected: data.values,
      };
    }
    const match = /^(save|clue):([a-z]+)(?::([0-9]))?$/.exec(data.custom_id ?? "");
    if (!match) return null;
    return { ...actor, name: match[1], options: { topic: match[2], index: match[3] ?? "" } };
  }
  if (
    !data.name ||
    ["recards", "save", "clue", "publish", "check", "approve", "page", "close", "finish", "words"].includes(
      data.name
    )
  ) {
    return null;
  }
  const options = Object.fromEntries((data.options ?? []).map((o) => [o.name, o.value]));
  for (const key of ["partner", "third", "student"]) {
    if (options[key] !== undefined && !snowflake.safeParse(options[key]).success) return null;
  }
  if (data.name === "set-material") {
    const fileId = options.file;
    if (!fileId || !snowflake.safeParse(fileId).success) return null;
    const attachment = data.resolved?.attachments?.[fileId];
    return { ...actor, name: data.name, options, attachment };
  }
  return { ...actor, name: data.name, options };
}
