import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/error-handler";
import { getStaticReadingItem, toLegacyBookApiRecord } from "@/lib/reading-static";

const PUBLIC_CACHE_HEADER = {
  "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
};

// GET /api/books/[id] — Retrieve a single book/article with chapters from static JSON (0 DB queries)
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const item = getStaticReadingItem(id);
    if (!item) {
      return NextResponse.json({ error: "Book not found" }, { status: 404 });
    }

    return NextResponse.json(
      {
        ...toLegacyBookApiRecord(item),
        chapters: item.chapters.map((ch) => ({
          bookId: item.id,
          chapterIndex: ch.index,
          titleEn: ch.title,
          titleAr: ch.titleAr,
          paragraphs: ch.paragraphs,
        })),
      },
      { headers: PUBLIC_CACHE_HEADER }
    );
  } catch (error) {
    return handleApiError(error, "Failed to retrieve book details");
  }
}
