import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { handleApiError } from "@/lib/error-handler";
import { awardXP } from "@/lib/xp";
import {
  getWeeklyChallengeDedupeKey,
  getWeeklyChallengesSnapshot,
} from "@/lib/weekly-challenges";

const claimSchema = z.object({
  challengeId: z.string().min(1).max(64),
});

// POST /api/challenges/claim — Claim XP reward for a completed weekly challenge
export async function POST(request: Request) {
  const rejection = rejectUnsafeWrite(request);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await readApiJson(request);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = claimSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid challenge ID" }, { status: 400 });
    }

    const snapshot = await getWeeklyChallengesSnapshot(session.user.id);
    const item = snapshot.items.find((c) => c.id === parsed.data.challengeId);

    if (!item) {
      return NextResponse.json(
        { error: "Challenge is not active this week" },
        { status: 400 }
      );
    }

    if (!item.completed) {
      return NextResponse.json(
        { error: "Challenge is not yet completed" },
        { status: 400 }
      );
    }

    const xpResult = await awardXP(
      session.user.id,
      item.xpReward,
      `Weekly challenge completed: ${item.id}`,
      undefined,
      {
        sourceType: "WEEKLY_CHALLENGE",
        sourceId: `${snapshot.weekId}:${item.id}`,
        dedupeKey: getWeeklyChallengeDedupeKey(snapshot.weekId, item.id),
      }
    );

    return NextResponse.json({
      success: true,
      challengeId: item.id,
      weekId: snapshot.weekId,
      xpAwarded: xpResult.amount,
      alreadyClaimed: !xpResult.awarded,
    });
  } catch (error) {
    return handleApiError(error, "Failed to claim weekly challenge");
  }
}
