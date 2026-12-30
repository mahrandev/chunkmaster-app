import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import {
  computeCooldownStatus,
  getPlacementCooldownStatus,
  type ComprehensiveExaminerReport,
} from "@/lib/placement-scoring";
import { getTrackCooldownStatus } from "@/lib/track-exam-engine";
import { getUserCompletionSnapshot } from "@/lib/completions";
import {
  WEEKLY_EXAM_LIMITS,
  stripWeeklyExamAnswers,
  type WeeklyExamPaper,
} from "@/lib/weekly-exam-engine";
import type {
  WeeklyExamAttemptSummary,
  WeeklyExamStatusPayload,
} from "@/lib/weekly-exam-types";
import { resolveActiveCurriculumLevel } from "@/lib/active-level";
import type {
  SerializedTestAttempt,
  TrackAttemptSummary,
} from "@/app/(app)/tests/tests-client";

const STALE_GRADING_MS = 180_000;

function resolveGradingStatus(
  details: Record<string, unknown>,
  createdAt: Date
): "GRADING" | "COMPLETED" | "FAILED" {
  const raw =
    typeof details.gradingStatus === "string"
      ? details.gradingStatus
      : "COMPLETED";
  if (raw === "GRADING" && Date.now() - createdAt.getTime() > STALE_GRADING_MS) {
    return "FAILED";
  }
  if (raw === "GRADING" || raw === "FAILED") {
    return raw;
  }
  return "COMPLETED";
}

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const now = new Date();

    const trackAttemptsPromise =
      typeof prisma.$queryRaw === "function"
        ? prisma.$queryRaw<
            Array<{
              id: string;
              trackKey: string | null;
              overallScore: number;
              gradingStatus: string | null;
              createdAt: Date;
            }>
          >`
            SELECT
              "id",
              "trackKey",
              "overallScore",
              "details"->>'gradingStatus' AS "gradingStatus",
              "createdAt"
            FROM "TestAttempt"
            WHERE "userId" = ${userId}
              AND "testType" IN ('JOURNEY_BOOK', 'SPECIALIZED_TRACK')
            ORDER BY "createdAt" DESC
            LIMIT 150
          `
        : prisma.testAttempt
            .findMany({
              where: {
                userId,
                testType: { in: ["JOURNEY_BOOK", "SPECIALIZED_TRACK"] },
              },
              orderBy: { createdAt: "desc" },
              take: 150,
              select: {
                id: true,
                trackKey: true,
                overallScore: true,
                details: true,
                createdAt: true,
              },
            })
            .then((rows) =>
              rows.map((r) => {
                const d = (r.details ?? {}) as Record<string, unknown>;
                return {
                  id: r.id,
                  trackKey: r.trackKey,
                  overallScore: r.overallScore,
                  gradingStatus:
                    typeof d.gradingStatus === "string" ? d.gradingStatus : null,
                  createdAt: r.createdAt,
                };
              })
            );

    const [
      user,
      placementAttemptsRaw,
      trackAttemptsRaw,
      completionSnapshot,
      latestWeeklySessionMeta,
      weeklyAttemptsRaw,
    ] = await Promise.all([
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
      trackAttemptsPromise,
      getUserCompletionSnapshot(userId),
      prisma.weeklyExamSession.findFirst({
        where: { userId },
        orderBy: { generatedAt: "desc" },
        select: {
          id: true,
          cefrLevel: true,
          status: true,
          attemptId: true,
          generatedAt: true,
          expiresAt: true,
        },
      }),
      prisma.testAttempt.findMany({
        where: { userId, testType: "WEEKLY_AI_PROGRESS" },
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          cefrLevel: true,
          overallScore: true,
          xpAwarded: true,
          createdAt: true,
        },
      }),
    ]);

    const attempts: SerializedTestAttempt[] = placementAttemptsRaw.map((row) => {
      const scores = (row.sectionScores ?? {}) as Record<string, unknown>;
      const details = (row.details ?? {}) as Record<string, unknown>;
      const status = resolveGradingStatus(details, row.createdAt);

      return {
        id: row.id,
        status,
        cefrLevel: row.cefrLevel
          ? (resolveActiveCurriculumLevel(row.cefrLevel) ?? row.cefrLevel)
          : null,
        overallScore: row.overallScore,
        sectionScores: {
          grammarVocab: Number(scores.grammarVocab ?? 0),
          reading: Number(scores.reading ?? 0),
          listening: Number(scores.listening ?? 0),
          writing: Number(scores.writing ?? 0),
        },
        cappedReason:
          typeof details.cappedReason === "string" ? details.cappedReason : null,
        recommendedTrack:
          details.recommendedTrack && typeof details.recommendedTrack === "object"
            ? (details.recommendedTrack as SerializedTestAttempt["recommendedTrack"])
            : null,
        writingFeedback:
          details.writingFeedback && typeof details.writingFeedback === "object"
            ? (details.writingFeedback as SerializedTestAttempt["writingFeedback"])
            : null,
        examinerReport:
          details.examinerReport && typeof details.examinerReport === "object"
            ? (details.examinerReport as ComprehensiveExaminerReport)
            : null,
        xpAwarded: row.xpAwarded,
        createdAt: row.createdAt.toISOString(),
      };
    });

    const trackSummaries: Record<string, TrackAttemptSummary> = {};
    for (const row of trackAttemptsRaw) {
      if (!row.trackKey) continue;
      const status = resolveGradingStatus(
        row.gradingStatus ? { gradingStatus: row.gradingStatus } : {},
        row.createdAt
      );
      const isCompleted = status === "COMPLETED";

      const existing = trackSummaries[row.trackKey];
      if (!existing) {
        trackSummaries[row.trackKey] = {
          latestAttemptId: row.id,
          latestCompletedAttemptId: isCompleted ? row.id : null,
          latestStatus: status,
          bestScore: isCompleted ? row.overallScore : 0,
          passed: isCompleted && row.overallScore >= 75,
          attemptsCount: 1,
          lastAttemptAt: row.createdAt.toISOString(),
          cooldown: getTrackCooldownStatus(row.createdAt, now),
        };
      } else {
        existing.attemptsCount += 1;
        if (isCompleted) {
          if (!existing.latestCompletedAttemptId) {
            existing.latestCompletedAttemptId = row.id;
          }
          if (row.overallScore > existing.bestScore) {
            existing.bestScore = row.overallScore;
          }
          if (row.overallScore >= 75) {
            existing.passed = true;
          }
        }
      }
    }

    const isSessionActive = Boolean(
      latestWeeklySessionMeta &&
        latestWeeklySessionMeta.status === "IN_PROGRESS" &&
        now.getTime() < latestWeeklySessionMeta.expiresAt.getTime()
    );

    const activeWeeklySessionPayload =
      isSessionActive && latestWeeklySessionMeta
        ? await prisma.weeklyExamSession.findUnique({
            where: { id: latestWeeklySessionMeta.id },
            select: { groundedScope: true, examPayload: true },
          })
        : null;

    const weeklyAttempts: WeeklyExamAttemptSummary[] = weeklyAttemptsRaw.map(
      (row) => ({
        id: row.id,
        cefrLevel: row.cefrLevel,
        overallScore: row.overallScore,
        xpAwarded: row.xpAwarded,
        createdAt: row.createdAt.toISOString(),
      })
    );

    const resolvedWeeklyLevel =
      resolveActiveCurriculumLevel(user?.cefrLevel) ?? "A1";

    const lastSubmittedWeeklySession =
      latestWeeklySessionMeta?.status === "SUBMITTED"
        ? latestWeeklySessionMeta
        : latestWeeklySessionMeta
          ? await prisma.weeklyExamSession.findFirst({
              where: { userId, status: "SUBMITTED" },
              orderBy: { generatedAt: "desc" },
              select: { generatedAt: true },
            })
          : null;

    const weeklyStatus: WeeklyExamStatusPayload = {
      eligible:
        completionSnapshot.completions.length >=
        WEEKLY_EXAM_LIMITS.minCompletedItems,
      completedCount: completionSnapshot.completions.length,
      newCompletedCount: lastSubmittedWeeklySession
        ? completionSnapshot.completions.filter(
            (item) =>
              new Date(item.completedAt).getTime() >
              lastSubmittedWeeklySession.generatedAt.getTime()
          ).length
        : completionSnapshot.completions.length,
      cefrLevel: resolvedWeeklyLevel,
      activeSession:
        isSessionActive && latestWeeklySessionMeta && activeWeeklySessionPayload
          ? {
              sessionId: latestWeeklySessionMeta.id,
              cefrLevel: latestWeeklySessionMeta.cefrLevel,
              groundedScope: (activeWeeklySessionPayload.groundedScope ??
                {}) as WeeklyExamStatusPayload["activeSession"] extends infer T
                ? T extends { groundedScope: infer G }
                  ? G
                  : never
                : never,
              generatedAt: latestWeeklySessionMeta.generatedAt.toISOString(),
              expiresAt: latestWeeklySessionMeta.expiresAt.toISOString(),
              paper: stripWeeklyExamAnswers(
                activeWeeklySessionPayload.examPayload as unknown as WeeklyExamPaper
              ),
            }
          : null,
      cooldown: latestWeeklySessionMeta
        ? computeCooldownStatus(
            latestWeeklySessionMeta.generatedAt,
            WEEKLY_EXAM_LIMITS.cooldownDays,
            now
          )
        : computeCooldownStatus(null, WEEKLY_EXAM_LIMITS.cooldownDays, now),
      lastAttemptId:
        latestWeeklySessionMeta?.attemptId ?? weeklyAttempts[0]?.id ?? null,
    };

    return NextResponse.json(
      {
        cefrLevel: user?.cefrLevel
          ? (resolveActiveCurriculumLevel(user.cefrLevel) ?? user.cefrLevel)
          : null,
        cefrUpdatedAt: user?.cefrUpdatedAt?.toISOString() ?? null,
        cooldown: getPlacementCooldownStatus(user?.lastPlacementTestAt ?? null, now),
        attempts,
        trackSummaries,
        weeklyStatus,
        weeklyAttempts,
        serverNowIso: now.toISOString(),
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    return handleApiError(error, "Failed to load tests hub status");
  }
}
