import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { getTrackExamMeta, loadTrackWordPool } from "@/lib/track-exam-loader";
import {
  generateTrackExam,
  getTrackCooldownStatus,
  getTrackExamSigningSecret,
  signTrackExamSeed,
  stripTrackExamAnswers,
} from "@/lib/track-exam-engine";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const trackKey = req.nextUrl.searchParams.get("trackKey")?.trim() || "";
    const meta = getTrackExamMeta(trackKey);
    if (!meta) {
      return NextResponse.json({ error: "Invalid trackKey" }, { status: 400 });
    }

    const latestAttempt = await prisma.testAttempt.findFirst({
      where: {
        userId: session.user.id,
        trackKey: meta.trackKey,
        testType: meta.testType,
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    const cooldown = getTrackCooldownStatus(latestAttempt?.createdAt ?? null);
    if (!cooldown.canTakeTest) {
      return NextResponse.json(
        { error: "COOLDOWN_ACTIVE", cooldown },
        { status: 429 }
      );
    }

    const pool = await loadTrackWordPool(trackKey);
    if (pool.length < 16) {
      return NextResponse.json(
        { error: "Insufficient vocabulary entries for this track" },
        { status: 500 }
      );
    }

    const seed = randomBytes(8).toString("hex");
    const secret = getTrackExamSigningSecret();
    const signature = signTrackExamSeed(session.user.id, trackKey, seed, secret);
    const exam = generateTrackExam(meta, pool, seed);

    return NextResponse.json({
      track: meta,
      seed,
      signature,
      cooldown,
      paper: stripTrackExamAnswers(exam),
    });
  } catch (error) {
    return handleApiError(error, "Failed to generate track exam");
  }
}
