// Web-standard HMAC-SHA256 authentication for the Worker -> Next.js internal DB relay.
// Works identically on Cloudflare Workers and Node.js 22+. Never logs secrets.

export const RELAY_HEADER_TIMESTAMP = "x-cm-relay-timestamp";
export const RELAY_HEADER_SIGNATURE = "x-cm-relay-signature";
export const MAX_RELAY_SKEW_MS = 60_000;
export const MIN_RELAY_SECRET_LENGTH = 32;

function toHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
}

export async function signRelayPayload(
  secret: string,
  rawBody: string,
  timestampSec = Math.floor(Date.now() / 1000)
): Promise<{ timestamp: string; signature: string }> {
  if (secret.length < MIN_RELAY_SECRET_LENGTH) {
    throw new Error("DISCORD_INTERNAL_SECRET must be at least 32 characters.");
  }
  const timestamp = String(timestampSec);
  const key = await importHmacKey(secret);
  const mac = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${timestamp}.${rawBody}`)
  );
  return { timestamp, signature: toHex(new Uint8Array(mac)) };
}

export async function verifyRelaySignature(
  secret: string,
  timestamp: string,
  signature: string,
  rawBody: string,
  nowMs = Date.now()
): Promise<boolean> {
  if (
    secret.length < MIN_RELAY_SECRET_LENGTH ||
    !/^\d{10}$/.test(timestamp) ||
    !/^[\da-f]{64}$/i.test(signature)
  ) {
    return false;
  }
  if (Math.abs(nowMs - Number(timestamp) * 1000) > MAX_RELAY_SKEW_MS) {
    return false;
  }
  try {
    const expected = await signRelayPayload(secret, rawBody, Number(timestamp));
    return timingSafeHexEqual(expected.signature.toLowerCase(), signature.toLowerCase());
  } catch {
    return false;
  }
}
