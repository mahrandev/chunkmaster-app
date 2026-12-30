import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { computeCooldownStatus } from "@/lib/placement-scoring";
import {
  WEEKLY_EXAM_LIMITS,
  buildWeeklyExamGroundedScope,
  stripWeeklyExamAnswers,
  type WeeklyExamPaper,
} from "@/lib/weekly-exam-engine";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const now = new Date();

    const [latestSession, latestWeeklyAttempt] = await Promise.all([
      prisma.weeklyExamSession.findFirst({
        where: { userId },
        orderBy: { generatedAt: "desc" },
      }),
      prisma.testAttempt.findFirst({
        where: { userId, testType: "WEEKLY_AI_PROGRESS" },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      }),
    ]);

    let sessionStatus = latestSession?.status ?? null;
    if (
      latestSession &&
      sessionStatus === "IN_PROGRESS" &&
      now.getTime() >= latestSession.expiresAt.getTime()
    ) {
      await prisma.weeklyExamSession.update({
        where: { id: latestSession.id },
        data: { status: "EXPIRED" },
      });
      sessionStatus = "EXPIRED";
    }

    const lastSubmittedSession =
      latestSession && sessionStatus === "SUBMITTED"
        ? latestSession
        : latestSession
          ? await prisma.weeklyExamSession.findFirst({
              where: { userId, status: "SUBMITTED" },
              orderBy: { generatedAt: "desc" },
              select: { generatedAt: true },
            })
          : null;
    const lastSubmittedAt = lastSubmittedSession?.generatedAt ?? null;
    const scope = await buildWeeklyExamGroundedScope(userId, lastSubmittedAt);

    const activeSession =
      latestSession && sessionStatus === "IN_PROGRESS"
        ? {
            sessionId: latestSession.id,
            cefrLevel: latestSession.cefrLevel,
            groundedScope: latestSession.groundedScope,
            generatedAt: latestSession.generatedAt.toISOString(),
            expiresAt: latestSession.expiresAt.toISOString(),
            paper: stripWeeklyExamAnswers(
              latestSession.examPayload as unknown as WeeklyExamPaper
            ),
          }
        : null;

    const cooldown = latestSession
      ? computeCooldownStatus(
          latestSession.generatedAt,
          WEEKLY_EXAM_LIMITS.cooldownDays,
          now
        )
      : computeCooldownStatus(null, WEEKLY_EXAM_LIMITS.cooldownDays, now);

    return NextResponse.json({
      eligible: scope.totalCompletedItems >= WEEKLY_EXAM_LIMITS.minCompletedItems,
      completedCount: scope.totalCompletedItems,
      newCompletedCount: scope.newCompletedCount,
      cefrLevel: scope.cefrLevel,
      activeSession,
      cooldown,
      lastAttemptId:
        latestSession?.attemptId ?? latestWeeklyAttempt?.id ?? null,
    });
  } catch (error) {
    return handleApiError(error, "Failed to load Weekly AI Exam status");
  }
}
