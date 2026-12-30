/** Match lexical chunks across search, FSRS and Discord without loading the course catalog. */
export function normalizeChunkKey(raw: string): string {
  if (typeof raw !== "string") return "";

  let normalized = raw
    .replace(/[\u2018\u2019\u201A\u201B\u2032]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F\u2033]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .trim()
    .replace(/\s+/g, " ");

  if (!normalized) return "";

  normalized = normalized
    .replace(/^[^A-Za-z0-9\u0600-\u06FF]+/, "")
    .replace(/[^A-Za-z0-9\u0600-\u06FF]+$/, "");

  return normalized.trim().toLowerCase();
}
