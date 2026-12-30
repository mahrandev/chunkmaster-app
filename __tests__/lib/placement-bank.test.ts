import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  decryptPlacementPayload,
  encryptPlacementPayload,
  getPlacementFormById,
  getPlacementForms,
  isProductionPlacementBankLoaded,
  pickNextPlacementForm,
  resetPlacementBankCacheForTests,
} from "@/lib/placement-bank.server";
import { stripAnswersForClient } from "@/data/placement-types";

describe("placement-bank encryption & demo fallback", () => {
  beforeEach(() => {
    resetPlacementBankCacheForTests();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    resetPlacementBankCacheForTests();
    vi.unstubAllEnvs();
  });

  it("encrypts and decrypts payloads with AES-256-GCM and rejects wrong keys or tampering", () => {
    const keyHex = crypto.randomBytes(32).toString("hex");
    const wrongKeyHex = crypto.randomBytes(32).toString("hex");
    const sample = { form: "test", answers: [0, 2, 1], note: "secret-answer-key" };

    const bundle = encryptPlacementPayload(sample, keyHex);
    expect(bundle.algorithm).toBe("aes-256-gcm");
    expect(bundle.ciphertext).not.toContain("secret-answer-key");

    expect(decryptPlacementPayload(bundle, keyHex)).toEqual(sample);
    expect(() => decryptPlacementPayload(bundle, wrongKeyHex)).toThrow();

    const tamperedCiphertext = {
      ...bundle,
      ciphertext: Buffer.from(
        Buffer.from(bundle.ciphertext, "base64").map((b, i) => (i === 0 ? b ^ 0xff : b))
      ).toString("base64"),
    };
    expect(() => decryptPlacementPayload(tamperedCiphertext, keyHex)).toThrow();

    const tamperedTag = {
      ...bundle,
      authTag: Buffer.from(
        Buffer.from(bundle.authTag, "base64").map((b, i) => (i === 0 ? b ^ 0xff : b))
      ).toString("base64"),
    };
    expect(() => decryptPlacementPayload(tamperedTag, keyHex)).toThrow();
  });

  it("serves 4 valid synthetic demo forms when PLACEMENT_BANK_KEY is unset", () => {
    vi.stubEnv("PLACEMENT_BANK_KEY", "");

    expect(isProductionPlacementBankLoaded()).toBe(false);
    const forms = getPlacementForms();
    expect(forms).toHaveLength(4);
    expect(forms.map((f) => f.id)).toEqual(["form_a", "form_b", "form_c", "form_d"]);

    for (const form of forms) {
      expect(form.grammarVocab).toHaveLength(15);
      expect(form.reading).toHaveLength(3);
      expect(form.listening).toHaveLength(3);
      expect(form.writing).toHaveLength(2);
      const clientPaper = stripAnswersForClient(form);
      expect("correctIndex" in clientPaper.grammarVocab[0]).toBe(false);
    }

    expect(pickNextPlacementForm(null).id).toBe("form_c");
    expect(pickNextPlacementForm("form_c").id).toBe("form_d");
    expect(getPlacementFormById("form_a")?.id).toBe("form_a");
    expect(getPlacementFormById("missing")).toBeNull();
  });

  it("fails closed when PLACEMENT_BANK_KEY is malformed or does not match bundle", () => {
    vi.stubEnv("PLACEMENT_BANK_KEY", "not-a-valid-key");
    expect(() => getPlacementForms()).toThrow(/64 hexadecimal/);

    resetPlacementBankCacheForTests();
    vi.stubEnv("PLACEMENT_BANK_KEY", crypto.randomBytes(32).toString("hex"));
    expect(() => getPlacementForms()).toThrow();
  });
});
