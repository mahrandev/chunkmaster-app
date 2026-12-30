import { takeBudget } from "@/lib/service-budget";
import { rejectUnsafeWrite } from "@/lib/api-write";
import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { generateContentWithFallback } from "@/lib/ai-orchestrator";
import {
  getGeminiModelForTask,
  hasAnyLlmProviderConfigured,
} from "@/lib/ai-models";
import { extractJsonFromText } from "@/lib/extract-json";
import { computeCooldownStatus } from "@/lib/placement-scoring";
import {
  WEEKLY_EXAM_LIMITS,
  buildDeterministicWeeklyExam,
  buildWeeklyExamGroundedScope,
  buildWeeklyExamPrompt,
  stripWeeklyExamAnswers,
  weeklyExamPaperSchema,
  type WeeklyExamPaper,
} from "@/lib/weekly-exam-engine";

export const maxDuration = 60;

// In-memory single-process concurrency mutex preventing duplicate parallel AI calls per user
const inFlightWeeklyGenerations = new Set<string>();

function toInputJson(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function hasValidPaperStructure(paper: WeeklyExamPaper): boolean {
  for (const q of paper.objectiveQuestions) {
    const distinct = new Set(q.options.map((opt) => opt.trim().toLowerCase()));
    if (distinct.size !== 4) return false;
    if (q.type === "listening_tts_mcq" && !(q.audioText ?? "").trim()) {
      return false;
    }
  }
  return true;
}

export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  let activeUserId: string | null = null;

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }


    const userId = session.user.id;
    if (inFlightWeeklyGenerations.has(userId)) {
      return NextResponse.json(
        { error: "GENERATION_IN_PROGRESS" },
        { status: 409 }
      );
    }

    inFlightWeeklyGenerations.add(userId);
    activeUserId = userId;

    const now = new Date();
    const latestSession = await prisma.weeklyExamSession.findFirst({
      where: { userId },
      orderBy: { generatedAt: "desc" },
    });

    if (latestSession) {
      if (
        latestSession.status === "IN_PROGRESS" &&
        now.getTime() < latestSession.expiresAt.getTime()
      ) {
        const storedPaper =
          latestSession.examPayload as unknown as WeeklyExamPaper;
        return NextResponse.json({
          resumed: true,
          sessionId: latestSession.id,
          cefrLevel: latestSession.cefrLevel,
          groundedScope: latestSession.groundedScope,
          expiresAt: latestSession.expiresAt.toISOString(),
          paper: stripWeeklyExamAnswers(storedPaper),
        });
      }

      if (
        latestSession.status === "IN_PROGRESS" &&
        now.getTime() >= latestSession.expiresAt.getTime()
      ) {
        await prisma.weeklyExamSession.update({
          where: { id: latestSession.id },
          data: { status: "EXPIRED" },
        });
      }

      const cooldown = computeCooldownStatus(
        latestSession.generatedAt,
        WEEKLY_EXAM_LIMITS.cooldownDays,
        now
      );
      if (!cooldown.canTakeTest) {
        const fallbackAttempt = latestSession.attemptId
          ? { id: latestSession.attemptId }
          : await prisma.testAttempt.findFirst({
              where: { userId, testType: "WEEKLY_AI_PROGRESS" },
              orderBy: { createdAt: "desc" },
              select: { id: true },
            });

        return NextResponse.json(
          {
            error: "COOLDOWN_ACTIVE",
            cooldown,
            lastAttemptId: fallbackAttempt?.id ?? null,
          },
          { status: 429 }
        );
      }
    }

    const lastSubmittedSession =
      latestSession?.status === "SUBMITTED"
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

    if (scope.totalCompletedItems < WEEKLY_EXAM_LIMITS.minCompletedItems) {
      return NextResponse.json(
        { error: "NO_COMPLETED_ITEMS" },
        { status: 400 }
      );
    }

    const sessionSeed = `${userId}:${now.toISOString()}`;
    let examPayload: WeeklyExamPaper = buildDeterministicWeeklyExam(
      scope,
      sessionSeed
    );

    if (hasAnyLlmProviderConfigured() && await takeBudget("exam", userId) === "allowed") {
      const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
      try {
        const prompt = buildWeeklyExamPrompt(scope);
        const model = getGeminiModelForTask("smart");
        const aiRes = await generateContentWithFallback(
          apiKey,
          model,
          prompt,
          {
            responseMimeType: "application/json",
            tier: "smart",
            abortSignal: AbortSignal.timeout(WEEKLY_EXAM_LIMITS.aiTimeoutMs),
          }
        );

        const extracted = extractJsonFromText(aiRes.text ?? "");
        const parsed = weeklyExamPaperSchema.safeParse(extracted);
        if (parsed.success && hasValidPaperStructure(parsed.data)) {
          const questions = parsed.data.objectiveQuestions;
          const slot = questions.findIndex(q => q.type === "listening_tts_mcq");
          const listening = examPayload.objectiveQuestions.find(q => q.type === "listening_tts_mcq");
          if (listening && (listening.recordingTrackId || slot < 0)) {
            const index = slot < 0 ? questions.length - 1 : slot;
            questions[index] = { ...listening, id: questions[index].id };
          }
          examPayload = parsed.data;
        }
      } catch {
        console.warn("[Weekly AI Exam] Using deterministic builder.");
      }
    }

    const expiresAt = new Date(
      now.getTime() + WEEKLY_EXAM_LIMITS.sessionExpiryHours * 60 * 60 * 1000
    );

    const compactScopeSummary = {
      cefrLevel: scope.cefrLevel,
      totalCompletedItems: scope.totalCompletedItems,
      newCompletedCount: scope.newCompletedCount,
      items: scope.items.slice(0, 12).map((item) => ({
        contentType: item.contentType,
        contentId: item.contentId,
        level: item.level,
        titleEn: item.titleEn,
        titleAr: item.titleAr,
        isNewSinceLastExam: item.isNewSinceLastExam,
      })),
    };

    try {
      const txResult = await prisma.$transaction(async (tx) => {
        if ("$executeRaw" in tx && typeof tx.$executeRaw === "function") {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`weekly_exam_gen:${userId}`}))`;
        }

        const concurrentLatest = await tx.weeklyExamSession.findFirst({
          where: { userId },
          orderBy: { generatedAt: "desc" },
        });

        if (concurrentLatest) {
          if (
            concurrentLatest.status === "IN_PROGRESS" &&
            now.getTime() < concurrentLatest.expiresAt.getTime()
          ) {
            return { kind: "resumed" as const, session: concurrentLatest };
          }

          if (
            concurrentLatest.status === "IN_PROGRESS" &&
            now.getTime() >= concurrentLatest.expiresAt.getTime()
          ) {
            await tx.weeklyExamSession.update({
              where: { id: concurrentLatest.id },
              data: { status: "EXPIRED" },
            });
          }

          const concurrentCooldown = computeCooldownStatus(
            concurrentLatest.generatedAt,
            WEEKLY_EXAM_LIMITS.cooldownDays,
            now
          );
          if (!concurrentCooldown.canTakeTest) {
            return {
              kind: "cooldown" as const,
              cooldown: concurrentCooldown,
              attemptId: concurrentLatest.attemptId ?? null,
            };
          }
        }

        const created = await tx.weeklyExamSession.create({
          data: {
            userId,
            cefrLevel: scope.cefrLevel,
            status: "IN_PROGRESS",
            groundedScope: toInputJson(compactScopeSummary),
            examPayload: toInputJson(examPayload),
            generatedAt: now,
            expiresAt,
          },
        });
        return { kind: "created" as const, session: created };
      });

      if (txResult.kind === "resumed") {
        const storedPaper =
          txResult.session.examPayload as unknown as WeeklyExamPaper;
        return NextResponse.json({
          resumed: true,
          sessionId: txResult.session.id,
          cefrLevel: txResult.session.cefrLevel,
          groundedScope: txResult.session.groundedScope,
          expiresAt: txResult.session.expiresAt.toISOString(),
          paper: stripWeeklyExamAnswers(storedPaper),
        });
      }

      if (txResult.kind === "cooldown") {
        const fallbackAttempt = txResult.attemptId
          ? { id: txResult.attemptId }
          : await prisma.testAttempt.findFirst({
              where: { userId, testType: "WEEKLY_AI_PROGRESS" },
              orderBy: { createdAt: "desc" },
              select: { id: true },
            });
        return NextResponse.json(
          {
            error: "COOLDOWN_ACTIVE",
            cooldown: txResult.cooldown,
            lastAttemptId: fallbackAttempt?.id ?? null,
          },
          { status: 429 }
        );
      }

      const createdSession = txResult.session;
      return NextResponse.json({
        resumed: false,
        sessionId: createdSession.id,
        cefrLevel: createdSession.cefrLevel,
        groundedScope: createdSession.groundedScope,
        expiresAt: createdSession.expiresAt.toISOString(),
        paper: stripWeeklyExamAnswers(examPayload),
      });
    } catch (persistErr) {
      if ((persistErr as { code?: string })?.code === "P2002") {
        const existingActive = await prisma.weeklyExamSession.findFirst({
          where: { userId, status: "IN_PROGRESS" },
          orderBy: { generatedAt: "desc" },
        });
        if (existingActive) {
          const storedPaper =
            existingActive.examPayload as unknown as WeeklyExamPaper;
          return NextResponse.json({
            resumed: true,
            sessionId: existingActive.id,
            cefrLevel: existingActive.cefrLevel,
            groundedScope: existingActive.groundedScope,
            expiresAt: existingActive.expiresAt.toISOString(),
            paper: stripWeeklyExamAnswers(storedPaper),
          });
        }
        return NextResponse.json(
          { error: "GENERATION_IN_PROGRESS" },
          { status: 409 }
        );
      }
      throw persistErr;
    }
  } catch (error) {
    return handleApiError(error, "Failed to generate Weekly AI Exam");
  } finally {
    if (activeUserId) {
      inFlightWeeklyGenerations.delete(activeUserId);
    }
  }
}
