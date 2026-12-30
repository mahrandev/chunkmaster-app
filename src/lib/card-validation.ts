import { z } from "zod";

export const safeOptionalUrl = z
  .string()
  .max(2048)
  .refine(
    (v) =>
      v === "" ||
      (v.startsWith("/") && !v.startsWith("//")) ||
      /^https:\/\//i.test(v),
    {
      message: "Only https:// or relative / URLs are allowed",
    }
  )
  .optional()
  .nullable();

export const cardCreateSchema = z.object({
  chunk: z.string().trim().min(1, "Word/phrase is required").max(300),
  ipa: z.string().max(300).nullable().optional(),
  meaning: z.string().trim().min(1, "Meaning is required").max(1000),
  meaningAr: z.string().trim().max(500).nullable().optional(),
  example: z.string().max(2000).nullable().optional(),
  category: z.string().max(100).nullable().optional(),
  wordType: z.string().max(60).default("N/A"),
  tense: z.string().max(60).default("N/A"),
  conclusions: z.string().max(4000).nullable().optional(),
  language: z.string().max(20).default("en-US"),
  imageRef: z.string().max(500).nullable().optional(),
  imageUrl: safeOptionalUrl,
  audioUrl: safeOptionalUrl,
});

export type CardCreateInput = z.infer<typeof cardCreateSchema>;
