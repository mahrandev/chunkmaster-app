import { takeBudget } from "@/lib/service-budget";
import type { Prisma } from "@prisma/client";
import type { getPlacementFormById } from "@/data/placement-test";
import {
  evaluateWritingHeuristicFallback,
  type ComprehensiveExaminerReport,
  type ObjectiveGradingResult,
  type WritingEvaluationResult,
} from "@/lib/placement-scoring";
import { generateContentWithFallback } from "@/lib/ai-orchestrator";
import {
  getGeminiModelForTask,
  hasAnyLlmProviderConfigured,
} from "@/lib/ai-models";
import { extractJsonFromText } from "@/lib/extract-json";

// Per-instance cap, independent of the per-IP submission limit.
const MAX_ACTIVE_GRADINGS = 4;
let activeGradings = 0;

export function isHeuristicPressureMode(): boolean {
  const raw = process.env.PLACEMENT_AI_PRESSURE_MODE?.trim().toLowerCase();
  return raw === "heuristic" || raw === "emergency_heuristic";
}

export async function evaluatePlacementWithAi(
  form: NonNullable<ReturnType<typeof getPlacementFormById>>,
  objective: ObjectiveGradingResult,
  responses: Record<string, string>,
  budgetOptions: { userId: string; totalBudgetMs: number; maxAttempts: number }
): Promise<{
  writingEval: WritingEvaluationResult;
  rawReportJson: Record<string, unknown> | null;
}> {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const task1 = form.writing[0];
  const task2 = form.writing[1];
  const taskIds: [string, string] = [task1.id, task2.id];

  const text1 = (responses[task1.id] ?? "").trim();
  const text2 = (responses[task2.id] ?? "").trim();

  const heuristic = evaluateWritingHeuristicFallback(responses, taskIds);

  if (
    activeGradings >= MAX_ACTIVE_GRADINGS ||
    isHeuristicPressureMode() ||
    !hasAnyLlmProviderConfigured()
  ) {
    return { writingEval: heuristic, rawReportJson: null };
  }

  activeGradings++;
  try {
    if (await takeBudget("exam", budgetOptions.userId) !== "allowed") {
      return { writingEval: heuristic, rawReportJson: null };
    }
    const prompt = `You are a supportive, certified English Coach & Examiner completing a comprehensive post-exam assessment.
Objective section performance (already graded):
- Grammar & Vocabulary: ${objective.grammarVocabScore}% (${objective.grammarCorrect}/${objective.grammarTotal})
- Reading Comprehension: ${objective.readingScore}% (${objective.readingCorrect}/${objective.readingTotal})
- Listening: ${objective.listeningScore}% (${objective.listeningCorrect}/${objective.listeningTotal})

CRITICAL STYLE RULES FOR ALL ARABIC (*Ar) FIELDS:
1. Address the user DIRECTLY in warm, clear second-person ("أنت" / "مستواك" / "لديك" / "ننصحك بـ") — NEVER refer to them in the third person ("المتعلم" / "الطالب" / "الشخص").
2. Write natural, fluent, everyday Modern Standard Arabic that reads like an encouraging human coach speaking directly to the user — NEVER stiff literal translations from English.
3. Be honest and constructive without harsh or discouraging wording (never write "أداء المتعلم ضعيف باستمرار"; instead explain calmly e.g. "أنت حالياً في مرحلة بناء الأساسيات، ومع التمرين اليومي القصير ستلاحظ تطوراً سريعاً في...").
4. Do not use English acronyms like "CEFR" inside Arabic sentences (say "المستوى A2" or "المستوى B1").

Evaluate the two Writing responses below AND produce a complete bilingual (English + Arabic) examiner feedback report synthesizing ALL 4 skills (Speaking excluded).
Return ONLY valid JSON matching this schema:
{
  "task1Score": <integer 0 to 100>,
  "task2Score": <integer 0 to 100>,
  "overallWritingScore": <integer 0 to 100>,
  "strengthEn": "<1 concise sentence about writing strength>",
  "strengthAr": "<1 concise Arabic sentence about writing strength>",
  "improveEn": "<1-2 concise tips in English for writing improvement>",
  "improveAr": "<1-2 concise Arabic tips for writing improvement>",
  "overallSummaryEn": "<2-3 sentence holistic assessment across Grammar, Reading, Listening, Writing>",
  "overallSummaryAr": "<ملخص تقييمي شامل من 2-3 جمل بالعربية>",
  "strengthsEn": ["<strength 1 in English>", "<strength 2 in English>"],
  "strengthsAr": ["<نقطة قوة 1 بالعربية>", "<نقطة قوة 2 بالعربية>"],
  "weaknessesEn": ["<weakness 1 in English>", "<weakness 2 in English>"],
  "weaknessesAr": ["<نقطة ضعف 1 بالعربية>", "<نقطة ضعف 2 بالعربية>"],
  "actionPlanEn": ["<actionable step 1 in English>", "<actionable step 2 in English>", "<step 3>"],
  "actionPlanAr": ["<خطوة عملية 1 بالعربية>", "<خطوة عملية 2 بالعربية>", "<خطوة 3>"],
  "writingCorrections": [
    {
      "original": "<exact short phrase or sentence with error from learner text>",
      "corrected": "<natural corrected phrasing>",
      "reasonEn": "<brief grammar/vocabulary explanation in English>",
      "reasonAr": "<شرح مبسط بالعربية للخطأ والتحسين>"
    }
  ]
}

=== TASK 1 (${task1.cefr} — target ${task1.recommendedMaxWords} words max) ===
Prompt: ${task1.promptEn}
Learner Response:
"""
${text1 || "(No response submitted)"}
"""

=== TASK 2 (${task2.cefr} — target ${task2.recommendedMaxWords} words max) ===
Prompt: ${task2.promptEn}
Learner Response:
"""
${text2 || "(No response submitted)"}
"""`;

    const model = getGeminiModelForTask("smart");
    const response = await generateContentWithFallback(apiKey, model, prompt, {
      responseMimeType: "application/json",
      tier: "smart",
      strategy: "private-fast-failover",
      totalBudgetMs: budgetOptions.totalBudgetMs,
      maxAttempts: budgetOptions.maxAttempts,
    });

    const parsed = extractJsonFromText(response.text || "");
    if (!parsed) {
      return { writingEval: heuristic, rawReportJson: null };
    }

    const clampScore = (val: unknown, fallbackVal: number): number => {
      const n = typeof val === "number" ? val : Number(val);
      if (!Number.isFinite(n)) return fallbackVal;
      return Math.max(0, Math.min(100, Math.round(n)));
    };

    const task1Score = clampScore(parsed.task1Score, heuristic.task1Score);
    const task2Score = clampScore(parsed.task2Score, heuristic.task2Score);
    const overallWritingScore = clampScore(
      parsed.overallWritingScore,
      Math.round(task1Score * 0.4 + task2Score * 0.6)
    );

    const pickStr = (val: unknown, fb: string) =>
      typeof val === "string" && val.trim().length > 5
        ? val.trim().slice(0, 600)
        : fb;

    return {
      writingEval: {
        task1Score,
        task2Score,
        overallWritingScore,
        strengthEn: pickStr(parsed.strengthEn, heuristic.strengthEn),
        strengthAr: pickStr(parsed.strengthAr, heuristic.strengthAr),
        improveEn: pickStr(parsed.improveEn, heuristic.improveEn),
        improveAr: pickStr(parsed.improveAr, heuristic.improveAr),
        usedFallback: false,
      },
      rawReportJson: parsed,
    };
  } catch {
    console.warn("[Placement] AI grading failed, using fallback.");
    return { writingEval: heuristic, rawReportJson: null };
  } finally {
    activeGradings--;
  }
}

export function toPrismaReportJson(
  report: ComprehensiveExaminerReport
): Prisma.InputJsonObject {
  return {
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
  };
}
