import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/error-handler";

function isValidCronAuth(authHeader: string | null, cronSecret: string): boolean {
  if (typeof authHeader !== "string") return false;
  const expectedBuf = Buffer.from(`Bearer ${cronSecret}`, "utf8");
  const providedBuf = Buffer.from(authHeader, "utf8");
  if (expectedBuf.length !== providedBuf.length) return false;
  return timingSafeEqual(expectedBuf, providedBuf);
}

export async function GET(req: NextRequest) {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (!cronSecret) {
      console.error("[Cron] CRON_SECRET is not configured.");
      return NextResponse.json({ error: "Cron is not configured" }, { status: 503 });
    }

    const authHeader = req.headers.get("Authorization");
    if (!isValidCronAuth(authHeader, cronSecret)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Delete XpEvent rows older than 90 days
    const deleteResult = await prisma.xpEvent.deleteMany({
      where: {
        createdAt: {
          lt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
        }
      }
    });

    return NextResponse.json({ success: true, deletedCount: deleteResult.count });
  } catch (error) {
    return handleApiError(error, "Failed to run cron cleanup-xp-events");
  }
}
