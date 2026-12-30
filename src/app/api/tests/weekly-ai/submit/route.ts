import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { awardXP } from "@/lib/xp";
import { computeCooldownStatus } from "@/lib/placement-scoring";
import {
  WEEKLY_EXAM_LIMITS,
  buildWeeklyFallbackExaminerReport,
  evaluateWeeklyWritingWithAi,
  type WeeklyExamPaper,
  type WeeklyExamQuestionType,
  type WeeklyMissedChunkItem,
  type WeeklyQuestionReview,
} from "@/lib/weekly-exam-engine";

export const maxDuration = 60;

const submitWeeklySchema = z.object({
  sessionId: z.string().trim().min(1),
  objectiveAnswers: z
    .record(z.string(), z.number().int().min(0).max(3))
    .default({}),
  writingResponses: z.record(z.string(), z.string().max(4000)).default({}),
});

function toInputJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

const QUESTION_TYPE_TO_COURSE: Record<
  WeeklyExamQuestionType,
  "vocab" | "shadowing" | "reading" | "listening"
> = {
  vocab_mcq: "vocab",
  chunk_dialogue_mcq: "shadowing",
  reading_comp_mcq: "reading",
  listening_tts_mcq: "listening",
};

export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await readApiJson(req);
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = submitWeeklySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid submission payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const userId = session.user.id;
    const { sessionId, objectiveAnswers, writingResponses } = parsed.data;

    const examSession = await prisma.weeklyExamSession.findFirst({
      where: { id: sessionId, userId },
    });

    if (!examSession) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    if (examSession.status === "SUBMITTED") {
      return NextResponse.json(
        {
          error: "ALREADY_SUBMITTED",
          attemptId: examSession.attemptId,
        },
        { status: 409 }
      );
    }

    const now = new Date();
    const graceDeadlineMs =
      examSession.expiresAt.getTime() +
      WEEKLY_EXAM_LIMITS.submitGraceMinutes * 60 * 1000;

    if (
      examSession.status !== "IN_PROGRESS" ||
      now.getTime() > graceDeadlineMs
    ) {
      if (examSession.status === "IN_PROGRESS") {
        await prisma.weeklyExamSession.update({
          where: { id: examSession.id },
          data: { status: "EXPIRED" },
        });
      }
      return NextResponse.json(
        { error: "SESSION_EXPIRED" },
        { status: 400 }
      );
    }

    const paper = examSession.examPayload as unknown as WeeklyExamPaper;
    const objectiveQuestions = Array.isArray(paper?.objectiveQuestions)
      ? paper.objectiveQuestions
      : [];
    const writingTasks = Array.isArray(paper?.writingTasks)
      ? paper.writingTasks
      : [];

    const courseTallies: Record<
      "vocab" | "shadowing" | "reading" | "listening",
      { correct: number; total: number }
    > = {
      vocab: { correct: 0, total: 0 },
      shadowing: { correct: 0, total: 0 },
      reading: { correct: 0, total: 0 },
      listening: { correct: 0, total: 0 },
    };

    const questionReviews: WeeklyQuestionReview[] = [];
    const missedChunksMap = new Map<string, WeeklyMissedChunkItem>();
    let correctCount = 0;

    for (const q of objectiveQuestions) {
      const picked = objectiveAnswers[q.id];
      const selectedIndex =
        typeof picked === "number" && Number.isInteger(picked) && picked >= 0 && picked <= 3
          ? picked
          : null;
      const isCorrect = selectedIndex !== null && selectedIndex === q.correctIndex;
      if (isCorrect) correctCount += 1;

      const courseKey = QUESTION_TYPE_TO_COURSE[q.type];
      courseTallies[courseKey].total += 1;
      if (isCorrect) courseTallies[courseKey].correct += 1;

      questionReviews.push({
        id: q.id,
        type: q.type,
        promptEn: q.promptEn,
        promptAr: q.promptAr,
        selectedIndex,
        correctIndex: q.correctIndex,
        isCorrect,
        explanationEn: q.explanationEn,
        explanationAr: q.explanationAr,
      });

      if (!isCorrect && Array.isArray(q.targetChunks)) {
        for (const chunkRaw of q.targetChunks) {
          const chunk = chunkRaw.trim();
          if (!chunk) continue;
          const lower = chunk.toLowerCase();
          if (!missedChunksMap.has(lower)) {
            missedChunksMap.set(lower, {
              chunk: chunk.slice(0, 300),
              ipa: null,
              meaning: q.explanationEn.slice(0, 1000) || chunk,
              example: q.audioText || q.passage || q.promptEn,
              wordType: q.type === "vocab_mcq" ? "Word" : "Phrase",
              category: "Weekly Exam Recovery",
            });
          }
        }
      }
    }

    const totalCount = objectiveQuestions.length;
    const objectiveAccuracy =
      totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

    const writingEvaluations = await evaluateWeeklyWritingWithAi(
      writingTasks,
      writingResponses,
      examSession.cefrLevel,
      userId
    );

    const writingAvg =
      writingEvaluations.length > 0
        ? Math.round(
            writingEvaluations.reduce((sum, item) => sum + item.score, 0) /
              writingEvaluations.length
          )
        : objectiveAccuracy;

    const sectionPct = (key: "vocab" | "shadowing" | "reading" | "listening") => {
      const entry = courseTallies[key];
      return entry.total > 0
        ? Math.round((entry.correct / entry.total) * 100)
        : objectiveAccuracy;
    };

    const sectionScores = {
      vocab: sectionPct("vocab"),
      shadowing: sectionPct("shadowing"),
      reading: sectionPct("reading"),
      listening: sectionPct("listening"),
      writing: writingAvg,
    };

    const overallScore =
      writingEvaluations.length > 0
        ? Math.round(objectiveAccuracy * 0.75 + writingAvg * 0.25)
        : objectiveAccuracy;

    const missedChunks = Array.from(missedChunksMap.values()).slice(0, 16);
    const examinerReport = buildWeeklyFallbackExaminerReport({
      cefrLevel: examSession.cefrLevel,
      overallScore,
      sectionScores,
      missedChunks,
    });

    const baseXp = 40;
    const bonusXp = overallScore >= 85 ? 15 : 0;
    const targetXp = baseXp + bonusXp;

    const txResult = await prisma.$transaction(async (tx) => {
      const claimed = await tx.weeklyExamSession.updateMany({
        where: { id: examSession.id, userId, status: "IN_PROGRESS" },
        data: { status: "SUBMITTED", submittedAt: now },
      });

      if (claimed.count === 0) {
        const current = await tx.weeklyExamSession.findUnique({
          where: { id: examSession.id },
          select: { attemptId: true },
        });
        return {
          alreadySubmitted: true as const,
          createdAttemptId: current?.attemptId ?? examSession.attemptId ?? null,
          awardedAmount: 0,
        };
      }

      const attempt = await tx.testAttempt.create({
        data: {
          userId,
          testType: "WEEKLY_AI_PROGRESS",
          trackKey: examSession.cefrLevel,
          cefrLevel: examSession.cefrLevel,
          overallScore,
          sectionScores: toInputJson(sectionScores),
          details: toInputJson({
            gradingStatus: "COMPLETED",
            sessionId: examSession.id,
            objectiveSummary: {
              correctCount,
              totalCount,
              accuracyPercent: objectiveAccuracy,
            },
            questionReviews,
            writingEvaluations,
            missedChunks,
            examinerReport,
          }),
          xpAwarded: targetXp,
        },
      });

      await tx.weeklyExamSession.update({
        where: { id: examSession.id },
        data: {
          status: "SUBMITTED",
          attemptId: attempt.id,
          submittedAt: now,
        },
      });

      const xpRes = await awardXP(
        userId,
        targetXp,
        "Completed Weekly AI Progress Exam",
        tx,
        {
          sourceType: "WEEKLY_AI_EXAM",
          sourceId: examSession.id,
          dedupeKey: `weekly_ai_exam:${examSession.id}`,
        }
      );

      return {
        alreadySubmitted: false as const,
        createdAttemptId: attempt.id,
        awardedAmount: xpRes.awarded ? xpRes.amount : 0,
      };
    });

    if (txResult.alreadySubmitted) {
      return NextResponse.json(
        {
          error: "ALREADY_SUBMITTED",
          attemptId: txResult.createdAttemptId,
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      attemptId: txResult.createdAttemptId,
      overallScore,
      xpAwarded: txResult.awardedAmount,
      cooldown: computeCooldownStatus(
        examSession.generatedAt,
        WEEKLY_EXAM_LIMITS.cooldownDays,
        now
      ),
    });
  } catch (error) {
    return handleApiError(error, "Failed to submit Weekly AI Exam");
  }
}
