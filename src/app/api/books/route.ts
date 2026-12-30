import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/error-handler";
import { getStaticReadingCatalog, toLegacyBookApiRecord } from "@/lib/reading-static";

const PUBLIC_CACHE_HEADER = {
  "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
};

// GET /api/books — Retrieve all books/articles from static library (0 DB queries)
export async function GET() {
  try {
    const books = getStaticReadingCatalog().map(toLegacyBookApiRecord);
    return NextResponse.json(books, { headers: PUBLIC_CACHE_HEADER });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve books");
  }
}
