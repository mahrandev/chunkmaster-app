import type { ExamRecording } from "@/data/placement-types";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import type { ComprehensiveExaminerReport, CooldownStatus } from "@/lib/placement-scoring";

export type WeeklyExamQuestionType =
  | "vocab_mcq"
  | "chunk_dialogue_mcq"
  | "reading_comp_mcq"
  | "listening_tts_mcq";

export interface ClientWeeklyObjectiveQuestion {
  id: string;
  type: WeeklyExamQuestionType;
  promptEn: string;
  promptAr: string;
  passage?: string;
  audioText?: string;
  recording?: ExamRecording;
  options: [string, string, string, string];
  targetChunks: string[];
}

export interface WeeklyWritingTask {
  id: string;
  type: "applied_writing";
  promptEn: string;
  promptAr: string;
  targetChunks: string[];
  modelExample: string;
}

export interface ClientWeeklyExamPaper {
  objectiveQuestions: ClientWeeklyObjectiveQuestion[];
  writingTasks: WeeklyWritingTask[];
}

export interface WeeklyQuestionReview {
  id: string;
  type: WeeklyExamQuestionType;
  promptEn: string;
  promptAr?: string;
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  explanationEn: string;
  explanationAr: string;
}

export interface WeeklyWritingEvaluation {
  taskId: string;
  promptEn?: string;
  promptAr?: string;
  targetChunks?: string[];
  userAnswer: string;
  score: number;
  passed: boolean;
  feedbackEn: string;
  feedbackAr: string;
  modelExample: string;
}

export interface WeeklyMissedChunkItem {
  chunk: string;
  ipa: string | null;
  meaning: string;
  example: string;
  wordType: string;
  category: string;
  alreadyInDeck?: boolean;
}

export interface WeeklyExamResultData {
  attemptId: string;
  createdAt: string;
  cefrLevel: string;
  overallScore: number;
  sectionScores: {
    vocab: number;
    shadowing: number;
    reading: number;
    listening: number;
    writing: number;
  };
  objectiveSummary: {
    correctCount: number;
    totalCount: number;
    accuracyPercent: number;
  };
  questionReviews: WeeklyQuestionReview[];
  writingEvaluations: WeeklyWritingEvaluation[];
  missedChunks: WeeklyMissedChunkItem[];
  examinerReport: ComprehensiveExaminerReport | null;
  xpAwarded: number;
}

export interface ActiveWeeklyExamSessionPayload {
  sessionId: string;
  cefrLevel: CurriculumLevel | string;
  groundedScope: {
    cefrLevel?: string;
    totalCompletedItems?: number;
    newCompletedCount?: number;
  };
  generatedAt?: string;
  expiresAt: string;
  paper: ClientWeeklyExamPaper;
}

export interface WeeklyExamStatusPayload {
  eligible: boolean;
  completedCount: number;
  newCompletedCount: number;
  cefrLevel: string;
  activeSession: ActiveWeeklyExamSessionPayload | null;
  cooldown: CooldownStatus;
  lastAttemptId: string | null;
}

export interface WeeklyExamAttemptSummary {
  id: string;
  cefrLevel: string | null;
  overallScore: number;
  xpAwarded: number;
  createdAt: string;
}

/**
 * Computes whole remaining days and remainder hours using Math.floor.
 * Distinct from computeCooldownStatus().hoursRemaining (which returns total hours).
 */
export function formatCooldownParts(
  nextAvailableAt: string | Date | null | undefined,
  now?: Date | number
): { days: number; hours: number } | null {
  if (!nextAvailableAt) return null;
  const targetMs =
    nextAvailableAt instanceof Date
      ? nextAvailableAt.getTime()
      : new Date(nextAvailableAt).getTime();
  if (!Number.isFinite(targetMs)) return null;

  const nowMs =
    now === undefined ? Date.now() : typeof now === "number" ? now : now.getTime();
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return null;

  const DAY_MS = 24 * 60 * 60 * 1000;
  const HOUR_MS = 60 * 60 * 1000;

  return {
    days: Math.floor(diffMs / DAY_MS),
    hours: Math.floor((diffMs % DAY_MS) / HOUR_MS),
  };
}

/**
 * Pure client-safe eligibility check for showing the nav indicator dot.
 * Matches server cooldown/active-window rules (7-day cycle from generatedAt, 24h active window).
 */
export function computeHasWeeklyExamReady(input: {
  hasAnyCompletion: boolean;
  latestSession:
    | {
        status: string;
        generatedAt: Date | string;
        expiresAt: Date | string;
      }
    | null
    | undefined;
  now?: Date | number;
}): boolean {
  if (!input.hasAnyCompletion) return false;
  const latest = input.latestSession;
  if (!latest) return true;

  const nowMs =
    input.now === undefined
      ? Date.now()
      : typeof input.now === "number"
        ? input.now
        : input.now.getTime();
  const expiresMs =
    latest.expiresAt instanceof Date
      ? latest.expiresAt.getTime()
      : new Date(latest.expiresAt).getTime();

  if (
    latest.status === "IN_PROGRESS" &&
    Number.isFinite(expiresMs) &&
    nowMs < expiresMs
  ) {
    return true;
  }

  const generatedMs =
    latest.generatedAt instanceof Date
      ? latest.generatedAt.getTime()
      : new Date(latest.generatedAt).getTime();
  if (!Number.isFinite(generatedMs)) return true;

  const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
  return nowMs >= generatedMs + COOLDOWN_MS;
}
