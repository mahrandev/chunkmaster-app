import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { createJiti } from "jiti";

const { testSettings } = createJiti(import.meta.url)("./settings.ts");
const { privateKey, publicKey } = generateKeyPairSync("ed25519");
export const settings = {
  ...testSettings,
  DISCORD_PUBLIC_KEY: Buffer.from(publicKey.export({ format: "jwk" }).x,"base64url").toString("hex"),
  DISCORD_STAFF_ROLES: testSettings.DISCORD_REVIEW_ROLES,
  DISCORD_PILOT_USER_IDS: "100000000000000009,100000000000000010",
  DISCORD_PILOT_CHANNEL_IDS: "100000000000000011",
};

export async function checkBridge() {
  const base = "http://127.0.0.1:56294";
  const url = base + "/api/discord/interactions";
  const body = JSON.stringify({ type: 1 });
  const timestamp = String(Math.floor(Date.now()/1000));
  const headers = {
    "x-signature-timestamp": timestamp,
    "x-signature-ed25519": sign(null, Buffer.from(timestamp + body), privateKey).toString("hex"),
  };
  const post = { method: "POST", headers, body };
  assert.equal((await fetch(base + "/settings", post)).status, 404);
  assert.equal((await fetch(base + "/api/discord/callback", post)).status, 404);
  assert.equal((await fetch(url)).status, 404);
  assert.equal((await fetch(url, { ...post, body: "x".repeat(65537) })).status, 413);
  assert.equal((await fetch(url, { ...post, body: body + " " })).status, 401);
  assert.deepEqual(await (await fetch(url, post)).json(), { type: 1 });
  console.log("PASS signed Discord ping, modified body rejected, size, method and path isolation");
}
