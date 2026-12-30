import { describe, expect, it } from "vitest";
import {
  exampleAnswers,
  exampleCoach,
  exampleLevelMeta,
  exampleV1Plan,
} from "../helpers/study-plan";
import {
  getDaysPerWeek,
  getMinutesPerDay,
  planRequestSchema,
  pruneAnswers,
  surveyPath,
} from "@/lib/study-plan/survey";
import { coachingSchema, contentSchema } from "@/lib/study-plan/schema";
import { activities } from "@/lib/study-plan/catalog";
import {
  continuityRules,
  getPlanActivities,
  sectionStudyGuides,
} from "@/lib/study-plan/guides";
import { makeSchedule, renewalFrom } from "@/lib/study-plan/schedule";

describe("Plan dates and timetables", () => {
  it.each([
    ["2026-01-31", "2026-04-30"],
    ["2027-11-30", "2028-02-29"],
    ["2028-11-30", "2029-02-28"],
    ["2026-12-28", "2027-03-28"],
  ])("renews three calendar months after %s", (date, expected) => {
    const time = "T17:33:00.000Z";
    expect(renewalFrom(new Date(date + time)).toISOString()).toBe(
      expected + time,
    );
  });

  it.each(["15", "30", "45", "60"] as const)(
    "allocates exactly %s minutes per numbered day across 3-7 days/week and prepends progressive review",
    (minutesPreset) => {
      const minutes = Number(minutesPreset);
      for (const daysPreset of ["3", "4", "5", "6", "7"] as const) {
        const days = Number(daysPreset);
        const answers = exampleAnswers({
          daysPerWeek: daysPreset,
          minutesPerDay: minutesPreset,
        });
        expect(getDaysPerWeek(answers)).toBe(days);
        expect(getMinutesPerDay(answers)).toBe(minutes);

        const plan = makeSchedule(
          exampleCoach(days),
          answers,
          "en",
          exampleLevelMeta(),
        );
        expect(plan.version).toBe(2);
        expect(plan.daysPerWeek).toBe(days);
        expect(plan.minutesPerDay).toBe(minutes);
        expect(plan.months).toHaveLength(3);
        expect(plan.months[0].days[0].tasks[0].activity).toBe("review");
        expect(plan.months[0].days[0].tasks[0].instruction).toContain(
          "Flashcard",
        );
        expect(plan.months[1].days[0].tasks[0].instruction).toContain(
          "Dictation",
        );
        expect(plan.months[2].days[0].tasks[0].instruction).toContain(
          "Rescue Mode",
        );

        for (const month of plan.months) {
          expect(month.days.map((d) => d.dayNumber)).toEqual(
            Array.from({ length: days }, (_, i) => i + 1),
          );
          for (const day of month.days) {
            expect(
              day.tasks.reduce((sum, task) => sum + task.minutes, 0),
            ).toBe(minutes);
            expect(day.tasks.every((t) => t.minutes > 0)).toBe(true);
          }
        }
      }
    },
  );

  it("caps day tasks to 3 when AI supplies 3 non-review tasks", () => {
    const coach = exampleCoach(3);
    coach.months[0].days[0].tasks = [
      { activity: "vocabulary", instruction: "Learn words in context." },
      { activity: "listening", instruction: "Listen blindly first." },
      { activity: "reading", instruction: "Read with audio." },
    ];
    const plan = makeSchedule(
      coach,
      exampleAnswers({ daysPerWeek: "3", minutesPerDay: "30" }),
      "en",
      exampleLevelMeta(),
    );
    expect(plan.months[0].days[0].tasks.map((t) => t.activity)).toEqual([
      "review",
      "vocabulary",
      "listening",
    ]);
    expect(
      plan.months[0].days[0].tasks.reduce((sum, t) => sum + t.minutes, 0),
    ).toBe(30);
  });

  it("rejects spoken tasks when speakingMode is quiet", () => {
    expect(() =>
      makeSchedule(
        exampleCoach(4),
        exampleAnswers({ speakingMode: "quiet" }),
        "ar",
        exampleLevelMeta(),
      ),
    ).toThrow("quiet plan");
  });

  it("rejects day count mismatch, outside URLs, and repeated goals", () => {
    const coaching = exampleCoach(4);
    expect(() =>
      makeSchedule(
        coaching,
        exampleAnswers({ daysPerWeek: "3" }),
        "en",
        exampleLevelMeta(),
      ),
    ).toThrow("Day count mismatch");

    expect(
      coachingSchema.safeParse({
        ...coaching,
        barrierAdvice: "visit https://example.com",
      }).success,
    ).toBe(false);
    expect(
      coachingSchema.safeParse({
        ...coaching,
        months: Array(3).fill(coaching.months[0]),
      }).success,
    ).toBe(false);
  });

  it("parses both legacy v1 and v2 plans through contentSchema", () => {
    expect(contentSchema.parse(exampleV1Plan()).version).toBe(1);
    const v2 = makeSchedule(
      exampleCoach(4),
      exampleAnswers(),
      "en",
      exampleLevelMeta(),
    );
    expect(contentSchema.parse(v2).version).toBe(2);
    expect(getPlanActivities(v2)).toEqual(
      expect.arrayContaining([
        "review",
        "vocabulary",
        "listening",
        "reading",
        "shadowing",
        "speaking",
        "career",
      ]),
    );
  });

  it("provides study guides and continuity rules for every activity in both languages", () => {
    for (const activity of activities) {
      for (const lang of ["ar", "en"] as const) {
        const guide = sectionStudyGuides[activity][lang];
        expect(guide.title.length).toBeGreaterThan(5);
        expect(guide.steps.length).toBeGreaterThanOrEqual(3);
      }
    }
    expect(continuityRules.ar).toHaveLength(3);
    expect(continuityRules.en).toHaveLength(3);
  });
});

describe("Streamlined v2 question paths", () => {
  it("asks level first without placement (9 steps) and skips level with placement (8 steps)", () => {
    const withoutExam = exampleAnswers();
    const pathNoExam = surveyPath(withoutExam, null);
    expect(pathNoExam).toHaveLength(9);
    expect(pathNoExam[0]).toBe("level");
    expect(
      planRequestSchema.safeParse({
        version: 2,
        language: "ar",
        answers: withoutExam,
        placementId: null,
        requestId: crypto.randomUUID(),
      }).success,
    ).toBe(true);

    const withExam = pruneAnswers(withoutExam, "exam-1");
    const pathWithExam = surveyPath(withExam, "exam-1");
    expect(pathWithExam).toHaveLength(8);
    expect(pathWithExam).not.toContain("level");
    expect(withExam.choices).not.toHaveProperty("level");
    expect(
      planRequestSchema.safeParse({
        version: 2,
        language: "en",
        answers: withExam,
        placementId: "exam-1",
        requestId: crypto.randomUUID(),
      }).success,
    ).toBe(true);
  });

  it("discards obsolete goal follow-up choices when goal changes", () => {
    const answers = exampleAnswers({ goal: "travel" });
    const pruned = pruneAnswers(answers, null);
    expect(pruned.choices).not.toHaveProperty("work");
    expect(surveyPath(pruned, null)).toContain("travel");
    expect(
      planRequestSchema.safeParse({
        version: 2,
        language: "ar",
        answers: {
          ...pruned,
          choices: { ...pruned.choices, travel: "transport" },
        },
        placementId: null,
        requestId: crypto.randomUUID(),
      }).success,
    ).toBe(true);
  });
});
