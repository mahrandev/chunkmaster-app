// Server-only static reading library loader (0 Neon DB queries).
// Reads book metadata from `READING_LIBRARY_METADATA` and chapters from `src/data/*.json`
// mapped via `CHAPTERS_FILE_BY_ID`, caching parsed JSON chapters in memory.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CHAPTERS_FILE_BY_ID,
  READING_LIBRARY_METADATA,
} from "@/data/reading-library";
import { findReadingChapterAudio } from "@/data/reading-audio-manifest";
import {
  HIDDEN_READING_ITEM_IDS,
  isHiddenReadingItemId,
} from "@/features/reading/library-visibility";
import type { ReadingItem, ReadingItemMetadata } from "@/types";

interface RawChapterJson {
  index: number;
  title: string;
  titleAr?: string;
  paragraphs: Array<{ index: number; text: string }>;
}

const CEFR_RANK: Record<ReadingItemMetadata["difficulty"], number> = {
  A1: 0,
  A2: 1,
  B1: 2,
  B2: 3,
};

const chaptersCache = new Map<string, ReadingItem["chapters"]>();

function loadStaticChapters(id: string): ReadingItem["chapters"] {
  const cached = chaptersCache.get(id);
  if (cached) return cached;

  const file = CHAPTERS_FILE_BY_ID[id];
  if (!file) return [];

  const filePath = join(process.cwd(), "src", "data", file);
  if (!existsSync(filePath)) return [];

  const raw = JSON.parse(readFileSync(filePath, "utf-8")) as RawChapterJson[];
  const chapters: ReadingItem["chapters"] = raw.map((ch) => ({
    index: ch.index,
    title: ch.title,
    titleAr: ch.titleAr || ch.title,
    paragraphs: ch.paragraphs.map((p) => ({
      index: p.index,
      text: p.text,
    })),
  }));
  chaptersCache.set(id, chapters);
  return chapters;
}

export function getStaticReadingCatalog(): ReadingItemMetadata[] {
  return READING_LIBRARY_METADATA.filter(
    (meta) => !HIDDEN_READING_ITEM_IDS.includes(meta.id as (typeof HIDDEN_READING_ITEM_IDS)[number])
  )
    .map((meta) => ({
      ...meta,
      hasAudio: Boolean(findReadingChapterAudio(meta.id, 0)),
    }))
    .sort((a, b) => CEFR_RANK[a.difficulty] - CEFR_RANK[b.difficulty]);
}

export function getStaticReadingItem(id: string): ReadingItem | null {
  if (isHiddenReadingItemId(id)) return null;
  const meta = READING_LIBRARY_METADATA.find((item) => item.id === id);
  if (!meta) return null;

  return {
    ...meta,
    hasAudio: Boolean(findReadingChapterAudio(meta.id, 0)),
    chapters: loadStaticChapters(meta.id),
  };
}

export function toLegacyBookApiRecord(meta: ReadingItemMetadata) {
  return {
    id: meta.id,
    titleEn: meta.title,
    titleAr: meta.titleAr,
    author: meta.author,
    difficulty: meta.difficulty,
    genre: meta.genre,
    genreAr: meta.genreAr,
    category: meta.category,
    coverGradient: meta.coverGradient,
    iconName: meta.iconName,
    coverImage: meta.coverImage ?? null,
    pagesCount: meta.pagesCount ?? 1,
    descriptionEn: meta.description ?? "",
    descriptionAr: meta.descriptionAr ?? "",
    type: meta.type,
    hasAudio: Boolean(meta.hasAudio),
    narratorAccent: meta.narratorAccent ?? "US",
  };
}
