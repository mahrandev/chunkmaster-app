import { z } from "zod";
import { weekdays, type Language } from "@/data/study-plan-survey";
import { activities, legacyActivities } from "./catalog";

const safeText = (max: number) =>
  z
    .string()
    .trim()
    .min(2)
    .max(max)
    .refine((text) => !/(?:https?:|www\.|<\/?[a-z]|\]\()/i.test(text));

const guidance = safeText(800);
const shortText = safeText(160);
const legacyGuidance = safeText(600);

const v1TaskSchema = z.strictObject({
  activity: z.enum(legacyActivities),
  instruction: legacyGuidance,
});

const v2TaskSchema = z.strictObject({
  activity: z.enum(activities),
  instruction: guidance,
});

export const immersionTipSchema = z.strictObject({
  title: shortText,
  action: guidance,
  example: shortText,
});

const coachingDaySchema = z.strictObject({
  title: shortText,
  tasks: z.array(v2TaskSchema).min(1).max(3),
});

const coachingMonthSchema = z.strictObject({
  title: shortText,
  goal: guidance,
  progress: guidance,
  days: z.array(coachingDaySchema).min(3).max(7),
});

export const coachingSchema = z
  .strictObject({
    summary: guidance,
    barrierAdvice: guidance,
    immersionTips: z.array(immersionTipSchema).length(3),
    months: z.array(coachingMonthSchema).length(3),
  })
  .refine((plan) => new Set(plan.months.map((month) => month.goal)).size === 3);
export type Coaching = z.infer<typeof coachingSchema>;

const v1DaySchema = z.object({
  day: z.enum(weekdays),
  tasks: z
    .array(v1TaskSchema.extend({ minutes: z.number().int().positive() }))
    .min(1)
    .max(3),
});

export const contentV1Schema = z.object({
  version: z.literal(1),
  language: z.enum(["ar", "en"]),
  level: z.enum(["A1", "A2", "B1", "B2"]),
  partner: z.boolean(),
  summary: legacyGuidance,
  tip: legacyGuidance,
  months: z
    .array(
      z.object({
        goal: legacyGuidance,
        progress: legacyGuidance,
        outside: legacyGuidance,
        days: z.array(v1DaySchema).min(1).max(7),
      }),
    )
    .length(3),
});
export type PlanContentV1 = z.infer<typeof contentV1Schema>;

const v2DaySchema = z.object({
  dayNumber: z.number().int().min(1).max(7),
  title: shortText,
  tasks: z
    .array(v2TaskSchema.extend({ minutes: z.number().int().positive() }))
    .min(1)
    .max(3),
});

export const contentV2Schema = z.object({
  version: z.literal(2),
  language: z.enum(["ar", "en"]),
  level: z.enum(["A1", "A2", "B1", "B2"]),
  levelSource: z.enum(["placement", "self", "unsure"]),
  needsPlacementCheck: z.boolean(),
  partner: z.boolean(),
  daysPerWeek: z.number().int().min(3).max(7),
  minutesPerDay: z.number().int().min(15).max(60),
  summary: guidance,
  barrierAdvice: guidance,
  immersionTips: z.array(immersionTipSchema).length(3),
  months: z
    .array(
      z.object({
        title: shortText,
        goal: guidance,
        progress: guidance,
        days: z.array(v2DaySchema).min(3).max(7),
      }),
    )
    .length(3),
});
export type PlanContentV2 = z.infer<typeof contentV2Schema>;

export const contentSchema = z.discriminatedUnion("version", [
  contentV1Schema,
  contentV2Schema,
]);
export type PlanContent = z.infer<typeof contentSchema>;

export type Placement = {
  id: string;
  level: string;
  date: string;
  estimated: boolean;
};
export type PlanState = {
  status: "new" | "generating" | "active" | "renewable";
  enabled: boolean;
  discord: boolean;
  plan: PlanContent | null;
  renewAt: string | null;
  placement: Placement | null;
  tip: Partial<Record<Language, string>> | null;
};
