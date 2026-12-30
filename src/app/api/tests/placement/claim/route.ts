import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { after, NextRequest, NextResponse } from "next/server";
import { discordConfig } from "@/lib/discord/config";
import { syncAfterPlacement } from "@/lib/discord/sync";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { awardXP } from "@/lib/xp";
import { getPlacementFormById } from "@/data/placement-test";
import {
  buildPlacementFallbackReport,
  computePlacementCefrLevel,
  getPlacementCooldownStatus,
  gradeObjectiveSections,
  normalizeComprehensiveReport,
  sanitizeSubmittedAnswers,
} from "@/lib/placement-scoring";
import {
  evaluatePlacementWithAi,
  toPrismaReportJson,
} from "@/lib/placement-ai-grading";
import {
  hashGuestClaimToken,
  verifyGuestPlacementToken,
} from "@/lib/guest-placement-token";
import {
  buildActiveLevelCookieHeader,
  buildUnlockedLevelCookieHeader,
  resolveActiveCurriculumLevel,
} from "@/lib/active-level";
import { normalizeLegacyLevel } from "@/lib/legacy-level";

const claimSchema = z.object({
  guestClaimToken: z.string().min(20).max(25000),
});

export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const rawBody = await readApiJson(req).catch(() => null);
    const parsed = claimSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid claim payload" },
        { status: 400 }
      );
    }

    const payload = verifyGuestPlacementToken(parsed.data.guestClaimToken);
    if (!payload) {
      return NextResponse.json(
        { error: "INVALID_OR_EXPIRED_TOKEN" },
        { status: 400 }
      );
    }

    const normalizedCefrLevel =
      resolveActiveCurriculumLevel(payload.cefrLevel) ?? "B2";
    const normalizedTrackCode =
      normalizeLegacyLevel(payload.recommendedTrack.code) || normalizedCefrLevel;

    const claimHash = hashGuestClaimToken(parsed.data.guestClaimToken);
    const dedupeKey = `guest_placement_${claimHash}`;

    const now = new Date();
    const xpAmount = 50;
    const report = payload.examinerReport;
    const form = getPlacementFormById(payload.formId);
    const sanitizedSubmittedAnswers =
      form &&
      payload.submittedAnswers &&
      typeof payload.submittedAnswers === "object" &&
      !Array.isArray(payload.submittedAnswers)
        ? sanitizeSubmittedAnswers(payload.submittedAnswers, form)
        : null;

    const needsAiGrading = Boolean(payload.writingPendingAi && form && sanitizedSubmittedAnswers);

    const submittedAnswersJson: Prisma.InputJsonObject | null = sanitizedSubmittedAnswers
      ? {
          grammar: sanitizedSubmittedAnswers.grammar,
          reading: sanitizedSubmittedAnswers.reading,
          listening: sanitizedSubmittedAnswers.listening,
        }
      : null;

    const provisionalDetailsJson: Prisma.InputJsonObject = {
      gradingStatus: "GRADING",
      formId: payload.formId,
      version: payload.version,
      speakingExcluded: true,
      claimedFromGuest: true,
      ...(submittedAnswersJson ? { submittedAnswers: submittedAnswersJson } : {}),
      objective: { ...payload.objective },
    };

    const detailsJson: Prisma.InputJsonObject = {
      gradingStatus: "COMPLETED",
      formId: payload.formId,
      version: payload.version,
      speakingExcluded: true,
      claimedFromGuest: true,
      ...(submittedAnswersJson ? { submittedAnswers: submittedAnswersJson } : {}),
      objective: { ...payload.objective },
      writingFeedback: { ...payload.writingFeedback },
      examinerReport: {
        overallSummaryEn: report.overallSummaryEn,
        overallSummaryAr: report.overallSummaryAr,
        strengthsEn: report.strengthsEn,
        strengthsAr: report.strengthsAr,
        weaknessesEn: report.weaknessesEn,
        weaknessesAr: report.weaknessesAr,
        actionPlanEn: report.actionPlanEn,
        actionPlanAr: report.actionPlanAr,
        ...(report.writingCorrections
          ? {
              writingCorrections: report.writingCorrections.map((c) => ({
                original: c.original,
                corrected: c.corrected,
                reasonEn: c.reasonEn,
                reasonAr: c.reasonAr,
              })),
            }
          : {}),
      },
      cappedReason: payload.cappedReason,
      recommendedTrack: {
        ...payload.recommendedTrack,
        code: normalizedTrackCode,
      },
    };

    // Serialize per-user claim checks atomically so concurrent identical claims
    // can never create duplicate TestAttempt rows or double-award XP.
    const claimResult = await prisma.$transaction(async (tx) => {
      if (typeof tx.$executeRaw === "function") {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`placement_claim:${userId}`}))`;
      }

      const existingClaim = await tx.xpEvent.findUnique({
        where: {
          userId_dedupeKey: {
            userId,
            dedupeKey,
          },
        },
        select: { sourceId: true },
      });

      if (existingClaim?.sourceId) {
        return { kind: "already" as const, attemptId: existingClaim.sourceId };
      }

      const dbUser = await tx.user.findUnique({
        where: { id: userId },
        select: { lastPlacementTestAt: true },
      });

      const cooldown = getPlacementCooldownStatus(
        dbUser?.lastPlacementTestAt ?? null,
        now
      );

      if (!cooldown.canTakeTest) {
        return { kind: "cooldown" as const, cooldown };
      }

      if (needsAiGrading) {
        const created = await tx.testAttempt.create({
          data: {
            userId,
            testType: "PLACEMENT",
            trackKey: null,
            cefrLevel: null,
            overallScore: 0,
            sectionScores: { ...payload.sectionScores, writing: 0 },
            details: provisionalDetailsJson,
            xpAwarded: 0,
          },
          select: { id: true },
        });

        await tx.user.update({
          where: { id: userId },
          data: { lastPlacementTestAt: now },
        });

        // Reserve dedupeKey inside the claim transaction so concurrent retries cannot re-create.
        await awardXP(userId, xpAmount, "Completed CEFR Placement Test", tx, {
          sourceType: "PLACEMENT_TEST",
          sourceId: created.id,
          dedupeKey,
        });

        return { kind: "grading" as const, attemptId: created.id };
      }

      const created = await tx.testAttempt.create({
        data: {
          userId,
          testType: "PLACEMENT",
          trackKey: normalizedTrackCode,
          cefrLevel: normalizedCefrLevel,
          overallScore: payload.overallScore,
          sectionScores: { ...payload.sectionScores },
          details: detailsJson,
          xpAwarded: xpAmount,
        },
        select: { id: true },
      });

      await tx.user.update({
        where: { id: userId },
        data: {
          cefrLevel: normalizedCefrLevel,
          cefrUpdatedAt: now,
          lastPlacementTestAt: now,
        },
      });

      await awardXP(userId, xpAmount, "Completed CEFR Placement Test", tx, {
        sourceType: "PLACEMENT_TEST",
        sourceId: created.id,
        dedupeKey,
      });

      return { kind: "created" as const, attemptId: created.id };
    });

    if (claimResult.kind === "grading" && form && sanitizedSubmittedAnswers) {
      const attemptId = claimResult.attemptId;
      const writingResponses = payload.writingResponses ?? {};
      const objective = gradeObjectiveSections(form, {
        grammarAnswers: sanitizedSubmittedAnswers.grammar,
        readingAnswers: sanitizedSubmittedAnswers.reading,
        listeningAnswers: sanitizedSubmittedAnswers.listening,
      });

      after(async () => {
        try {
          const { writingEval, rawReportJson } = await evaluatePlacementWithAi(
            form,
            objective,
            writingResponses,
            { userId, totalBudgetMs: 35_000, maxAttempts: 6 }
          );

          const finalScores = {
            grammarVocab: objective.grammarVocabScore,
            reading: objective.readingScore,
            listening: objective.listeningScore,
            writing: writingEval.overallWritingScore,
          };

          const decision = computePlacementCefrLevel(finalScores);
          const fallbackReport = buildPlacementFallbackReport(finalScores, decision.cefrLevel);
          const examinerReport = normalizeComprehensiveReport(
            rawReportJson,
            fallbackReport,
            true
          );

          const completedDetails: Prisma.InputJsonObject = {
            gradingStatus: "COMPLETED",
            formId: form.id,
            version: form.version,
            speakingExcluded: true,
            claimedFromGuest: true,
            ...(submittedAnswersJson ? { submittedAnswers: submittedAnswersJson } : {}),
            objective: {
              grammarCorrect: objective.grammarCorrect,
              grammarTotal: objective.grammarTotal,
              readingCorrect: objective.readingCorrect,
              readingTotal: objective.readingTotal,
              listeningCorrect: objective.listeningCorrect,
              listeningTotal: objective.listeningTotal,
            },
            writingFeedback: {
              task1Score: writingEval.task1Score,
              task2Score: writingEval.task2Score,
              overallWritingScore: writingEval.overallWritingScore,
              strengthEn: writingEval.strengthEn,
              strengthAr: writingEval.strengthAr,
              improveEn: writingEval.improveEn,
              improveAr: writingEval.improveAr,
              usedFallback: Boolean(writingEval.usedFallback),
            },
            examinerReport: toPrismaReportJson(examinerReport),
            cappedReason: decision.cappedReason,
            recommendedTrack: {
              code: decision.recommendedTrack.code,
              labelEn: decision.recommendedTrack.labelEn,
              labelAr: decision.recommendedTrack.labelAr,
            },
          };

          await prisma.$transaction(async (tx) => {
            await tx.testAttempt.update({
              where: { id: attemptId },
              data: {
                trackKey: decision.recommendedTrack.code,
                cefrLevel: decision.cefrLevel,
                overallScore: decision.overallScore,
                sectionScores: finalScores,
                details: completedDetails,
                xpAwarded: xpAmount,
              },
            });

            await tx.user.update({
              where: { id: userId },
              data: {
                cefrLevel: decision.cefrLevel,
                cefrUpdatedAt: new Date(),
              },
            });
          });

          if (discordConfig()) await syncAfterPlacement(userId, decision.cefrLevel);
        } catch {
          console.error("[Placement Claim] Background AI grading failed.");
          try {
            await prisma.testAttempt.update({
              where: { id: attemptId },
              data: {
                details: {
                  ...provisionalDetailsJson,
                  gradingStatus: "FAILED",
                },
              },
            });
          } catch {
            console.error("[Placement Claim] Failed to mark attempt FAILED.");
          }
        }
      });

      return NextResponse.json(
        {
          saved: true,
          status: "GRADING",
          attemptId,
          cefrLevel: normalizedCefrLevel,
        },
        { status: 202 }
      );
    }

    if (claimResult.kind === "already") {
      const alreadyClaimedResponse = NextResponse.json({
        saved: true,
        alreadyClaimed: true,
        attemptId: claimResult.attemptId,
        cefrLevel: normalizedCefrLevel,
      });
      alreadyClaimedResponse.headers.append(
        "Set-Cookie",
        buildActiveLevelCookieHeader(normalizedCefrLevel)
      );
      alreadyClaimedResponse.headers.append(
        "Set-Cookie",
        buildUnlockedLevelCookieHeader(normalizedCefrLevel)
      );
      return alreadyClaimedResponse;
    }

    if (claimResult.kind === "cooldown") {
      return NextResponse.json({
        saved: false,
        reason: "COOLDOWN_ACTIVE",
        cooldown: claimResult.cooldown,
      });
    }

    const response = NextResponse.json({
      saved: true,
      attemptId: claimResult.attemptId,
      cefrLevel: normalizedCefrLevel,
    });
    response.headers.append("Set-Cookie", buildActiveLevelCookieHeader(normalizedCefrLevel));
    response.headers.append(
      "Set-Cookie",
      buildUnlockedLevelCookieHeader(normalizedCefrLevel)
    );
    if (discordConfig()) after(() => syncAfterPlacement(userId, normalizedCefrLevel));
    return response;
  } catch (error) {
    return handleApiError(error, "Failed to claim guest placement test result");
  }
}
