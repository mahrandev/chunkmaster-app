import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });
const folder = "public/audio/placement";
const archive = "scripts/placement-audio.enc.json";
const names = [..."abcd"].flatMap(form => [1, 2, 3].map(n => `f${form}_l${n}.mp3`));

function pack(key) {
  const clips = names.map(name => readFileSync(`${folder}/${name}`, "base64"));
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(clips)), cipher.final()]);
  writeFileSync(archive, JSON.stringify({
    version: 1, algorithm: "aes-256-gcm", iv: iv.toString("base64"),
    authTag: cipher.getAuthTag().toString("base64"), ciphertext: encrypted.toString("base64"),
  }) + "\n");
}

function unpack(key) {
  const bundle = JSON.parse(readFileSync(archive, "utf8"));
  if (bundle.version !== 1 || bundle.algorithm !== "aes-256-gcm") throw new Error("Invalid audio format");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(bundle.iv, "base64"));
  decipher.setAuthTag(Buffer.from(bundle.authTag, "base64"));
  const clips = JSON.parse(Buffer.concat([
    decipher.update(Buffer.from(bundle.ciphertext, "base64")), decipher.final(),
  ]).toString("utf8"));
  if (!Array.isArray(clips) || clips.length !== names.length ||
      !clips.every(clip => typeof clip === "string" && clip.length > 10000)) {
    throw new Error("Incomplete placement recordings");
  }
  return clips;
}

function prepare() {
  const secret = process.env.PLACEMENT_BANK_KEY?.trim();
  const packing = process.argv.includes("--pack");
  const verifying = process.argv.includes("--verify");
  if (!secret && !packing && !verifying) {
    console.log("Using demo listening tracks.");
    return;
  }
  if (!/^[a-f0-9]{64}$/i.test(secret ?? "")) throw new Error("Invalid PLACEMENT_BANK_KEY");
  const key = Buffer.from(secret, "hex");
  if (packing) pack(key);
  const clips = unpack(key);
  if (!packing && !verifying) mkdirSync(folder, { recursive: true });
  names.forEach((name, index) => {
    const file = `${folder}/${name}`;
    if (packing || verifying) {
      if (readFileSync(file, "base64") !== clips[index]) throw new Error("Audio bundle differs from source");
    } else {
      writeFileSync(file, clips[index], "base64");
    }
  });
  console.log("Verified all 12 placement recordings.");
}

prepare();
