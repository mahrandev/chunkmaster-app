import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/error-handler";
import { searchDictionaryEntries } from "@/lib/dictionary-data";

const PUBLIC_SEARCH_CACHE_HEADERS = {
  "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
};

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q") ?? "";

    const trimmedQuery = query.trim();

    if (trimmedQuery.length < 2 || trimmedQuery.length > 100) {
      return NextResponse.json(
        { results: [] },
        { status: 200, headers: PUBLIC_SEARCH_CACHE_HEADERS }
      );
    }

    const results = searchDictionaryEntries(trimmedQuery, 20);
    return NextResponse.json(
      { results },
      { status: 200, headers: PUBLIC_SEARCH_CACHE_HEADERS }
    );
  } catch (error) {
    return handleApiError(error, "Failed to search dictionary");
  }
}
