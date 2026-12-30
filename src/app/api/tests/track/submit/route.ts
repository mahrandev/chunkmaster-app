import { takeBudget } from "@/lib/service-budget";
import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { after, NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { awardXP } from "@/lib/xp";
import { normalizeCategory } from "@/lib/category-normalizer";
import { generateContentWithFallback } from "@/lib/ai-orchestrator";
import {
  getGeminiModelForTask,
  hasAnyLlmProviderConfigured,
} from "@/lib/ai-models";
import { extractJsonFromText } from "@/lib/extract-json";
import {
  normalizeComprehensiveReport,
  type ComprehensiveExaminerReport,
} from "@/lib/placement-scoring";
import {
  getTrackExamMeta,
  loadTrackWordPool,
  type TrackWordEntry,
} from "@/lib/track-exam-loader";
import {
  buildTrackFallbackReport,
  computeTrackExamOutcome,
  evaluateTrackSentencesHeuristicFallback,
  generateTrackExam,
  getTrackCooldownStatus,
  getTrackExamSigningSecret,
  gradeTrackObjectiveSections,
  verifyTrackExamSignature,
  type SentenceEvaluationItem,
  type TrackObjectiveGradingResult,
  type TrackSentenceTask,
  type TrackSentencesEvaluationResult,
} from "@/lib/track-exam-engine";

export const maxDuration = 60;

const submitTrackExamSchema = z.object({
  trackKey: z.string().trim().min(1).max(60),
  seed: z.string().trim().regex(/^[a-f0-9]{16}$/i, "Invalid seed"),
  signature: z.string().trim().min(32).max(128),
  contextAnswers: z.record(z.string(), z.number().int().min(-1).max(3)).default({}),
  definitionAnswers: z.record(z.string(), z.number().int().min(-1).max(3)).default({}),
  listeningAnswers: z.record(z.string(), z.string().max(200)).default({}),
  sentenceResponses: z.record(z.string(), z.string().max(600)).default({}),
});

async function evaluateTrackExamWithAi(
  userId: string,
  trackTitleEn: string,
  objective: TrackObjectiveGradingResult,
  tasks: readonly TrackSentenceTask[],
  responses: Record<string, string>
): Promise<{
  sentenceEval: TrackSentencesEvaluationResult;
  rawReportJson: Record<string, unknown> | null;
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const heuristic = evaluateTrackSentencesHeuristicFallback(tasks, responses);

  if (!hasAnyLlmProviderConfigured() || await takeBudget("exam", userId) !== "allowed") {
    return { sentenceEval: heuristic, rawReportJson: null };
  }

  try {
    const taskLines = tasks
      .map(
        (task, idx) =>
          `${idx + 1}. taskId="${task.id}" | targetWord="${task.word}" (${task.wordType}) | definition="${task.wordEntry.meaning}"
   learnerSentence: """${(responses[task.id] || "").trim() || "(empty)"}"""`
      )
      .join("\n\n");

    const missedObjectiveList = objective.missedWordEntries
      .map((w) => w.word)
      .slice(0, 10)
      .join(", ");

    const prompt = `You are a supportive English vocabulary coach & examiner completing a full end-of-exam review for "${trackTitleEn}".
Objective section scores:
- Context Cloze: ${objective.contextScore}% (${objective.contextCorrect}/${objective.contextTotal})
- Meaning Match: ${objective.definitionScore}% (${objective.definitionCorrect}/${objective.definitionTotal})
- Listening & Spelling: ${objective.listeningScore}% (${objective.listeningCorrect}/${objective.listeningTotal})
- Missed objective words: ${missedObjectiveList || "None"}

CRITICAL STYLE RULES FOR ALL ARABIC (*Ar) FIELDS:
1. Address the user DIRECTLY in warm, clear second-person ("أنت" / "مستواك" / "لديك" / "ركّز على") — NEVER refer to them in the third person ("المتعلم" / "الطالب").
2. Write natural, fluent, everyday Modern Standard Arabic — NEVER robotic literal translations or harsh phrasing like "أداء المتعلم ضعيف باستمرار".
3. Give practical, encouraging advice explaining what they did well and which specific words or skills to review next.

Evaluate all 3 learner sentences below AND synthesize a comprehensive bilingual examiner report (English + Arabic).
Return ONLY valid JSON:
{
  "evaluations": [
    {
      "taskId": "<exact taskId>",
      "score": <integer 0 to 100>,
      "passed": <boolean, true if score >= 60>,
      "feedbackEn": "<1 concise English feedback sentence>",
      "feedbackAr": "<1 concise Arabic note explaining usage or correction>",
      "improvedSentence": "<1 natural model sentence using target word>"
    }
  ],
  "overallSummaryEn": "<2-3 sentence overall evaluation across comprehension, spelling, and active usage>",
  "overallSummaryAr": "<ملخص تقييمي شامل بالعربية من 2-3 جمل>",
  "strengthsEn": ["<strength 1>", "<strength 2>"],
  "strengthsAr": ["<نقطة قوة 1 بالعربية>", "<نقطة قوة 2 بالعربية>"],
  "weaknessesEn": ["<weakness 1>", "<weakness 2>"],
  "weaknessesAr": ["<نقطة ضعف 1 بالعربية>", "<نقطة ضعف 2 بالعربية>"],
  "actionPlanEn": ["<actionable study tip 1>", "<actionable tip 2>"],
  "actionPlanAr": ["<خطوة عملية 1 بالعربية>", "<خطوة عملية 2 بالعربية>"]
}

Sentence Prompts:
${taskLines}`;

    const model = getGeminiModelForTask("smart");
    const aiRes = await generateContentWithFallback(apiKey, model, prompt, {
      responseMimeType: "application/json",
      tier: "smart",
    });

    const parsed = extractJsonFromText(aiRes.text || "");
    const rawArr =
      parsed && Array.isArray(parsed.evaluations) ? parsed.evaluations : null;
    if (!parsed || !rawArr || rawArr.length === 0) {
      return { sentenceEval: heuristic, rawReportJson: null };
    }

    const byId = new Map<string, Record<string, unknown>>();
    for (const row of rawArr) {
      if (row && typeof row === "object" && "taskId" in row) {
        const tid = String((row as Record<string, unknown>).taskId || "");
        if (tid) byId.set(tid, row as Record<string, unknown>);
      }
    }

    const evaluations: SentenceEvaluationItem[] = tasks.map((task, idx) => {
      const fallbackItem = heuristic.evaluations[idx];
      const rawRow = byId.get(task.id);
      if (!rawRow) return fallbackItem;

      const rawScore = Number(rawRow.score);
      const score = Number.isFinite(rawScore)
        ? Math.max(0, Math.min(100, Math.round(rawScore)))
        : fallbackItem.score;

      const pickStr = (val: unknown, fb: string) =>
        typeof val === "string" && val.trim().length > 3 ? val.trim().slice(0, 400) : fb;

      return {
        taskId: task.id,
        word: task.word,
        userSentence: fallbackItem.userSentence,
        score,
        passed: score >= 60,
        feedbackEn: pickStr(rawRow.feedbackEn, fallbackItem.feedbackEn),
        feedbackAr: pickStr(rawRow.feedbackAr, fallbackItem.feedbackAr),
        improvedSentence: pickStr(rawRow.improvedSentence, fallbackItem.improvedSentence),
      };
    });

    const sentenceScore =
      evaluations.length > 0
        ? Math.round(evaluations.reduce((s, item) => s + item.score, 0) / evaluations.length)
        : 0;

    return {
      sentenceEval: {
        sentenceScore,
        evaluations,
        usedFallback: false,
      },
      rawReportJson: parsed,
    };
  } catch {
    console.warn("[Track Exam] AI grading failed, using fallback.");
    return { sentenceEval: heuristic, rawReportJson: null };
  }
}

function toPrismaTrackReportJson(report: ComprehensiveExaminerReport): Prisma.InputJsonObject {
  return {
    overallSummaryEn: report.overallSummaryEn,
    overallSummaryAr: report.overallSummaryAr,
    strengthsEn: report.strengthsEn,
    strengthsAr: report.strengthsAr,
    weaknessesEn: report.weaknessesEn,
    weaknessesAr: report.weaknessesAr,
    actionPlanEn: report.actionPlanEn,
    actionPlanAr: report.actionPlanAr,
  };
}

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
    const parsed = submitTrackExamSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid exam submission" },
        { status: 400 }
      );
    }

    const meta = getTrackExamMeta(parsed.data.trackKey);
    if (!meta) {
      return NextResponse.json({ error: "Invalid trackKey" }, { status: 400 });
    }

    const latestAttempt = await prisma.testAttempt.findFirst({
      where: {
        userId,
        trackKey: meta.trackKey,
        testType: meta.testType,
      },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });

    const now = new Date();
    const preCooldown = getTrackCooldownStatus(latestAttempt?.createdAt ?? null, now);
    if (!preCooldown.canTakeTest) {
      return NextResponse.json(
        { error: "COOLDOWN_ACTIVE", cooldown: preCooldown },
        { status: 429 }
      );
    }

    const secret = getTrackExamSigningSecret();
    const isValidSig = verifyTrackExamSignature(
      userId,
      parsed.data.trackKey,
      parsed.data.seed,
      parsed.data.signature,
      secret
    );
    if (!isValidSig) {
      return NextResponse.json({ error: "Invalid exam signature" }, { status: 400 });
    }

    const pool = await loadTrackWordPool(meta.trackKey);
    if (pool.length < 16) {
      return NextResponse.json(
        { error: "Insufficient vocabulary entries for this track" },
        { status: 500 }
      );
    }

    const exam = generateTrackExam(meta, pool, parsed.data.seed);
    const objective = gradeTrackObjectiveSections(exam, {
      contextAnswers: parsed.data.contextAnswers,
      definitionAnswers: parsed.data.definitionAnswers,
      listeningAnswers: parsed.data.listeningAnswers,
    });

    const initialSectionScores: Prisma.InputJsonObject = {
      context: objective.contextScore,
      definition: objective.definitionScore,
      listening: objective.listeningScore,
      sentences: 0,
    };

    const initialDetails: Prisma.InputJsonObject = {
      gradingStatus: "GRADING",
      seed: parsed.data.seed,
      trackTitleEn: meta.titleEn,
      trackTitleAr: meta.titleAr,
      passed: false,
      objective: {
        contextCorrect: objective.contextCorrect,
        contextTotal: objective.contextTotal,
        definitionCorrect: objective.definitionCorrect,
        definitionTotal: objective.definitionTotal,
        listeningCorrect: objective.listeningCorrect,
        listeningTotal: objective.listeningTotal,
      },
    };

    const provisionalAttempt = await prisma.testAttempt.create({
      data: {
        userId,
        testType: meta.testType,
        trackKey: meta.trackKey,
        overallScore: 0,
        sectionScores: initialSectionScores,
        details: initialDetails,
        xpAwarded: 0,
      },
      select: { id: true, createdAt: true },
    });

    const sentenceResponses = parsed.data.sentenceResponses;

    after(async () => {
      try {
        const { sentenceEval, rawReportJson } = await evaluateTrackExamWithAi(
          userId,
          meta.titleEn,
          objective,
          exam.sentenceTasks,
          sentenceResponses
        );

        const missedEntriesMap = new Map<string, TrackWordEntry>();
        for (const entry of objective.missedWordEntries) {
          missedEntriesMap.set(entry.word.toLowerCase(), entry);
        }
        for (let i = 0; i < exam.sentenceTasks.length; i++) {
          const ev = sentenceEval.evaluations[i];
          if (!ev || !ev.passed) {
            const entry = exam.sentenceTasks[i].wordEntry;
            missedEntriesMap.set(entry.word.toLowerCase(), entry);
          }
        }

        const categoryNormalized =
          normalizeCategory(meta.categoryName) ?? meta.categoryName;
        const missedWords = Array.from(missedEntriesMap.values()).map((entry) => ({
          chunk: entry.word,
          ipa: entry.ipa || null,
          meaning: entry.meaning,
          example: entry.example,
          wordType: entry.wordType || "Vocabulary",
          category: categoryNormalized,
        }));

        const outcome = computeTrackExamOutcome({
          contextScore: objective.contextScore,
          definitionScore: objective.definitionScore,
          listeningScore: objective.listeningScore,
          sentenceScore: sentenceEval.sentenceScore,
        });

        const finalSectionScores = {
          context: objective.contextScore,
          definition: objective.definitionScore,
          listening: objective.listeningScore,
          sentences: sentenceEval.sentenceScore,
        };

        const fallbackReport = buildTrackFallbackReport(
          meta,
          finalSectionScores,
          missedWords.length
        );
        const examinerReport = normalizeComprehensiveReport(
          rawReportJson,
          fallbackReport,
          false
        );

        const completedDetails: Prisma.InputJsonObject = {
          gradingStatus: "COMPLETED",
          seed: parsed.data.seed,
          trackTitleEn: meta.titleEn,
          trackTitleAr: meta.titleAr,
          passed: outcome.passed,
          objective: {
            contextCorrect: objective.contextCorrect,
            contextTotal: objective.contextTotal,
            definitionCorrect: objective.definitionCorrect,
            definitionTotal: objective.definitionTotal,
            listeningCorrect: objective.listeningCorrect,
            listeningTotal: objective.listeningTotal,
          },
          examinerReport: toPrismaTrackReportJson(examinerReport),
          sentenceEvaluations: sentenceEval.evaluations.map((ev) => ({
            taskId: ev.taskId,
            word: ev.word,
            userSentence: ev.userSentence,
            score: ev.score,
            passed: ev.passed,
            feedbackEn: ev.feedbackEn,
            feedbackAr: ev.feedbackAr,
            improvedSentence: ev.improvedSentence,
          })),
          missedWords: missedWords.map((w) => ({
            chunk: w.chunk,
            ipa: w.ipa,
            meaning: w.meaning,
            example: w.example,
            wordType: w.wordType,
            category: w.category,
          })),
          missedCount: missedWords.length,
        };

        await prisma.$transaction(async (tx) => {
          await tx.testAttempt.update({
            where: { id: provisionalAttempt.id },
            data: {
              overallScore: outcome.overallScore,
              sectionScores: finalSectionScores,
              details: completedDetails,
              xpAwarded: outcome.xpAwarded,
            },
          });

          await awardXP(
            userId,
            outcome.xpAwarded,
            `Completed ${meta.titleEn} Exam`,
            tx,
            {
              sourceType: meta.testType,
              sourceId: provisionalAttempt.id,
              dedupeKey: `track_exam_${provisionalAttempt.id}`,
            }
          );
        });
      } catch {
        console.error("[Track Exam] Background grading failed.");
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
          console.error("[Track Exam] Failed to mark attempt FAILED.");
        }
      }
    });

    const updatedCooldown = getTrackCooldownStatus(provisionalAttempt.createdAt, now);

    return NextResponse.json(
      {
        attemptId: provisionalAttempt.id,
        status: "GRADING",
        trackKey: meta.trackKey,
        cooldown: updatedCooldown,
      },
      { status: 202 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to submit track exam");
  }
}
