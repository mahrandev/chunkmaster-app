import { fsrs, Rating, createEmptyCard, Card as FSRSCard, Grade } from "ts-fsrs";

// 1. Initialize FSRS scheduler with the agreed parameters
export const f = fsrs({
  request_retention: 0.9,
  maximum_interval: 36500,
  enable_fuzz: true,
  enable_short_term: true,
  learning_steps: ["1m", "10m"],
  relearning_steps: ["10m"],
});

// 2. Re-export and map rating constants for FSRS (1=Again, 2=Hard, 3=Good, 4=Easy)
export const RATING_AGAIN = Rating.Again; // 1
export const RATING_HARD = Rating.Hard;   // 2
export const RATING_GOOD = Rating.Good;   // 3
export const RATING_EASY = Rating.Easy;   // 4

export type { Rating };

// 3. Define the shape of SRS fields in our database (Prisma / Dexie)
export interface CardSRSFields {
  fsrsState: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  learningSteps: number;
  due: Date;
  lastReview: Date | null;
}

// 4. Conversion Helper: DB to FSRS Card
export function toFSRSCard(fields: CardSRSFields): FSRSCard {
  return {
    due: new Date(fields.due),
    stability: fields.stability,
    difficulty: fields.difficulty,
    elapsed_days: fields.elapsedDays,
    scheduled_days: fields.scheduledDays,
    reps: fields.reps,
    lapses: fields.lapses,
    state: fields.fsrsState,
    last_review: fields.lastReview ? new Date(fields.lastReview) : undefined,
    learning_steps: fields.learningSteps,
  };
}

// 5. Conversion Helper: FSRS Card to DB fields
export function fromFSRSCard(card: FSRSCard): CardSRSFields {
  return {
    fsrsState: card.state,
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays: card.elapsed_days,
    scheduledDays: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    learningSteps: card.learning_steps,
    due: card.due,
    lastReview: card.last_review || null,
  };
}

// 6. Helper: Create new card default fields
export function createNewCardFields(): CardSRSFields {
  const card = createEmptyCard();
  return fromFSRSCard(card);
}

// 7. Core calculation: Apply review and return updated fields + log
export function calculateNextReview(
  fields: CardSRSFields,
  rating: Rating,
  now: Date = new Date()
) {
  const card = toFSRSCard(fields);
  const repeatResults = f.repeat(card, now);
  const result = repeatResults[rating as Grade];
  return {
    card: fromFSRSCard(result.card),
    log: result.log,
  };
}

// 8. Formatting helper: get human-readable interval for a FSRSCard outcome
export function getSingleIntervalLabel(card: FSRSCard, now: Date = new Date()): string {
  const diffMs = card.due.getTime() - now.getTime();
  if (diffMs <= 0) {
    return "now";
  }

  const diffMins = Math.round(diffMs / 1000 / 60);
  if (diffMins < 60) {
    return `${diffMins}m`;
  }

  const diffHours = Math.round(diffMins / 60);
  if (diffHours < 24) {
    return `${diffHours}h`;
  }

  // Day-based intervals
  const scheduledDays = card.scheduled_days;
  if (scheduledDays > 0) {
    if (scheduledDays >= 30) {
      const months = Math.round(scheduledDays / 30);
      return `${months}mo`;
    }
    return `${scheduledDays}d`;
  }

  // Fallback day-based logic
  const diffDays = Math.round(diffHours / 24);
  if (diffDays >= 30) {
    const months = Math.round(diffDays / 30);
    return `${months}mo`;
  }
  return `${diffDays}d`;
}

// 9. Public API formatting helper (compatible with UI signature)
export function getIntervalLabel(
  rating: Rating,
  fields: {
    fsrsState: number;
    stability: number;
    difficulty: number;
    elapsedDays: number;
    scheduledDays: number;
    reps: number;
    lapses: number;
    learningSteps: number;
    due: Date | string;
    lastReview?: Date | string | null;
  },
  now: Date = new Date()
): string {
  const card = toFSRSCard({
    ...fields,
    due: new Date(fields.due),
    lastReview: fields.lastReview ? new Date(fields.lastReview) : null,
  });
  const repeatResults = f.repeat(card, now);
  return getSingleIntervalLabel(repeatResults[rating as Grade].card, now);
}

// 10. Optimised batch helper: compute all 4 interval labels with a single f.repeat() call
//     Use this in the Study Session UI to avoid 4 redundant FSRS calculations per card flip.
export function getAllIntervalLabels(
  fields: {
    fsrsState: number;
    stability: number;
    difficulty: number;
    elapsedDays: number;
    scheduledDays: number;
    reps: number;
    lapses: number;
    learningSteps: number;
    due: Date | string;
    lastReview?: Date | string | null;
  },
  now: Date = new Date()
): Record<Rating, string> {
  const card = toFSRSCard({
    ...fields,
    due: new Date(fields.due),
    lastReview: fields.lastReview ? new Date(fields.lastReview) : null,
  });
  const results = f.repeat(card, now); // single call covers all 4 ratings
  return {
    [Rating.Again]: getSingleIntervalLabel(results[Rating.Again as Grade].card, now),
    [Rating.Hard]:  getSingleIntervalLabel(results[Rating.Hard  as Grade].card, now),
    [Rating.Good]:  getSingleIntervalLabel(results[Rating.Good  as Grade].card, now),
    [Rating.Easy]:  getSingleIntervalLabel(results[Rating.Easy  as Grade].card, now),
  } as Record<Rating, string>;
}
