import { Prisma } from "@prisma/client";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";

export class ReadingProgressError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
  }
}

function getParagraphCount(paragraphs: Prisma.JsonValue): number {
  if (!Array.isArray(paragraphs)) return 0;
  return paragraphs.length;
}

export async function calculateReadingProgressPercentage(
  tx: Prisma.TransactionClient,
  input: {
    itemId: string;
    itemType: "BOOK" | "STORY" | "ARTICLE";
    chapterIndex: number;
    paragraphIndex: number;
  }
) {
  if (isHiddenReadingItemId(input.itemId)) {
    throw new ReadingProgressError("Reading item was not found", 404);
  }

  const book = await tx.book.findUnique({
    where: { id: input.itemId },
    select: {
      type: true,
      chapters: {
        orderBy: { chapterIndex: "asc" },
        select: {
          chapterIndex: true,
          paragraphs: true,
        },
      },
    },
  });

  if (!book) {
    throw new ReadingProgressError("Reading item was not found", 404);
  }

  if (book.type !== input.itemType) {
    throw new ReadingProgressError("Reading item type does not match the stored item", 400);
  }

  const chapters = book.chapters.map((chapter) => ({
    chapterIndex: chapter.chapterIndex,
    paragraphCount: getParagraphCount(chapter.paragraphs),
  }));

  const totalParagraphs = chapters.reduce((sum, chapter) => sum + chapter.paragraphCount, 0);
  if (totalParagraphs <= 0) {
    throw new ReadingProgressError("Reading item has no readable paragraphs", 400);
  }

  const currentChapter = chapters.find((chapter) => chapter.chapterIndex === input.chapterIndex);
  if (!currentChapter) {
    throw new ReadingProgressError("Chapter index is out of range", 400);
  }

  if (input.paragraphIndex >= currentChapter.paragraphCount) {
    throw new ReadingProgressError("Paragraph index is out of range", 400);
  }

  const paragraphsBefore = chapters
    .filter((chapter) => chapter.chapterIndex < input.chapterIndex)
    .reduce((sum, chapter) => sum + chapter.paragraphCount, 0);

  const rawProgress = ((paragraphsBefore + input.paragraphIndex + 1) / totalParagraphs) * 100;
  return Math.min(Math.max(rawProgress, 0), 100);
}
