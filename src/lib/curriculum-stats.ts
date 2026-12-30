/**
 * Single Source of Truth for ChunkMaster public curriculum counts.
 *
 * Protected by `__tests__/lib/curriculum-stats.test.ts` so displayed numbers
 * stay synchronized with the JSON corpora (`3,600` main Essential words +
 * `1,600` Specialized career track terms = `5,200` curated entries).
 */

export const ESSENTIAL_MAIN_WORDS_COUNT = 3600;
export const SPECIALIZED_WORDS_COUNT = 1600;
export const TOTAL_CURATED_WORDS_COUNT =
  ESSENTIAL_MAIN_WORDS_COUNT + SPECIALIZED_WORDS_COUNT;

export const ESSENTIAL_BOOKS_COUNT = 6;
export const ESSENTIAL_UNITS_COUNT = 180;
export const SPECIALIZED_TRACKS_COUNT = 8;
export const READING_WORKS_COUNT = 34;
