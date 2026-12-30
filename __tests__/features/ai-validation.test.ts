import { describe, expect, it } from "vitest";

import {
  AI_INPUT_LIMITS,
  aiAudioDataSchema,
  aiChunkSchema,
  aiMimeTypeSchema,
  aiOptionalUserInputSchema,
} from "@/features/ai/validation";

describe("AI validation limits", () => {
  it("rejects oversized translation chunks", () => {
    const result = aiChunkSchema.safeParse("x".repeat(AI_INPUT_LIMITS.translateChunkChars + 1));

    expect(result.success).toBe(false);
  });

  it("rejects oversized audio payloads", () => {
    const result = aiAudioDataSchema.safeParse("x".repeat(AI_INPUT_LIMITS.audioBase64Chars + 1));

    expect(result.success).toBe(false);
  });

  it("normalizes empty optional user input to undefined", () => {
    const result = aiOptionalUserInputSchema.safeParse("   ");

    expect(result.success).toBe(true);
    expect(result.data).toBeUndefined();
  });

  it("accepts audio MIME types with recorder codec parameters", () => {
    const result = aiMimeTypeSchema.safeParse("audio/webm;codecs=opus");

    expect(result.success).toBe(true);
    expect(result.data).toBe("audio/webm");
  });
});
