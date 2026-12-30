import { after } from "next/server";
import { handleInteraction } from "@/lib/discord/interactions";

export const runtime = "nodejs";

export function POST(request: Request) {
  return handleInteraction(request, after);
}
