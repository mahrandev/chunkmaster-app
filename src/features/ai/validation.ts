import { z } from "zod";

export const AI_INPUT_LIMITS = {
  audioBase64Chars: 7_000_000,
  userInputChars: 4_000,
  translateChunkChars: 500,
  promptContextChars: 2_000,
  historyItems: 30,
  historyPartChars: 2_000,
  targetChunks: 30,
  userCards: 100,
  shortFieldChars: 200,
  mediumFieldChars: 800,
} as const;

export const aiMimeTypeSchema = z
  .string()
  .trim()
  .max(100)
  .transform((value) => value.split(";")[0].trim().toLowerCase())
  .pipe(z.string().regex(/^audio\/[a-z0-9.+-]+$/i, "Only audio MIME types are supported"));

export const aiAudioDataSchema = z
  .string()
  .min(1)
  .max(AI_INPUT_LIMITS.audioBase64Chars, "Audio payload is too large");

export const aiUserInputSchema = z
  .string()
  .trim()
  .min(1)
  .max(AI_INPUT_LIMITS.userInputChars);

export const aiOptionalUserInputSchema = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  aiUserInputSchema.optional()
);

export const aiChunkSchema = z
  .string()
  .trim()
  .min(1, "Word or phrase is required")
  .max(AI_INPUT_LIMITS.translateChunkChars);

export const aiShortFieldSchema = z
  .string()
  .trim()
  .min(1)
  .max(AI_INPUT_LIMITS.shortFieldChars);

export const aiMediumFieldSchema = z
  .string()
  .trim()
  .min(1)
  .max(AI_INPUT_LIMITS.mediumFieldChars);

export const aiPromptContextSchema = z
  .string()
  .trim()
  .min(1)
  .max(AI_INPUT_LIMITS.promptContextChars);

export const aiStringListSchema = (maxItems: number, maxChars = AI_INPUT_LIMITS.shortFieldChars) =>
  z.array(z.string().trim().min(1).max(maxChars)).max(maxItems);
