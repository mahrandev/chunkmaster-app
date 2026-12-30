import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Language } from "@/data/study-plan-survey";

const texts = z.array(z.string().trim().min(1)).catch([]);
const detailsSchema = z.object({
  writingFeedback: z.object({ usedFallback: z.boolean().optional() }).nullish(),
  examinerReport: z
    .object({
      strengthsEn: texts,
      strengthsAr: texts,
      weaknessesEn: texts,
      weaknessesAr: texts,
      actionPlanEn: texts,
      actionPlanAr: texts,
    })
    .nullish(),
});

export async function placementFor(userId: string, id?: string) {
  const row = await prisma.testAttempt.findFirst({
    where: {
      userId,
      id,
      testType: "PLACEMENT",
      details: { path: ["gradingStatus"], equals: "COMPLETED" },
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, cefrLevel: true, createdAt: true, details: true },
  });
  if (!row?.cefrLevel) return null;
  const details = detailsSchema.parse(row.details);
  const report = details.examinerReport;
  const estimated = details.writingFeedback?.usedFallback ?? false;
  return {
    meta: {
      id: row.id,
      level: row.cefrLevel,
      date: row.createdAt.toISOString(),
      estimated,
    },
    tip: { ar: report?.actionPlanAr[0], en: report?.actionPlanEn[0] },
    evidence(language: Language) {
      const suffix = language === "ar" ? "Ar" : "En";
      const excerpt = (lines?: string[]) =>
        lines?.slice(0, 3).map((line) => line.slice(0, 280)) ?? [];
      return {
        level: row.cefrLevel!,
        estimated,
        strengths: excerpt(report?.[`strengths${suffix}`]),
        weaknesses: excerpt(report?.[`weaknesses${suffix}`]),
        steps: excerpt(report?.[`actionPlan${suffix}`]),
      };
    },
  };
}
