import topics from "./topics.json";

export const levels = ["A1", "A2", "B1", "B2"] as const;
export type Level = typeof levels[number];

export type Mistake = {
  before: string;
  after: string;
  noteAr: string;
  noteEn: string;
};

export type Lesson = Omit<(typeof topics)[number], "phrases" | "mistakes"> & {
  phrases: [chunk: string, meaning: string, meaningAr: string, example: string, type: "Phrase"][];
  mistakes: Mistake[];
};

export type LessonUnlockStatus = {
  status: "done" | "next" | "locked";
  date: string | null;
  unlocked: boolean;
};

// Static, learner-facing extracts. The private instructor guide is never read at runtime.
export const lessons = topics as Lesson[];

export function lessonById(raw?: string) {
  const id = raw?.trim().toLowerCase();
  return lessons.find(item => item.id === id || String(item.number) === id || String(item.number).padStart(2, "0") === id);
}

/**
 * Computes sequential 1-by-1 unlock state from completed topic ISO dates.
 * Only completed lessons and the single lesson immediately following the
 * highest completed lesson number are unlocked.
 */
export function computeUnlockState(completedDates: Record<string, string>) {
  let highestDoneNumber = 0;
  let completedCount = 0;
  for (const lesson of lessons) {
    if (completedDates[lesson.id]) {
      completedCount += 1;
      if (lesson.number > highestDoneNumber) highestDoneNumber = lesson.number;
    }
  }
  const nextNumber = highestDoneNumber < lessons.length ? highestDoneNumber + 1 : null;
  const defaultLesson =
    (nextNumber !== null ? lessons.find(l => l.number === nextNumber) : lessons[lessons.length - 1]) ??
    lessons[0];
  return { highestDoneNumber, nextNumber, completedCount, defaultLesson };
}

export function getLessonStatus(
  lesson: Lesson,
  completedDates: Record<string, string>
): LessonUnlockStatus {
  const date = completedDates[lesson.id] ?? null;
  if (date) return { status: "done", date, unlocked: true };
  const { highestDoneNumber, nextNumber } = computeUnlockState(completedDates);
  if (lesson.number <= highestDoneNumber) return { status: "done", date: null, unlocked: true };
  if (lesson.number === nextNumber) return { status: "next", date: null, unlocked: true };
  return { status: "locked", date: null, unlocked: false };
}
