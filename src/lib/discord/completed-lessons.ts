/**
 * Optional manual fallback for marking Speaking Club topics completed before
 * Discord `/recap` is live. Keys are topic IDs (e.g. "introductions"), values
 * are ISO dates (YYYY-MM-DD). Live `/recap` rows from PostgreSQL merge on top.
 */
export const MANUAL_COMPLETED_TOPICS: Record<string, string> = {};
