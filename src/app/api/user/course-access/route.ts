import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { getUserCompletionSnapshot } from "@/lib/completions";
import { getServerLevelAccess } from "@/lib/level-access";
import { toReadingItemType } from "@/features/reading/item-mapping";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const [completionSnapshot, readingRows] = await Promise.all([
      getUserCompletionSnapshot(userId),
      prisma.readingProgress.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        select: {
          itemId: true,
          itemType: true,
          chapterIndex: true,
          paragraphIndex: true,
          progressPercentage: true,
          maxProgressPercentage: true,
          updatedAt: true,
        },
      }),
    ]);

    const access = await getServerLevelAccess({
      userId,
      email: session.user.email,
      byLevel: completionSnapshot.byLevel,
    });

    const completedVocabUnits: string[] = [];
    const completedListeningIds: string[] = [];
    const completedShadowingIds: string[] = [];

    for (const item of completionSnapshot.completions) {
      if (item.contentType === "VOCAB_UNIT") {
        completedVocabUnits.push(item.contentId);
      } else if (item.contentType === "LISTENING") {
        completedListeningIds.push(item.contentId);
      } else if (item.contentType === "SHADOWING") {
        completedShadowingIds.push(item.contentId);
      }
    }

    return NextResponse.json(
      {
        maxUnlockedLevel: access.maxUnlockedLevel,
        activeLevel: access.activeLevel,
        isStaff: access.isStaff,
        completedVocabUnits,
        completedListeningIds,
        completedShadowingIds,
        readingProgress: readingRows.map((p) => ({
          itemId: p.itemId,
          itemType: toReadingItemType(p.itemType),
          chapterIndex: p.chapterIndex,
          paragraphIndex: p.paragraphIndex,
          progressPercentage: p.progressPercentage,
          maxProgressPercentage: p.maxProgressPercentage,
          updatedAt: p.updatedAt.toISOString(),
        })),
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    return handleApiError(error, "Failed to retrieve course access");
  }
}
