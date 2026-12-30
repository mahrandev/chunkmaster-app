import type { NextRequest } from "next/server";
import { discordRequest } from "@/lib/discord/http";

export function GET(req: NextRequest) {
  return discordRequest(req, "callback");
}
