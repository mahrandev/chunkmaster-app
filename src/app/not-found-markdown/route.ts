import { NextResponse } from "next/server";
import { buildNotFoundMarkdown } from "@/lib/llms-content";

export function GET() {
  return new NextResponse(buildNotFoundMarkdown(), {
    status: 404,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
