import type { Paragraph, ReadingItemMetadata } from "@/types";

const READING_GENRES = new Set<ReadingItemMetadata["genre"]>([
  "Short Stories",
  "Novels",
  "Self-Development",
  "Science",
  "Legal",
]);

const READING_DIFFICULTIES = new Set<ReadingItemMetadata["difficulty"]>([
  "A1",
  "A2",
  "B1",
  "B2",
]);

export function toReadingItemType(value: string): ReadingItemMetadata["type"] {
  if (value === "ARTICLE") return "ARTICLE";
  if (value === "STORY") return "STORY";
  return "BOOK";
}

export function toReadingGenre(value: string): ReadingItemMetadata["genre"] {
  return READING_GENRES.has(value as ReadingItemMetadata["genre"])
    ? (value as ReadingItemMetadata["genre"])
    : "Science";
}

export function toReadingDifficulty(value: string): ReadingItemMetadata["difficulty"] {
  return READING_DIFFICULTIES.has(value as ReadingItemMetadata["difficulty"])
    ? (value as ReadingItemMetadata["difficulty"])
    : "B1";
}

export function toCoverGradient(value: unknown): ReadingItemMetadata["coverGradient"] {
  if (
    value &&
    typeof value === "object" &&
    "from" in value &&
    "to" in value &&
    typeof value.from === "string" &&
    typeof value.to === "string"
  ) {
    return { from: value.from, to: value.to };
  }

  return { from: "#2563eb", to: "#0891b2" };
}

export function toParagraphs(value: unknown): Paragraph[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((paragraph, index): Paragraph | null => {
      if (typeof paragraph === "string") {
        return { index, text: paragraph };
      }

      if (
        paragraph &&
        typeof paragraph === "object" &&
        "text" in paragraph &&
        typeof paragraph.text === "string"
      ) {
        const paragraphIndex =
          "index" in paragraph && typeof paragraph.index === "number"
            ? paragraph.index
            : index;
        return { index: paragraphIndex, text: paragraph.text };
      }

      return null;
    })
    .filter((paragraph): paragraph is Paragraph => Boolean(paragraph));
}
