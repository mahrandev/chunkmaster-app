import crypto from "node:crypto";
import encryptedBundle from "@/data/placement-forms.enc.json";
import { DEMO_PLACEMENT_FORMS } from "@/data/placement-demo";
import type { PlacementTestForm } from "@/data/placement-types";

export interface EncryptedPlacementBundle {
  version: number;
  algorithm: string;
  iv: string;
  authTag: string;
  ciphertext: string;
}

const HEX_KEY_REGEX = /^[0-9a-fA-F]{64}$/;

let cachedKeyHex: string | null = null;
let cachedForms: readonly PlacementTestForm[] | null = null;

function assertValidKeyHex(keyHex: string): Buffer {
  const trimmed = keyHex.trim();
  if (!HEX_KEY_REGEX.test(trimmed)) {
    throw new Error("PLACEMENT_BANK_KEY must be exactly 64 hexadecimal characters (32 bytes).");
  }
  return Buffer.from(trimmed, "hex");
}

export function encryptPlacementPayload(
  payload: unknown,
  keyHex: string
): EncryptedPlacementBundle {
  const key = assertValidKeyHex(keyHex);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    version: 1,
    algorithm: "aes-256-gcm",
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    ciphertext: encrypted.toString("base64"),
  };
}

export function decryptPlacementPayload<T>(
  bundle: EncryptedPlacementBundle,
  keyHex: string
): T {
  if (bundle.version !== 1 || bundle.algorithm !== "aes-256-gcm") {
    throw new Error("Unsupported encrypted placement bundle format.");
  }
  const key = assertValidKeyHex(keyHex);
  const iv = Buffer.from(bundle.iv, "base64");
  const authTag = Buffer.from(bundle.authTag, "base64");
  const ciphertext = Buffer.from(bundle.ciphertext, "base64");

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return JSON.parse(decrypted.toString("utf8")) as T;
}

export function resetPlacementBankCacheForTests(): void {
  cachedKeyHex = null;
  cachedForms = null;
}

export function isProductionPlacementBankLoaded(): boolean {
  const keyHex = process.env.PLACEMENT_BANK_KEY?.trim();
  if (!keyHex) return false;
  getPlacementForms();
  return cachedForms !== null && cachedKeyHex === keyHex;
}

export function getPlacementForms(): readonly PlacementTestForm[] {
  const keyHex = process.env.PLACEMENT_BANK_KEY?.trim();
  if (!keyHex) {
    return DEMO_PLACEMENT_FORMS;
  }

  if (cachedForms && cachedKeyHex === keyHex) {
    return cachedForms;
  }

  const decrypted = decryptPlacementPayload<PlacementTestForm[]>(
    encryptedBundle as EncryptedPlacementBundle,
    keyHex
  );
  if (!Array.isArray(decrypted) || decrypted.length < 4) {
    throw new Error("Decrypted placement bank did not contain the expected 4 forms.");
  }

  cachedKeyHex = keyHex;
  cachedForms = decrypted;
  return decrypted;
}

export function getPlacementFormById(id: string): PlacementTestForm | null {
  return getPlacementForms().find((form) => form.id === id) ?? null;
}

export function pickNextPlacementForm(lastFormId?: string | null): PlacementTestForm {
  const forms = getPlacementForms();
  const targetId = lastFormId === "form_a" || lastFormId === "form_c" ? "form_d" : "form_c";
  return forms.find((form) => form.id === targetId) ?? forms[0];
}
