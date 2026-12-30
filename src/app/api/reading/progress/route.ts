import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/error-handler";
import { awardXP } from "@/lib/xp";
import { Prisma } from "@prisma/client";
import {
  calculateReadingProgressPercentage,
  ReadingProgressError,
} from "@/features/reading/progress";


const progressSchema = z.object({
  itemId: z.string().min(1, "Item ID is required"),
  itemType: z.enum(["BOOK", "STORY", "ARTICLE"]),
  chapterIndex: z.number().nonnegative(),
  paragraphIndex: z.number().nonnegative(),
  progressPercentage: z.number().min(0).max(100).optional(),
});

async function runSerializableProgressTransaction<T>(
  callback: (tx: Prisma.TransactionClient) => Promise<T>
) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.$transaction(callback, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt < 2
      ) {
        continue;
      }
      throw error;
    }
  }

  throw new Error("Serializable transaction retry limit reached");
}

// GET /api/reading/progress — Retrieve reading progress for the authenticated user
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const itemId = searchParams.get("itemId");

    const userId = session.user.id;

    if (itemId) {
      const progress = await prisma.readingProgress.findUnique({
        where: {
          userId_itemId: { userId, itemId }
        }
      });
      return NextResponse.json({ progress });
    }

    const progresses = await prisma.readingProgress.findMany({
      where: { userId }
    });

    return NextResponse.json({ progresses });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve reading progress");
  }
}

// POST /api/reading/progress — Save/Update reading progress
export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await readApiJson(req).catch(() => null);
    const parsed = progressSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid progress data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const userId = session.user.id;
    const { itemId, itemType, chapterIndex, paragraphIndex, progressPercentage } = parsed.data;
    const isResetRequest = chapterIndex === 0 && paragraphIndex === 0 && progressPercentage === 0;

    const progressTxResult = await runSerializableProgressTransaction(async (tx) => {
      const existing = await tx.readingProgress.findUnique({
        where: {
          userId_itemId: { userId, itemId }
        }
      });

      const serverProgressPercentage = isResetRequest
        ? 0
        : await calculateReadingProgressPercentage(tx, {
          itemId,
          itemType,
          chapterIndex,
          paragraphIndex,
        });

      const oldMax = existing?.maxProgressPercentage ?? 0.0;
      const newMax = isResetRequest ? oldMax : Math.max(oldMax, serverProgressPercentage);
      const delta = newMax - oldMax;
      const xpToAward = Math.floor(delta);

      const progress = await tx.readingProgress.upsert({
        where: {
          userId_itemId: { userId, itemId }
        },
        create: {
          userId,
          itemId,
          itemType,
          chapterIndex,
          paragraphIndex,
          progressPercentage: serverProgressPercentage,
          maxProgressPercentage: newMax,
        },
        update: {
          chapterIndex,
          paragraphIndex,
          progressPercentage: serverProgressPercentage,
          maxProgressPercentage: newMax,
        }
      });

      if (xpToAward > 0) {
        await awardXP(userId, xpToAward, "reading_progress", tx, {
          sourceType: "reading_progress",
          sourceId: itemId,
          dedupeKey: `reading:${itemId}:${Math.floor(newMax)}`,
        });
      }

      return { progress, xpAwarded: xpToAward };
    });

    return NextResponse.json({ progress: progressTxResult.progress, xpAwarded: progressTxResult.xpAwarded });
  } catch (error) {
    if (error instanceof ReadingProgressError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return handleApiError(error, "Failed to save reading progress");
  }
}
