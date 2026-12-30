import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { createHash } from "node:crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { syncAfterPlacement } from "@/lib/discord/sync";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { awardXP } from "@/lib/xp";
import { getPlacementFormById, placementFormIds } from "@/data/placement-test";
import {
  buildPlacementFallbackReport,
  buildPlacementQuestionReviews,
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
import { signGuestPlacementToken } from "@/lib/guest-placement-token";
import { createSlidingWindowRateLimiter, getClientIp } from "@/lib/rate-limit";

export const maxDuration = 60;

const guestSubmissionLimiter = createSlidingWindowRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 3,
  maxEntries: 2000,
});

// Lightweight 60-second in-memory guest submit deduplication cache (prevents double-click churn).
const GUEST_DEDUPE_TTL_MS = 60_000;
const GUEST_DEDUPE_MAX_ENTRIES = 500;
const guestSubmitDedupe = new Map<
  string,
  { expiresAt: number; payload: Record<string, unknown> }
>();

function sanitizeWritingResponses(
  raw: Record<string, string>,
  form: NonNullable<ReturnType<typeof getPlacementFormById>>
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const task of form.writing) {
    const val = raw[task.id];
    out[task.id] = typeof val === "string" ? val.trim().slice(0, 4000) : "";
  }
  return out;
}

function getGuestDedupePayload(key: string): Record<string, unknown> | null {
  const entry = guestSubmitDedupe.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    guestSubmitDedupe.delete(key);
    return null;
  }
  return entry.payload;
}

function setGuestDedupePayload(key: string, payload: Record<string, unknown>): void {
  if (guestSubmitDedupe.size >= GUEST_DEDUPE_MAX_ENTRIES) {
    const now = Date.now();
    for (const [k, v] of guestSubmitDedupe) {
      if (now >= v.expiresAt) guestSubmitDedupe.delete(k);
    }
    if (guestSubmitDedupe.size >= GUEST_DEDUPE_MAX_ENTRIES) {
      const oldestKey = guestSubmitDedupe.keys().next().value;
      if (oldestKey) guestSubmitDedupe.delete(oldestKey);
    }
  }
  guestSubmitDedupe.set(key, {
    expiresAt: Date.now() + GUEST_DEDUPE_TTL_MS,
    payload,
  });
}

const submitPlacementSchema = z.object({
  formId: z.enum(placementFormIds),
  grammarAnswers: z.record(z.string(), z.number().int().min(-1).max(3)).default({}),
  readingAnswers: z.record(z.string(), z.number().int().min(-1).max(3)).default({}),
  listeningAnswers: z.record(z.string(), z.number().int().min(-1).max(3)).default({}),
  writingResponses: z.record(z.string(), z.string().max(4000)).default({}),
});

export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();

    const rawBody = await readApiJson(req).catch(() => null);
    const parsed = submitPlacementSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid placement submission" },
        { status: 400 }
      );
    }

    const form = getPlacementFormById(parsed.data.formId);
    if (!form) {
      return NextResponse.json({ error: "Invalid placement form" }, { status: 400 });
    }

    const submittedAnswers = sanitizeSubmittedAnswers(
      {
        grammar: parsed.data.grammarAnswers,
        reading: parsed.data.readingAnswers,
        listening: parsed.data.listeningAnswers,
      },
      form
    );

    const sanitizedWriting = sanitizeWritingResponses(parsed.data.writingResponses, form);

    // Guest Placement Flow (Option B):
    // Grade the 33 objective items immediately with 0 AI calls & 0 DB writes.
    // Real AI writing evaluation, examiner report, certificate, and +50 XP unlock right after Google sign-in via /claim.
    if (!session?.user?.id) {
      const clientIp = getClientIp(req);
      if (guestSubmissionLimiter.isRateLimited(clientIp)) {
        return NextResponse.json(
          {
            error: "GUEST_RATE_LIMIT",
            message:
              "Guest submission limit reached. Try again later or sign in to check your next available attempt.",
          },
          { status: 429 }
        );
      }

      const dedupeKey = createHash("sha256")
        .update(
          JSON.stringify({
            ip: clientIp,
            formId: form.id,
            submittedAnswers,
            writing: sanitizedWriting,
          })
        )
        .digest("hex");

      const cachedGuestPayload = getGuestDedupePayload(dedupeKey);
      if (cachedGuestPayload) {
        return NextResponse.json(cachedGuestPayload);
      }

      const objective = gradeObjectiveSections(form, {
        grammarAnswers: submittedAnswers.grammar,
        readingAnswers: submittedAnswers.reading,
        listeningAnswers: submittedAnswers.listening,
      });

      const objectiveAverage = Math.round(
        (objective.grammarVocabScore + objective.readingScore + objective.listeningScore) / 3
      );

      const finalScores = {
        grammarVocab: objective.grammarVocabScore,
        reading: objective.readingScore,
        listening: objective.listeningScore,
        writing: 0,
      };

      // Provisional level from objective sections only (recomputed cleanly with real AI writing score after claim)
      const decision = computePlacementCefrLevel({
        grammarVocab: objective.grammarVocabScore,
        reading: objective.readingScore,
        listening: objective.listeningScore,
        writing: objectiveAverage,
      });

      const placeholderReport = buildPlacementFallbackReport(
        finalScores,
        decision.cefrLevel
      );

      const writingFeedback = {
        task1Score: 0,
        task2Score: 0,
        overallWritingScore: 0,
        strengthEn:
          "Sign in free with Google to run our full AI examiner grading on both writing responses.",
        strengthAr:
          "سجّل الدخول مجاناً بحساب Google لتصحيح إجابتَي الكتابة بالذكاء الاصطناعي وتحديد مستواك النهائي بدقة.",
        improveEn:
          "Your detailed bilingual corrections, action plan, and official certificate unlock immediately after sign-in.",
        improveAr:
          "تصحيحاتك المفصلة وخطة التحسين والشهادة الرسمية و+50 XP ستفتح فور تسجيل الدخول.",
        usedFallback: false,
      };

      const recommendedTrack = {
        code: decision.recommendedTrack.code,
        labelEn: decision.recommendedTrack.labelEn,
        labelAr: decision.recommendedTrack.labelAr,
      };

      const completedAt = new Date().toISOString();
      const questionReviews = buildPlacementQuestionReviews(form, submittedAnswers);
      const guestClaimToken = signGuestPlacementToken({
        formId: form.id,
        version: form.version,
        cefrLevel: decision.cefrLevel,
        overallScore: objectiveAverage,
        sectionScores: finalScores,
        objective: {
          grammarCorrect: objective.grammarCorrect,
          grammarTotal: objective.grammarTotal,
          readingCorrect: objective.readingCorrect,
          readingTotal: objective.readingTotal,
          listeningCorrect: objective.listeningCorrect,
          listeningTotal: objective.listeningTotal,
        },
        writingFeedback,
        examinerReport: placeholderReport,
        cappedReason: null,
        recommendedTrack,
        submittedAnswers,
        writingPendingAi: true,
        writingResponses: sanitizedWriting,
        completedAt,
      });

      const responsePayload = {
        isGuest: true,
        status: "COMPLETED",
        writingPendingAi: true,
        guestClaimToken,
        placementResult: {
          cefrLevel: decision.cefrLevel,
          overallScore: objectiveAverage,
          sectionScores: finalScores,
          cappedReason: null,
          recommendedTrack,
          writingPendingAi: true,
          writingFeedback,
          examinerReport: null,
          questionReviews,
          xpAwarded: 0,
          createdAt: completedAt,
        },
      };

      setGuestDedupePayload(dedupeKey, responsePayload);
      return NextResponse.json(responsePayload);
    }

    const userId = session.user.id;
    const now = new Date();

    const objective = gradeObjectiveSections(form, {
      grammarAnswers: submittedAnswers.grammar,
      readingAnswers: submittedAnswers.reading,
      listeningAnswers: submittedAnswers.listening,
    });

    const initialSectionScores: Prisma.InputJsonObject = {
      grammarVocab: objective.grammarVocabScore,
      reading: objective.readingScore,
      listening: objective.listeningScore,
      writing: 0,
    };

    const submittedAnswersJson: Prisma.InputJsonObject = {
      grammar: submittedAnswers.grammar,
      reading: submittedAnswers.reading,
      listening: submittedAnswers.listening,
    };

    const initialDetails: Prisma.InputJsonObject = {
      gradingStatus: "GRADING",
      formId: form.id,
      version: form.version,
      speakingExcluded: true,
      submittedAnswers: submittedAnswersJson,
      objective: {
        grammarCorrect: objective.grammarCorrect,
        grammarTotal: objective.grammarTotal,
        readingCorrect: objective.readingCorrect,
        readingTotal: objective.readingTotal,
        listeningCorrect: objective.listeningCorrect,
        listeningTotal: objective.listeningTotal,
      },
    };

    // Serialize per-user placement submission to prevent double-submit races creating duplicate attempts.
    const txResult = await prisma.$transaction(async (tx) => {
      if (typeof tx.$executeRaw === "function") {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`placement_submit:${userId}`}))`;
      }

      const dbUser = await tx.user.findUnique({
        where: { id: userId },
        select: { lastPlacementTestAt: true },
      });
      const cooldownCheck = getPlacementCooldownStatus(
        dbUser?.lastPlacementTestAt ?? null,
        now
      );
      if (!cooldownCheck.canTakeTest) {
        return { kind: "cooldown" as const, cooldown: cooldownCheck };
      }

      const created = await tx.testAttempt.create({
        data: {
          userId,
          testType: "PLACEMENT",
          trackKey: null,
          cefrLevel: null,
          overallScore: 0,
          sectionScores: initialSectionScores,
          details: initialDetails,
          xpAwarded: 0,
        },
        select: { id: true, createdAt: true },
      });

      await tx.user.update({
        where: { id: userId },
        data: { lastPlacementTestAt: now },
      });

      return { kind: "created" as const, attempt: created };
    });

    if (txResult.kind === "cooldown") {
      return NextResponse.json(
        { error: "COOLDOWN_ACTIVE", cooldown: txResult.cooldown },
        { status: 429 }
      );
    }

    const provisionalAttempt = txResult.attempt;

    after(async () => {
      try {
        const { writingEval, rawReportJson } = await evaluatePlacementWithAi(
          form,
          objective,
          sanitizedWriting,
          { userId, totalBudgetMs: 35_000, maxAttempts: 6 }
        );

        const decision = computePlacementCefrLevel({
          grammarVocab: objective.grammarVocabScore,
          reading: objective.readingScore,
          listening: objective.listeningScore,
          writing: writingEval.overallWritingScore,
        });

        const finalScores = {
          grammarVocab: objective.grammarVocabScore,
          reading: objective.readingScore,
          listening: objective.listeningScore,
          writing: writingEval.overallWritingScore,
        };

        const fallbackReport = buildPlacementFallbackReport(finalScores, decision.cefrLevel);
        const examinerReport = normalizeComprehensiveReport(
          rawReportJson,
          fallbackReport,
          true
        );

        const xpAmount = 50;
        const completedDetails: Prisma.InputJsonObject = {
          gradingStatus: "COMPLETED",
          formId: form.id,
          version: form.version,
          speakingExcluded: true,
          submittedAnswers: submittedAnswersJson,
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
            where: { id: provisionalAttempt.id },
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

          await awardXP(userId, xpAmount, "Completed CEFR Placement Test", tx, {
            sourceType: "PLACEMENT_TEST",
            sourceId: provisionalAttempt.id,
            dedupeKey: `placement_${provisionalAttempt.id}`,
          });
        });
        await syncAfterPlacement(userId, decision.cefrLevel);
      } catch {
        console.error("[Placement] Background grading failed.");
        try {
          await prisma.testAttempt.update({
            where: { id: provisionalAttempt.id },
            data: {
              details: {
                ...initialDetails,
                gradingStatus: "FAILED",
              },
            },
          });
        } catch {
          console.error("[Placement] Failed to mark attempt as FAILED.");
        }
      }
    });

    const updatedCooldown = getPlacementCooldownStatus(now, now);

    return NextResponse.json(
      {
        attemptId: provisionalAttempt.id,
        status: "GRADING",
        cooldown: updatedCooldown,
      },
      { status: 202 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to submit placement test");
  }
}
