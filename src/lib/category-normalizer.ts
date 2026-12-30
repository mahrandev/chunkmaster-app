/**
 * Canonical Category Normalizer for ChunkMaster v2
 *
 * Ensures that all legal/contract/professional terms land in the single unified
 * "Legal English" category, and general/phrasal/unclassified everyday terms
 * land in "Daily Conversation", while preserving structured Journey tracks.
 */

import { normalizeLegacyJourneyCategory } from "@/lib/legacy-level";

const LEGAL_CATEGORY_ALIASES = new Set([
  "legal",
  "legal english",
  "legal & contracts",
  "legal and contracts",
  "legal & professional",
  "legal and professional",
  "law",
  "contracts",
  "contract law",
  "commercial law",
  "criminal law",
  "civil law",
  "legal vocabulary",
  "legal chunks",
]);

const DAILY_CATEGORY_ALIASES = new Set([
  "daily conversation",
  "daily english",
  "daily",
  "general",
  "phrasal verbs",
  "phrasal verb",
  "idioms",
  "conversational",
  "conversation",
  "uncategorized",
]);

export function normalizeCategory(category?: string | null): string {
  if (!category || !category.trim()) {
    return "Daily Conversation";
  }

  const trimmed = category.trim();
  const lower = trimmed.toLowerCase();

  // Preserve Journey tracks (e.g. "Journey: 3600 Essential Words - Book 1") while mapping legacy Journey: C1 -> Journey: B2
  if (lower.startsWith("journey:")) {
    return normalizeLegacyJourneyCategory(trimmed);
  }

  if (
    LEGAL_CATEGORY_ALIASES.has(lower) ||
    lower.includes("legal") ||
    lower.includes("contract") ||
    lower.includes("law")
  ) {
    return "Legal English";
  }

  if (DAILY_CATEGORY_ALIASES.has(lower)) {
    return "Daily Conversation";
  }

  return trimmed;
}
