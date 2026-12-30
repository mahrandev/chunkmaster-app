import { z } from "zod";
import {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  DISPLAY_NAME_REGEX,
  normalizeDisplayNameInput,
} from "@/lib/profile-name";

export {
  DISPLAY_NAME_MIN_LENGTH,
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MAX_WORDS,
  DISPLAY_NAME_REGEX,
  normalizeDisplayNameInput,
  isValidDisplayName,
  sanitizeEnglishDisplayName,
  formatTwoPartDisplayName,
  getDisplayNameInitials,
} from "@/lib/profile-name";

export const PRESET_AVATAR_NAMES = [
  "lion",
  "fox",
  "panda",
  "koala",
  "owl",
  "unicorn",
  "rocket",
  "brain",
  "penguin",
  "frog",
  "octopus",
  "robot",
  "cat",
  "ghost",
  "crown",
  "fire",
] as const;

export const ALLOWED_AVATAR_MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;

export const STATIC_AVATAR_PATH_REGEX =
  /^\/avatars\/[a-z0-9_-]+\.(svg|png|webp|jpg|jpeg)$/i;

export const profileUpdateSchema = z.object({
  name: z
    .string()
    .transform(normalizeDisplayNameInput)
    .pipe(
      z
        .string()
        .min(DISPLAY_NAME_MIN_LENGTH, `Name must be at least ${DISPLAY_NAME_MIN_LENGTH} characters`)
        .max(DISPLAY_NAME_MAX_LENGTH, `Name cannot exceed ${DISPLAY_NAME_MAX_LENGTH} characters`)
        .regex(
          DISPLAY_NAME_REGEX,
          "Use English letters only (A-Z, _ or -), up to 2 words"
        )
    )
    .optional(),
  image: z
    .string()
    .max(750_000, "Image payload is too large")
    .refine(
      (v) =>
        v === "" ||
        STATIC_AVATAR_PATH_REGEX.test(v) ||
        /^https:\/\//i.test(v) ||
        /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(v),
      { message: "Invalid image format or URL scheme" }
    )
    .nullable()
    .optional(),
});

/**
 * Keep JWT session cookies compact by stripping inline data URIs or oversized
 * image strings while preserving short static preset paths and HTTPS URLs.
 */
export function toJwtSafeAvatar(image: string | null | undefined): string | null {
  if (!image) return null;
  const trimmed = image.trim();
  if (!trimmed || trimmed.startsWith("data:") || trimmed.length > 1024) {
    return null;
  }
  return trimmed;
}
