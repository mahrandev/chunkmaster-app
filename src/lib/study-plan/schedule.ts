import type { Language } from "@/data/study-plan-survey";
import { contentV2Schema, type Coaching, type PlanContentV2 } from "./schema";
import {
  getDaysPerWeek,
  getMinutesPerDay,
  type Answers,
} from "./survey";

export interface LevelMeta {
  level: PlanContentV2["level"];
  levelSource: PlanContentV2["levelSource"];
  needsPlacementCheck: boolean;
}

export function renewalFrom(created: Date) {
  const due = new Date(created);
  due.setUTCMonth(due.getUTCMonth() + 3, 1);
  const last = new Date(due);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  due.setUTCDate(Math.min(created.getUTCDate(), last.getUTCDate()));
  return due;
}

type DayTask = Coaching["months"][number]["days"][number]["tasks"][number];

function progressiveReviewInstruction(
  monthIndex: number,
  language: Language,
): string {
  if (language === "ar") {
    if (monthIndex === 0) {
      return "افتح المراجعة الذكية (FSRS) وابدأ بنمط البطاقة العادية (Flashcard) لمراجعة البطاقات المستحقة. قيّم تذكّرك لكل كلمة بصدق حتى يضبط النظام موعد عودتها قبل نسيانها.";
    }
    if (monthIndex === 1) {
      return "ابدأ بمراجعة البطاقات المستحقة باستخدام نمطي «المعنى ← الكلمة» والإملاء (Dictation) لتفعيل الاستدعاء النشط بدل القراءة السلبية فقط.";
    }
    return "راجع بطاقاتك المستحقة بالنمط المختلط (Mix)، وخصّص دقيقةً أو دقيقتين لوضع الإنقاذ (Rescue Mode) إذا لاحظت كلماتٍ ما زالت تتكرر بصعوبة.";
  }
  if (monthIndex === 0) {
    return "Open Smart Review (FSRS) in Flashcard mode for your due cards. Rate recall honestly so FSRS schedules each word right before you forget it.";
  }
  if (monthIndex === 1) {
    return "Review your due cards using Meaning → Word and Dictation modes to switch from passive recognition to active recall.";
  }
  return "Review due cards in Mix mode, and switch to Rescue Mode whenever stubborn words keep slipping.";
}

function allocateMinutes(
  tasks: DayTask[],
  minutesPerDay: number,
): Array<DayTask & { minutes: number }> {
  if (tasks.length === 1) {
    return [{ ...tasks[0], minutes: minutesPerDay }];
  }
  if (tasks.length === 2) {
    if (tasks[0].activity === "review") {
      const reviewMin =
        minutesPerDay <= 15 ? 5 : minutesPerDay <= 30 ? 8 : 10;
      return [
        { ...tasks[0], minutes: reviewMin },
        { ...tasks[1], minutes: minutesPerDay - reviewMin },
      ];
    }
    const first = Math.ceil(minutesPerDay / 2);
    return [
      { ...tasks[0], minutes: first },
      { ...tasks[1], minutes: minutesPerDay - first },
    ];
  }
  if (tasks[0].activity === "review") {
    const reviewMin = minutesPerDay <= 15 ? 5 : minutesPerDay <= 30 ? 6 : 10;
    const rem = minutesPerDay - reviewMin;
    const second = Math.ceil(rem * 0.55);
    return [
      { ...tasks[0], minutes: reviewMin },
      { ...tasks[1], minutes: second },
      { ...tasks[2], minutes: rem - second },
    ];
  }
  const first = Math.ceil(minutesPerDay * 0.4);
  const second = Math.ceil((minutesPerDay - first) / 2);
  return [
    { ...tasks[0], minutes: first },
    { ...tasks[1], minutes: second },
    { ...tasks[2], minutes: minutesPerDay - first - second },
  ];
}

function buildDayTasks(
  rawTasks: DayTask[],
  monthIndex: number,
  minutesPerDay: number,
  language: Language,
  quiet: boolean,
) {
  if (
    quiet &&
    rawTasks.some((task) => ["speaking", "shadowing"].includes(task.activity))
  ) {
    throw new Error("Spoken task on quiet plan");
  }
  const hasReview = rawTasks.some((task) => task.activity === "review");
  const skipReview =
    minutesPerDay <= 15 &&
    rawTasks.length === 1 &&
    rawTasks[0].activity === "tests";
  const ordered =
    hasReview || skipReview
      ? rawTasks.slice(0, 3)
      : [
          {
            activity: "review" as const,
            instruction: progressiveReviewInstruction(monthIndex, language),
          },
          ...rawTasks.slice(0, 2),
        ];
  const tasks = allocateMinutes(ordered, minutesPerDay);
  if (tasks.reduce((sum, task) => sum + task.minutes, 0) !== minutesPerDay) {
    throw new Error("Invalid duration");
  }
  return tasks;
}

export function makeSchedule(
  coaching: Coaching,
  answers: Answers,
  language: Language,
  levelMeta: LevelMeta,
): PlanContentV2 {
  const daysPerWeek = getDaysPerWeek(answers);
  const minutesPerDay = getMinutesPerDay(answers);
  const quiet = answers.choices.speakingMode === "quiet";
  const partner = answers.choices.speakingMode === "partner";

  return contentV2Schema.parse({
    version: 2,
    language,
    level: levelMeta.level,
    levelSource: levelMeta.levelSource,
    needsPlacementCheck: levelMeta.needsPlacementCheck,
    partner,
    daysPerWeek,
    minutesPerDay,
    summary: coaching.summary,
    barrierAdvice: coaching.barrierAdvice,
    immersionTips: coaching.immersionTips,
    months: coaching.months.map((month, monthIndex) => {
      if (month.days.length !== daysPerWeek) {
        throw new Error("Day count mismatch");
      }
      return {
        title: month.title,
        goal: month.goal,
        progress: month.progress,
        days: month.days.map((day, dayIndex) => ({
          dayNumber: dayIndex + 1,
          title: day.title,
          tasks: buildDayTasks(
            day.tasks,
            monthIndex,
            minutesPerDay,
            language,
            quiet,
          ),
        })),
      };
    }),
  });
}
