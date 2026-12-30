import { z } from "zod";
import {
  choicesFor,
  daysPerWeekValues,
  minutesPerDayValues,
  type Question,
} from "@/data/study-plan-survey";

const answersSchema = z.strictObject({
  choices: z.record(z.string().max(24), z.string().max(40)),
  note: z.string().trim().max(300),
});
export type Answers = z.infer<typeof answersSchema>;
export const emptyAnswers: Answers = {
  choices: {},
  note: "",
};

export function surveyPath(
  answers: Answers,
  placementId: string | null,
): Question[] {
  const path: Question[] = [];
  if (!placementId) path.push("level");
  path.push("goal");
  const { goal } = answers.choices;
  if (Object.hasOwn(choicesFor("goal"), goal)) {
    path.push(goal as Question);
  }
  path.push(
    "obstacle",
    "barrier",
    "daysPerWeek",
    "minutesPerDay",
    "speakingMode",
    "note",
  );
  return path;
}

export function answered(key: Question, answers: Answers) {
  if (key === "note") return answers.note.length <= 300;
  return Object.hasOwn(choicesFor(key), answers.choices[key]);
}

export function pruneAnswers(
  answers: Answers,
  placementId: string | null,
): Answers {
  const path = new Set<string>(surveyPath(answers, placementId));
  return {
    ...answers,
    choices: Object.fromEntries(
      Object.entries(answers.choices).filter(([key]) => path.has(key)),
    ),
  };
}

export function getDaysPerWeek(answers: Answers): number {
  const raw = answers.choices.daysPerWeek;
  return daysPerWeekValues.includes(raw as (typeof daysPerWeekValues)[number])
    ? Number(raw)
    : 4;
}

export function getMinutesPerDay(answers: Answers): number {
  const raw = answers.choices.minutesPerDay;
  return minutesPerDayValues.includes(
    raw as (typeof minutesPerDayValues)[number],
  )
    ? Number(raw)
    : 30;
}

function questionsWithOptions(key: Question) {
  return Object.keys(choicesFor(key)).length > 0;
}

export const planRequestSchema = z
  .strictObject({
    version: z.literal(2),
    language: z.enum(["en", "ar"]),
    requestId: z.uuid(),
    placementId: z.string().min(1).max(80).nullable(),
    answers: answersSchema,
  })
  .refine(({ answers, placementId }) => {
    const path = surveyPath(answers, placementId);
    const selected = path.filter((key) => questionsWithOptions(key));
    return (
      Object.keys(answers.choices).length === selected.length &&
      path.every((key) => answered(key, answers))
    );
  });
export type PlanRequest = z.infer<typeof planRequestSchema>;
