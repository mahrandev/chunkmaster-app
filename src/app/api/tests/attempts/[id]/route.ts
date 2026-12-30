import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { getTrackExamMeta } from "@/lib/track-exam-loader";
import { getTrackCooldownStatus } from "@/lib/track-exam-engine";
import { getPlacementFormById } from "@/data/placement-test";
import {
  buildPlacementQuestionReviews,
  computeCooldownStatus,
  getPlacementCooldownStatus,
  sanitizeSubmittedAnswers,
  type PlacementQuestionReview,
} from "@/lib/placement-scoring";
import { resolveActiveCurriculumLevel } from "@/lib/active-level";
import { normalizeLegacyLevel } from "@/lib/legacy-level";

const STALE_GRADING_MS = 180_000;

function reconstructPlacementQuestionReviews(
  details: Record<string, unknown>
): PlacementQuestionReview[] {
  if (
    !details.submittedAnswers ||
    typeof details.submittedAnswers !== "object" ||
    Array.isArray(details.submittedAnswers)
  ) {
    return [];
  }

  const formId = typeof details.formId === "string" ? details.formId : "";
  const form = getPlacementFormById(formId);
  if (!form) return [];

  const sanitized = sanitizeSubmittedAnswers(details.submittedAnswers, form);
  return buildPlacementQuestionReviews(form, sanitized);
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const attempt = await prisma.testAttempt.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!attempt) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    const details = (attempt.details ?? {}) as Record<string, unknown>;
    const scores = (attempt.sectionScores ?? {}) as Record<string, unknown>;
    const rawStatus =
      typeof details.gradingStatus === "string"
        ? details.gradingStatus
        : "COMPLETED";

    const isStaleGrading =
      rawStatus === "GRADING" &&
      Date.now() - attempt.createdAt.getTime() > STALE_GRADING_MS;
    const status = isStaleGrading ? "FAILED" : rawStatus;

    if (status !== "COMPLETED") {
      return NextResponse.json({
        id: attempt.id,
        testType: attempt.testType,
        trackKey: attempt.trackKey,
        status,
        createdAt: attempt.createdAt.toISOString(),
        ...(status === "FAILED" && attempt.testType === "PLACEMENT"
          ? { questionReviews: reconstructPlacementQuestionReviews(details) }
          : {}),
      });
    }

    if (attempt.testType === "PLACEMENT") {
      const rawRecommended =
        details.recommendedTrack && typeof details.recommendedTrack === "object"
          ? (details.recommendedTrack as Record<string, unknown>)
          : null;
      const normalizedRecommended =
        rawRecommended && typeof rawRecommended.code === "string"
          ? {
              ...rawRecommended,
              code: normalizeLegacyLevel(rawRecommended.code),
            }
          : rawRecommended;

      return NextResponse.json({
        id: attempt.id,
        testType: attempt.testType,
        trackKey: attempt.trackKey,
        status: "COMPLETED",
        shareToken: attempt.shareToken ?? null,
        createdAt: attempt.createdAt.toISOString(),
        cooldown: getPlacementCooldownStatus(attempt.createdAt),
        placementResult: {
          cefrLevel: resolveActiveCurriculumLevel(attempt.cefrLevel) ?? "B1",
          overallScore: attempt.overallScore,
          sectionScores: {
            grammarVocab: Number(scores.grammarVocab ?? 0),
            reading: Number(scores.reading ?? 0),
            listening: Number(scores.listening ?? 0),
            writing: Number(scores.writing ?? 0),
          },
          cappedReason:
            typeof details.cappedReason === "string" ? details.cappedReason : null,
          recommendedTrack: normalizedRecommended,
          writingFeedback:
            details.writingFeedback && typeof details.writingFeedback === "object"
              ? details.writingFeedback
              : null,
          examinerReport:
            details.examinerReport && typeof details.examinerReport === "object"
              ? details.examinerReport
              : null,
          questionReviews: reconstructPlacementQuestionReviews(details),
          xpAwarded: attempt.xpAwarded,
          createdAt: attempt.createdAt.toISOString(),
        },
      });
    }

    if (attempt.testType === "WEEKLY_AI_PROGRESS") {
      const rawMissedChunks = Array.isArray(details.missedChunks)
        ? (details.missedChunks as Array<Record<string, unknown>>)
        : [];
      const chunkNames = rawMissedChunks
        .map((w) => (typeof w.chunk === "string" ? w.chunk : ""))
        .filter(Boolean);

      const existingCards =
        chunkNames.length > 0
          ? await prisma.card.findMany({
              where: {
                userId: session.user.id,
                OR: chunkNames.map((c) => ({
                  chunk: { equals: c, mode: "insensitive" },
                })),
              },
              select: { chunk: true },
            })
          : [];
      const existingLowerSet = new Set(
        existingCards.map((c) => c.chunk.toLowerCase())
      );

      const missedChunks = rawMissedChunks.map((w) => {
        const chunk = typeof w.chunk === "string" ? w.chunk : "";
        return {
          chunk,
          ipa: typeof w.ipa === "string" ? w.ipa : null,
          meaning: typeof w.meaning === "string" ? w.meaning : "",
          example: typeof w.example === "string" ? w.example : "",
          wordType: typeof w.wordType === "string" ? w.wordType : "Phrase",
          category:
            typeof w.category === "string"
              ? w.category
              : "Weekly Exam Recovery",
          alreadyInDeck: existingLowerSet.has(chunk.toLowerCase()),
        };
      });

      const obj = (details.objectiveSummary ?? {}) as Record<string, unknown>;
      return NextResponse.json({
        id: attempt.id,
        testType: attempt.testType,
        trackKey: attempt.trackKey,
        status: "COMPLETED",
        shareToken: null,
        createdAt: attempt.createdAt.toISOString(),
        cooldown: computeCooldownStatus(attempt.createdAt, 7),
        weeklyResult: {
          attemptId: attempt.id,
          createdAt: attempt.createdAt.toISOString(),
          cefrLevel: attempt.cefrLevel || attempt.trackKey || "A1",
          overallScore: attempt.overallScore,
          sectionScores: {
            vocab: Number(scores.vocab ?? 0),
            shadowing: Number(scores.shadowing ?? 0),
            reading: Number(scores.reading ?? 0),
            listening: Number(scores.listening ?? 0),
            writing: Number(scores.writing ?? 0),
          },
          objectiveSummary: {
            correctCount: Number(obj.correctCount ?? 0),
            totalCount: Number(obj.totalCount ?? 0),
            accuracyPercent: Number(obj.accuracyPercent ?? 0),
          },
          questionReviews: Array.isArray(details.questionReviews)
            ? details.questionReviews
            : [],
          writingEvaluations: Array.isArray(details.writingEvaluations)
            ? details.writingEvaluations
            : [],
          missedChunks,
          examinerReport:
            details.examinerReport && typeof details.examinerReport === "object"
              ? details.examinerReport
              : null,
          xpAwarded: attempt.xpAwarded,
        },
      });
    }

    // Track exam attempt ("JOURNEY_BOOK" | "SPECIALIZED_TRACK")
    const meta = attempt.trackKey ? getTrackExamMeta(attempt.trackKey) : null;
    const rawMissed = Array.isArray(details.missedWords)
      ? (details.missedWords as Array<Record<string, unknown>>)
      : [];

    const chunksToCheck = rawMissed
      .map((w) => (typeof w.chunk === "string" ? w.chunk : ""))
      .filter(Boolean);

    const existingCards =
      chunksToCheck.length > 0
        ? await prisma.card.findMany({
            where: {
              userId: session.user.id,
              OR: chunksToCheck.map((c) => ({
                chunk: { equals: c, mode: "insensitive" },
              })),
            },
            select: { chunk: true },
          })
        : [];
    const existingLowerSet = new Set(existingCards.map((c) => c.chunk.toLowerCase()));

    const missedWords = rawMissed.map((w) => {
      const chunk = typeof w.chunk === "string" ? w.chunk : "";
      return {
        chunk,
        ipa: typeof w.ipa === "string" ? w.ipa : null,
        meaning: typeof w.meaning === "string" ? w.meaning : "",
        example: typeof w.example === "string" ? w.example : "",
        wordType: typeof w.wordType === "string" ? w.wordType : "Vocabulary",
        category:
          typeof w.category === "string"
            ? w.category
            : meta?.categoryName || "Daily Conversation",
        alreadyInDeck: existingLowerSet.has(chunk.toLowerCase()),
      };
    });

    const obj = (details.objective ?? {}) as Record<string, unknown>;
    const cooldown = getTrackCooldownStatus(attempt.createdAt);

    return NextResponse.json({
      id: attempt.id,
      testType: attempt.testType,
      trackKey: attempt.trackKey,
      status: "COMPLETED",
      shareToken: null,
      createdAt: attempt.createdAt.toISOString(),
      cooldown,
      trackResult: {
        attemptId: attempt.id,
        createdAt: attempt.createdAt.toISOString(),
        trackKey: attempt.trackKey || "",
        testType:
          attempt.testType === "SPECIALIZED_TRACK"
            ? "SPECIALIZED_TRACK"
            : "JOURNEY_BOOK",
        trackTitleEn:
          typeof details.trackTitleEn === "string"
            ? details.trackTitleEn
            : meta?.titleEn || attempt.trackKey || "",
        trackTitleAr:
          typeof details.trackTitleAr === "string"
            ? details.trackTitleAr
            : meta?.titleAr || attempt.trackKey || "",
        overallScore: attempt.overallScore,
        passed:
          typeof details.passed === "boolean"
            ? details.passed
            : attempt.overallScore >= 75,
        sectionScores: {
          context: Number(scores.context ?? 0),
          definition: Number(scores.definition ?? 0),
          listening: Number(scores.listening ?? 0),
          sentences: Number(scores.sentences ?? 0),
        },
        objectiveSummary: {
          contextCorrect: Number(obj.contextCorrect ?? 0),
          contextTotal: Number(obj.contextTotal ?? 5),
          definitionCorrect: Number(obj.definitionCorrect ?? 0),
          definitionTotal: Number(obj.definitionTotal ?? 5),
          listeningCorrect: Number(obj.listeningCorrect ?? 0),
          listeningTotal: Number(obj.listeningTotal ?? 3),
        },
        sentenceEvaluations: Array.isArray(details.sentenceEvaluations)
          ? details.sentenceEvaluations
          : [],
        missedWords,
        examinerReport:
          details.examinerReport && typeof details.examinerReport === "object"
            ? details.examinerReport
            : null,
        xpAwarded: attempt.xpAwarded,
        cooldown,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to load test attempt");
  }
}
