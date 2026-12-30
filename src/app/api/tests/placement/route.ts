import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { getPlacementCooldownStatus } from "@/lib/placement-scoring";
import {
  pickNextPlacementForm,
  stripAnswersForClient,
} from "@/data/placement-test";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const startRequested = req.nextUrl.searchParams.get("start") === "1";

    if (!session?.user?.id) {
      const cooldown = getPlacementCooldownStatus(null);
      if (startRequested) {
        const nextForm = pickNextPlacementForm(null);
        return NextResponse.json({
          isGuest: true,
          cefrLevel: null,
          cefrUpdatedAt: null,
          cooldown,
          paper: stripAnswersForClient(nextForm),
          recentAttempts: [],
        });
      }

      return NextResponse.json({
        isGuest: true,
        cefrLevel: null,
        cefrUpdatedAt: null,
        cooldown,
        recentAttempts: [],
      });
    }

    const userId = session.user.id;

    const [user, recentAttempts] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          cefrLevel: true,
          cefrUpdatedAt: true,
          lastPlacementTestAt: true,
        },
      }),
      prisma.testAttempt.findMany({
        where: { userId, testType: "PLACEMENT" },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          cefrLevel: true,
          overallScore: true,
          sectionScores: true,
          details: true,
          xpAwarded: true,
          createdAt: true,
        },
      }),
    ]);

    const cooldown = getPlacementCooldownStatus(user?.lastPlacementTestAt ?? null);

    if (startRequested) {
      if (!cooldown.canTakeTest) {
        return NextResponse.json(
          { error: "COOLDOWN_ACTIVE", cooldown },
          { status: 429 }
        );
      }

      const lastDetails = recentAttempts[0]?.details as Record<string, unknown> | null | undefined;
      const lastFormId =
        lastDetails && typeof lastDetails.formId === "string"
          ? lastDetails.formId
          : null;
      const nextForm = pickNextPlacementForm(lastFormId);

      return NextResponse.json({
        cefrLevel: user?.cefrLevel ?? null,
        cefrUpdatedAt: user?.cefrUpdatedAt?.toISOString() ?? null,
        cooldown,
        paper: stripAnswersForClient(nextForm),
        recentAttempts,
      });
    }

    return NextResponse.json({
      cefrLevel: user?.cefrLevel ?? null,
      cefrUpdatedAt: user?.cefrUpdatedAt?.toISOString() ?? null,
      cooldown,
      recentAttempts,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load placement test status");
  }
}
