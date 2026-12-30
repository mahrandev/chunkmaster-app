import type { NextRequest } from "next/server";
import { discordRequest } from "@/lib/discord/http";

export function POST(req: NextRequest) {
  return discordRequest(req, "confirm");
}
