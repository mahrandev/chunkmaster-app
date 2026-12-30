import { takeBudget } from "@/lib/service-budget";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { generateContentWithFallback } from "@/lib/ai-orchestrator";
import {
  getGeminiModelForTask,
  hasAnyLlmProviderConfigured,
} from "@/lib/ai-models";
import { extractJsonFromText } from "@/lib/extract-json";
import { resolveActiveCurriculumLevel } from "@/lib/active-level";
import {
  resolveCompletableContent,
  parseVocabUnitId,
  type CurriculumLevel,
  type CompletableContentType,
  type CompletedItemRecord,
} from "@/data/curriculum-levels";
import { LISTENING_TRACKS, type ListeningTrack } from "@/data/listening-tracks";
import {
  CHAPTERS_FILE_BY_ID,
  findReadingItemMetadata,
} from "@/data/reading-library";
import { SHADOWING_CLIPS, type ShadowingClip } from "@/data/shadowing-clips";
import {
  HIDDEN_READING_ITEM_IDS,
  isHiddenReadingItemId,
} from "@/features/reading/library-visibility";
import {
  mergeUserCompletions,
  type LessonCompletionRowInput,
  type ReadingCompletionRowInput,
} from "@/lib/completions-merge";
import type { ComprehensiveExaminerReport } from "@/lib/placement-scoring";
import { maskChunkInText, normalizeSpellingAnswer } from "@/lib/study-utils";
import { getEssentialUnitWords } from "@/lib/vocabulary-server";
import {
  formatCooldownParts,
  type WeeklyExamQuestionType,
  type WeeklyWritingTask,
  type ClientWeeklyObjectiveQuestion,
  type ClientWeeklyExamPaper,
  type WeeklyQuestionReview,
  type WeeklyWritingEvaluation,
  type WeeklyMissedChunkItem,
  type WeeklyExamResultData,
} from "@/lib/weekly-exam-types";

export {
  formatCooldownParts,
  type WeeklyExamQuestionType,
  type WeeklyWritingTask,
  type ClientWeeklyObjectiveQuestion,
  type ClientWeeklyExamPaper,
  type WeeklyQuestionReview,
  type WeeklyWritingEvaluation,
  type WeeklyMissedChunkItem,
  type WeeklyExamResultData,
};

export const WEEKLY_EXAM_LIMITS = {
  cooldownDays: 7,
  sessionExpiryHours: 24,
  submitGraceMinutes: 15,
  minCompletedItems: 1,
  maxPromptVocabWords: 40,
  maxPromptChunks: 20,
  maxPromptReadingExcerpts: 3,
  maxPromptGrammarPoints: 4,
  maxPromptChars: 12_000,
  minQuestions: 8,
  targetQuestions: 12,
  maxQuestions: 16,
  aiTimeoutMs: 15_000,
} as const;

export interface WeeklyScopedItemSummary extends CompletedItemRecord {
  titleEn: string;
  titleAr: string;
  isNewSinceLastExam: boolean;
}

export interface WeeklyScopedVocabWord {
  word: string;
  ipa: string | null;
  meaning: string;
  meaningAr: string | null;
  example: string;
  wordType: string;
  sourceId: string;
  level: CurriculumLevel;
}

export interface WeeklyScopedChunk {
  chunk: string;
  ipa: string | null;
  meaningEn: string;
  meaningAr: string;
  example: string;
  wordType: string;
  sourceType: "SHADOWING" | "LISTENING";
  sourceId: string;
  level: CurriculumLevel;
}

export interface WeeklyScopedReadingExcerpt {
  itemId: string;
  titleEn: string;
  titleAr: string;
  level: CurriculumLevel;
  excerpt: string;
}

export interface WeeklyScopedGrammarPoint {
  trackId: string;
  level: CurriculumLevel;
  topicEn: string;
  topicAr: string;
  patternFormula: string;
  explanationAr: string;
  exampleText: string;
  highlight: string;
}

export interface WeeklyScopedListeningLine {
  sourceId: string;
  level: CurriculumLevel;
  speaker: string;
  audioText: string;
  translationAr: string;
  questionEn?: string;
  questionAr?: string;
  options?: string[];
  correctIndex?: number;
  explanationAr?: string;
  explanationEn?: string;
  targetChunks: string[];
}

export interface WeeklyExamGroundedScope {
  cefrLevel: CurriculumLevel;
  totalCompletedItems: number;
  newCompletedCount: number;
  items: WeeklyScopedItemSummary[];
  vocabWords: WeeklyScopedVocabWord[];
  chunks: WeeklyScopedChunk[];
  readingExcerpts: WeeklyScopedReadingExcerpt[];
  grammarPoints: WeeklyScopedGrammarPoint[];
  listeningLines: WeeklyScopedListeningLine[];
}

export interface WeeklyObjectiveQuestion {
  id: string;
  type: WeeklyExamQuestionType;
  promptEn: string;
  promptAr: string;
  passage?: string;
  audioText?: string;
  recordingTrackId?: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanationEn: string;
  explanationAr: string;
  targetChunks: string[];
}

export interface WeeklyExamPaper {
  objectiveQuestions: WeeklyObjectiveQuestion[];
  writingTasks: WeeklyWritingTask[];
}

const FALLBACK_DIST_BANK = [
  "To postpone an event until a later week",
  "A small wooden bridge over a quiet stream",
  "To measure the temperature of boiling water",
  "A formal receipt signed at the front desk",
  "To store spare tools inside a metal cabinet",
  "An unexpected delay caused by heavy rain",
  "To fold a clean sheet before putting it away",
  "A printed schedule posted near the main entrance",
];

const FALLBACK_WRITING_CHUNKS = [
  "make progress",
  "everyday routine",
  "stay consistent",
  "take a moment",
];

const readingExcerptCache = new Map<string, string>();

function resolveReadingExcerptText(itemId: string): string {
  const cached = readingExcerptCache.get(itemId);
  if (cached !== undefined) return cached;

  const meta = findReadingItemMetadata(itemId);
  const chaptersFile = CHAPTERS_FILE_BY_ID[itemId];
  let excerpt = "";

  if (chaptersFile) {
    try {
      const fullPath = path.join(process.cwd(), "src", "data", chaptersFile);
      if (fs.existsSync(fullPath)) {
        const raw = JSON.parse(fs.readFileSync(fullPath, "utf8")) as Array<{
          paragraphs?: Array<{ text?: string } | string>;
        }>;
        const firstChapter = Array.isArray(raw) ? raw[0] : null;
        const paragraphs = Array.isArray(firstChapter?.paragraphs)
          ? firstChapter.paragraphs
              .map((p) => (typeof p === "string" ? p : p?.text ?? ""))
              .map((t) => t.trim())
              .filter(Boolean)
          : [];
        if (paragraphs.length > 0) {
          excerpt = paragraphs.slice(0, 2).join(" ").slice(0, 420).trim();
        }
      }
    } catch {
      // Fall back cleanly to reading metadata description
    }
  }

  if (!excerpt) {
    excerpt = (meta?.description ?? "Short graded reading passage.").slice(0, 320);
  }

  readingExcerptCache.set(itemId, excerpt);
  return excerpt;
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0 || 1;
}

function createSeededRng(seed: string): () => number {
  let state = hashSeed(seed);
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getItemTitle(
  item: CompletedItemRecord
): { titleEn: string; titleAr: string } {
  if (item.contentType === "VOCAB_UNIT") {
    const parsed = parseVocabUnitId(item.contentId);
    if (parsed) {
      return {
        titleEn: `Book ${parsed.bookNum} · Unit ${parsed.unitNum}`,
        titleAr: `الكتاب ${parsed.bookNum} · الوحدة ${parsed.unitNum}`,
      };
    }
  } else if (item.contentType === "SHADOWING") {
    const clip = SHADOWING_CLIPS.find((c) => c.id === item.contentId);
    if (clip) {
      return { titleEn: clip.titleEn, titleAr: clip.titleAr };
    }
  } else if (item.contentType === "LISTENING") {
    const track = LISTENING_TRACKS.find((t) => t.id === item.contentId);
    if (track) {
      return { titleEn: track.titleEn, titleAr: track.titleAr };
    }
  } else if (item.contentType === "READING") {
    const meta = findReadingItemMetadata(item.contentId);
    if (meta) {
      return { titleEn: meta.title, titleAr: meta.titleAr };
    }
  }

  return { titleEn: item.contentId, titleAr: item.contentId };
}

function isEligibleCompletionRow(row: LessonCompletionRowInput): boolean {
  const resolved = resolveCompletableContent(
    row.contentType as CompletableContentType,
    row.contentId
  );
  if (!resolved) return false;

  if (row.contentType === "VOCAB_UNIT" || row.contentType === "LISTENING") {
    return typeof row.score === "number" && row.score >= 80;
  }

  if (row.contentType === "READING") {
    return row.score == null || row.score >= 100;
  }

  // SHADOWING requires watching/covering >= 80% cues, persisted as score: null or >= 80
  return row.score == null || row.score >= 80;
}

export function buildWeeklyExamGroundedScopeFromData({
  completions,
  rawReadingRows,
  userCefrLevel,
  lastSubmittedAt = null,
}: {
  completions: readonly LessonCompletionRowInput[];
  rawReadingRows: readonly ReadingCompletionRowInput[];
  userCefrLevel?: string | null;
  lastSubmittedAt?: Date | string | null;
}): WeeklyExamGroundedScope {
  const cefrLevel: CurriculumLevel =
    resolveActiveCurriculumLevel(userCefrLevel) ?? "A1";

  const eligibleLessonRows = completions.filter(isEligibleCompletionRow);
  const eligibleReadingRows = rawReadingRows.filter((row) => {
    if (!row.itemId || isHiddenReadingItemId(row.itemId)) return false;
    const bestProgress = Math.max(
      Number(row.progressPercentage ?? 0),
      Number(row.maxProgressPercentage ?? 0)
    );
    return Number.isFinite(bestProgress) && bestProgress >= 100;
  });

  const merged = mergeUserCompletions(eligibleLessonRows, eligibleReadingRows);

  const lastSubmittedMs = lastSubmittedAt
    ? new Date(lastSubmittedAt).getTime()
    : Number.NaN;
  const hasLastSubmitted = Number.isFinite(lastSubmittedMs);

  const enriched: WeeklyScopedItemSummary[] = merged.completions.map((item) => {
    const completedAtMs = new Date(item.completedAt).getTime();
    const isNewSinceLastExam = hasLastSubmitted
      ? Number.isFinite(completedAtMs) && completedAtMs > lastSubmittedMs
      : true;
    const titles = getItemTitle(item);
    return {
      ...item,
      titleEn: titles.titleEn,
      titleAr: titles.titleAr,
      isNewSinceLastExam,
    };
  });

  // Sort: new-since-last-exam first (newest first), then older 100% backfill (newest first)
  enriched.sort((a, b) => {
    if (a.isNewSinceLastExam !== b.isNewSinceLastExam) {
      return a.isNewSinceLastExam ? -1 : 1;
    }
    return b.completedAt.localeCompare(a.completedAt);
  });

  const newItemsCount = enriched.filter((i) => i.isNewSinceLastExam).length;

  const vocabWords: WeeklyScopedVocabWord[] = [];
  const seenVocab = new Set<string>();

  const chunks: WeeklyScopedChunk[] = [];
  const seenChunks = new Set<string>();

  const readingExcerpts: WeeklyScopedReadingExcerpt[] = [];
  const grammarPoints: WeeklyScopedGrammarPoint[] = [];
  const listeningLines: WeeklyScopedListeningLine[] = [];
  const dialogues: WeeklyScopedListeningLine[] = [];

  for (const item of enriched) {
    if (item.contentType === "VOCAB_UNIT") {
      if (vocabWords.length < WEEKLY_EXAM_LIMITS.maxPromptVocabWords) {
        const parsed = parseVocabUnitId(item.contentId);
        if (parsed) {
          const unitWords = getEssentialUnitWords(parsed.bookNum, parsed.unitNum);
          for (const w of unitWords) {
            if (vocabWords.length >= WEEKLY_EXAM_LIMITS.maxPromptVocabWords) break;
            const key = w.word.toLowerCase();
            if (seenVocab.has(key)) continue;
            seenVocab.add(key);
            vocabWords.push({
              word: w.word,
              ipa: w.ipa || null,
              meaning: w.meaning_clean,
              meaningAr: w.meaningAr ?? null,
              example: w.example_clean || `Use "${w.word}" in daily conversation.`,
              wordType: w.wordType || "word",
              sourceId: item.contentId,
              level: item.level,
            });
          }
        }
      }
    } else if (item.contentType === "SHADOWING") {
      const clip: ShadowingClip | undefined = SHADOWING_CLIPS.find(
        (c) => c.id === item.contentId
      );
      if (clip) {
        for (const cue of clip.cues) {
          if (cue.keyChunks) {
            for (const kc of cue.keyChunks) {
              const lower = kc.chunk.toLowerCase();
              if (
                chunks.length < WEEKLY_EXAM_LIMITS.maxPromptChunks &&
                !seenChunks.has(lower)
              ) {
                seenChunks.add(lower);
                chunks.push({
                  chunk: kc.chunk,
                  ipa: kc.ipa || null,
                  meaningEn: kc.meaningEn,
                  meaningAr: kc.meaningAr,
                  example: kc.example || cue.en,
                  wordType: kc.wordType || "Phrase",
                  sourceType: "SHADOWING",
                  sourceId: clip.id,
                  level: clip.difficulty,
                });
              }
            }
          }
          if (listeningLines.length < 12 && cue.en.trim().split(/\s+/).length >= 4) {
            listeningLines.push({
              sourceId: clip.id,
              level: clip.difficulty,
              speaker: cue.speaker || "Speaker",
              audioText: cue.en,
              translationAr: cue.ar,
              targetChunks: cue.keyChunks?.map((k) => k.chunk) ?? [],
            });
          }
        }
      }
    } else if (item.contentType === "LISTENING") {
      const track: ListeningTrack | undefined = LISTENING_TRACKS.find(
        (t) => t.id === item.contentId
      );
      if (track) {
        for (const kc of track.keyChunks) {
          const lower = kc.chunk.toLowerCase();
          if (
            chunks.length < WEEKLY_EXAM_LIMITS.maxPromptChunks &&
            !seenChunks.has(lower)
          ) {
            seenChunks.add(lower);
            chunks.push({
              chunk: kc.chunk,
              ipa: kc.ipa || null,
              meaningEn: kc.meaningEn,
              meaningAr: kc.meaningAr,
              example: kc.example,
              wordType: kc.wordType || "Phrase",
              sourceType: "LISTENING",
              sourceId: track.id,
              level: track.level,
            });
          }
        }

        if (grammarPoints.length < WEEKLY_EXAM_LIMITS.maxPromptGrammarPoints) {
          const ex = track.grammarFocus.examplesFromDialogue[0];
          const seg = ex ? track.segments[ex.segmentIndex] : track.segments[0];
          grammarPoints.push({
            trackId: track.id,
            level: track.level,
            topicEn: track.grammarFocus.topicEn,
            topicAr: track.grammarFocus.topicAr,
            patternFormula: track.grammarFocus.patternFormula,
            explanationAr: track.grammarFocus.explanationAr,
            exampleText: seg?.text || "",
            highlight: ex?.highlight || track.grammarFocus.patternFormula,
          });
        }

        const primaryQ = track.comprehensionQuestions[0];
        const firstSeg =
          track.segments.find((s) => s.text.split(/\s+/).length >= 6) ??
          track.segments[0];
        if (dialogues.length < 12 && firstSeg) {
          dialogues.push({
            sourceId: track.id,
            level: track.level,
            speaker:
              track.speakers.find((s) => s.id === firstSeg.speaker)?.name ??
              firstSeg.speaker,
            audioText: track.segments
              .slice(0, 2)
              .map((s) => s.text)
              .join(" "),
            translationAr: firstSeg.translationAr,
            questionEn: primaryQ?.questionEn,
            questionAr: primaryQ?.questionAr,
            options: primaryQ?.options ? [...primaryQ.options] : undefined,
            correctIndex: primaryQ?.correctIndex,
            explanationAr: primaryQ?.explanationAr,
            explanationEn: primaryQ?.explanationEn,
            targetChunks: track.keyChunks.slice(0, 2).map((k) => k.chunk),
          });
        }
      }
    } else if (item.contentType === "READING") {
      if (
        readingExcerpts.length < WEEKLY_EXAM_LIMITS.maxPromptReadingExcerpts
      ) {
        const meta = findReadingItemMetadata(item.contentId);
        if (meta) {
          readingExcerpts.push({
            itemId: meta.id,
            titleEn: meta.title,
            titleAr: meta.titleAr,
            level: item.level,
            excerpt: resolveReadingExcerptText(meta.id),
          });
        }
      }
    }
  }

  return {
    cefrLevel,
    totalCompletedItems: enriched.length,
    newCompletedCount: newItemsCount,
    items: enriched,
    vocabWords,
    chunks,
    readingExcerpts,
    grammarPoints,
    listeningLines: [...dialogues, ...listeningLines].slice(0, 12),
  };
}

export async function buildWeeklyExamGroundedScope(
  userId: string,
  lastSubmittedAt?: Date | string | null
): Promise<WeeklyExamGroundedScope> {
  const [user, lessonRows, readingRows] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { cefrLevel: true },
    }),
    prisma.userLessonCompletion.findMany({
      where: { userId },
      orderBy: { completedAt: "desc" },
      select: {
        contentType: true,
        contentId: true,
        level: true,
        score: true,
        completedAt: true,
      },
    }),
    prisma.readingProgress.findMany({
      where: {
        userId,
        itemId: { notIn: [...HIDDEN_READING_ITEM_IDS] },
        OR: [
          { maxProgressPercentage: { gte: 100 } },
          { progressPercentage: { gte: 100 } },
        ],
      },
      select: {
        itemId: true,
        itemType: true,
        progressPercentage: true,
        maxProgressPercentage: true,
        updatedAt: true,
      },
    }),
  ]);

  return buildWeeklyExamGroundedScopeFromData({
    completions: lessonRows,
    rawReadingRows: readingRows,
    userCefrLevel: user?.cefrLevel ?? null,
    lastSubmittedAt: lastSubmittedAt ?? null,
  });
}

export function buildWeeklyExamPrompt(scope: WeeklyExamGroundedScope): string {
  const compactContext = {
    cefrLevel: scope.cefrLevel,
    totalCompletedItems: scope.totalCompletedItems,
    vocabWords: scope.vocabWords
      .slice(0, WEEKLY_EXAM_LIMITS.maxPromptVocabWords)
      .map((w) => ({
        word: w.word,
        meaning: w.meaning.slice(0, 120),
        meaningAr: (w.meaningAr ?? "").slice(0, 80),
        example: w.example.slice(0, 140),
      })),
    chunks: scope.chunks
      .slice(0, WEEKLY_EXAM_LIMITS.maxPromptChunks)
      .map((c) => ({
        chunk: c.chunk,
        meaningEn: c.meaningEn.slice(0, 120),
        meaningAr: c.meaningAr.slice(0, 80),
        example: c.example.slice(0, 140),
      })),
    readingExcerpts: scope.readingExcerpts
      .slice(0, WEEKLY_EXAM_LIMITS.maxPromptReadingExcerpts)
      .map((r) => ({
        titleEn: r.titleEn,
        excerpt: r.excerpt.slice(0, 320),
      })),
    grammarPoints: scope.grammarPoints
      .slice(0, WEEKLY_EXAM_LIMITS.maxPromptGrammarPoints)
      .map((g) => ({
        topicEn: g.topicEn,
        patternFormula: g.patternFormula,
        exampleText: g.exampleText.slice(0, 160),
      })),
    listeningLines: scope.listeningLines.slice(0, 4).map((l) => ({
      audioText: l.audioText.slice(0, 180),
      targetChunks: l.targetChunks,
    })),
  };

  const instructions = `You are a certified CEFR English Assessment Examiner generating a personalized Weekly Progress Exam strictly grounded ONLY in the learner's completed 100% content below (Level ${scope.cefrLevel}).

Rules:
- Create 10 to 12 objectiveQuestions covering ONLY these 4 allowed types: "vocab_mcq", "chunk_dialogue_mcq", "reading_comp_mcq", "listening_tts_mcq". NEVER generate "dictation_fill" or free-text typing for objective questions.
- Every objectiveQuestion must have 4 distinct options, integer correctIndex (0..3), concise explanationEn & explanationAr, and non-empty targetChunks[].
- For "listening_tts_mcq", include at least one question. Set "audioText" to a single natural spoken English sentence from completed material, with no speaker labels. The answer must be audible in that sentence.
- For "reading_comp_mcq", include a short "passage" excerpt when grounded in readingExcerpts.
- Create 1 to 2 writingTasks with type: "applied_writing", promptEn, promptAr, targetChunks (1..2 chunks from context), and modelExample.
- Return strictly valid raw JSON with shape: { "objectiveQuestions": [...], "writingTasks": [...] }.

Learner Grounded Content JSON:
`;

  let serialized = JSON.stringify(compactContext);
  const maxBodyChars =
    WEEKLY_EXAM_LIMITS.maxPromptChars - instructions.length;

  if (serialized.length > maxBodyChars) {
    compactContext.readingExcerpts = compactContext.readingExcerpts.map((r) => ({
      ...r,
      excerpt: r.excerpt.slice(0, 160),
    }));
    compactContext.vocabWords = compactContext.vocabWords.slice(0, 20);
    compactContext.chunks = compactContext.chunks.slice(0, 12);
    serialized = JSON.stringify(compactContext);
  }

  if (serialized.length > maxBodyChars) {
    serialized = serialized.slice(0, Math.max(200, maxBodyChars));
  }

  return `${instructions}${serialized}`;
}

function makeDistinctOptions(
  correctOption: string,
  distractorPool: readonly string[],
  rng: () => number
): { options: [string, string, string, string]; correctIndex: number } {
  const cleanCorrect = correctOption.trim();
  const distractors: string[] = [];
  const seen = new Set<string>([cleanCorrect.toLowerCase()]);

  for (const candidate of seededShuffle(distractorPool, rng)) {
    const trimmed = candidate.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    distractors.push(trimmed);
    if (distractors.length === 3) break;
  }

  for (const fallback of FALLBACK_DIST_BANK) {
    if (distractors.length === 3) break;
    const lower = fallback.toLowerCase();
    if (seen.has(lower)) continue;
    seen.add(lower);
    distractors.push(fallback);
  }

  const combined = [cleanCorrect, ...distractors].slice(0, 4);
  const indexed = combined.map((text, idx) => ({ text, isCorrect: idx === 0 }));
  const shuffled = seededShuffle(indexed, rng);
  const correctIndex = shuffled.findIndex((item) => item.isCorrect);

  return {
    options: [
      shuffled[0].text,
      shuffled[1].text,
      shuffled[2].text,
      shuffled[3].text,
    ],
    correctIndex: Math.max(0, correctIndex),
  };
}

export function buildDeterministicWeeklyExam(
  scope: WeeklyExamGroundedScope,
  seed: string
): WeeklyExamPaper {
  const rng = createSeededRng(`${seed}:${scope.cefrLevel}:${scope.totalCompletedItems}`);
  const objectiveQuestions: WeeklyObjectiveQuestion[] = [];
  const seenPrompts = new Set<string>();

  const pushUniqueQuestion = (q: WeeklyObjectiveQuestion) => {
    const key = `${q.type}:${q.promptEn.toLowerCase()}`;
    if (seenPrompts.has(key)) return;
    seenPrompts.add(key);
    objectiveQuestions.push(q);
  };

  const meaningPool = [
    ...scope.vocabWords.map((w) => w.meaning),
    ...scope.chunks.map((c) => c.meaningEn),
    ...FALLBACK_DIST_BANK,
  ];
  const wordPool = [
    ...scope.vocabWords.map((w) => w.word),
    ...scope.chunks.map((c) => c.chunk),
    "consistent",
    "schedule",
    "milestone",
    "reliable",
  ];

  // 1. Vocab MCQ from completed 100% vocab units
  const shuffledVocab = seededShuffle(scope.vocabWords, rng);
  for (const vw of shuffledVocab.slice(0, 4)) {
    const { options, correctIndex } = makeDistinctOptions(
      vw.meaning,
      meaningPool,
      rng
    );
    pushUniqueQuestion({
      id: `wk_vocab_${objectiveQuestions.length + 1}`,
      type: "vocab_mcq",
      promptEn: `Which definition best matches "${vw.word}"?`,
      promptAr: `ما المعنى الأدق لكلمة "${vw.word}" التي أتممتها؟`,
      options,
      correctIndex,
      explanationEn: `"${vw.word}" means: ${vw.meaning}`,
      explanationAr: vw.meaningAr
        ? `"${vw.word}" تعني: ${vw.meaningAr}`
        : `"${vw.word}" تعني: ${vw.meaning}`,
      targetChunks: [vw.word],
    });
  }

  // Additional cloze questions from vocab examples so even single-unit learners reach 8+
  for (const vw of shuffledVocab.slice(4, 7)) {
    const masked = maskChunkInText(vw.example, vw.word);
    if (!masked.includes("[ _____ ]")) continue;
    const { options, correctIndex } = makeDistinctOptions(
      vw.word,
      wordPool,
      rng
    );
    pushUniqueQuestion({
      id: `wk_vcloze_${objectiveQuestions.length + 1}`,
      type: "vocab_mcq",
      promptEn: `Complete the sentence from your completed lessons: "${masked}"`,
      promptAr: `أكمل الجملة التالية من دروسك المكتملة: "${masked}"`,
      options,
      correctIndex,
      explanationEn: `The natural fit is "${vw.word}": ${vw.example}`,
      explanationAr: vw.meaningAr
        ? `الكلمة المناسبة هي "${vw.word}" (${vw.meaningAr}).`
        : `الكلمة المناسبة هي "${vw.word}".`,
      targetChunks: [vw.word],
    });
  }

  // 2. Chunk / Dialogue / Grammar MCQ from Shadowing & Listening
  for (const ch of seededShuffle(scope.chunks, rng).slice(0, 3)) {
    const maskedExample = maskChunkInText(ch.example, ch.chunk);
    if (maskedExample.includes("[ _____ ]")) {
      const { options, correctIndex } = makeDistinctOptions(
        ch.chunk,
        wordPool,
        rng
      );
      pushUniqueQuestion({
        id: `wk_chunk_${objectiveQuestions.length + 1}`,
        type: "chunk_dialogue_mcq",
        promptEn: `Choose the natural chunk that fits: "${maskedExample}"`,
        promptAr: `اختر التعبير الطبيعي الأنسب في الحوار: "${maskedExample}"`,
        options,
        correctIndex,
        explanationEn: `"${ch.chunk}" means "${ch.meaningEn}".`,
        explanationAr: `التعبير "${ch.chunk}" يعني: ${ch.meaningAr}.`,
        targetChunks: [ch.chunk],
      });
    } else {
      const { options, correctIndex } = makeDistinctOptions(
        ch.meaningEn,
        meaningPool,
        rng
      );
      pushUniqueQuestion({
        id: `wk_chunk_${objectiveQuestions.length + 1}`,
        type: "chunk_dialogue_mcq",
        promptEn: `What does the expression "${ch.chunk}" mean in dialogue?`,
        promptAr: `ماذا يعني التعبير "${ch.chunk}" في سياق الحوار؟`,
        options,
        correctIndex,
        explanationEn: `"${ch.chunk}" means: ${ch.meaningEn}`,
        explanationAr: `التعبير "${ch.chunk}" يعني: ${ch.meaningAr}`,
        targetChunks: [ch.chunk],
      });
    }
  }

  for (const gp of scope.grammarPoints.slice(0, 2)) {
    const { options, correctIndex } = makeDistinctOptions(
      gp.exampleText,
      [
        "Yesterday we will going to the office right now.",
        "She are finished her homework since next week.",
        "They does not went to the station tomorrow.",
        ...FALLBACK_DIST_BANK,
      ],
      rng
    );
    pushUniqueQuestion({
      id: `wk_gram_${objectiveQuestions.length + 1}`,
      type: "chunk_dialogue_mcq",
      promptEn: `Choose the grammatically natural sentence following (${gp.topicEn}):`,
      promptAr: `اختر الجملة السليمة نحوياً وفق قاعدة (${gp.topicAr}):`,
      options,
      correctIndex,
      explanationEn: `Pattern: ${gp.patternFormula}. Example: ${gp.exampleText}`,
      explanationAr: gp.explanationAr,
      targetChunks: [gp.highlight],
    });
  }

  // 3. Reading comprehension MCQ
  for (const re of scope.readingExcerpts.slice(0, 2)) {
    const firstSentence =
      re.excerpt
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim())
        .find((s) => s.length >= 25) || re.excerpt;
    const { options, correctIndex } = makeDistinctOptions(
      firstSentence,
      FALLBACK_DIST_BANK,
      rng
    );
    pushUniqueQuestion({
      id: `wk_read_${objectiveQuestions.length + 1}`,
      type: "reading_comp_mcq",
      promptEn: `Based on the passage from "${re.titleEn}", which statement is accurate?`,
      promptAr: `بناءً على الفقرة من "${re.titleAr}"، أي عبارة صحيحة؟`,
      passage: re.excerpt,
      options,
      correctIndex,
      explanationEn: `Directly stated in "${re.titleEn}": ${firstSentence}`,
      explanationAr: `مذكور مباشرة في نص "${re.titleAr}".`,
      targetChunks: [re.titleEn],
    });
  }

  // Keep a complete recorded dialogue ahead of isolated sentence prompts.
  const listeningLines = seededShuffle(scope.listeningLines, rng)
    .sort((a, b) => Number(Boolean(b.questionEn)) - Number(Boolean(a.questionEn)));
  for (const line of listeningLines.slice(0, 3)) {
    if (
      line.questionEn &&
      Array.isArray(line.options) &&
      line.options.length === 4 &&
      typeof line.correctIndex === "number"
    ) {
      const correctOpt = line.options[line.correctIndex] ?? line.options[0];
      const otherOpts = line.options.filter((_, idx) => idx !== line.correctIndex);
      const { options, correctIndex } = makeDistinctOptions(
        correctOpt,
        otherOpts,
        rng
      );
      pushUniqueQuestion({
        id: `wk_listen_${objectiveQuestions.length + 1}`,
        type: "listening_tts_mcq",
        promptEn: line.questionEn,
        promptAr: line.questionAr || "استمع إلى المقطع ثم اختر الإجابة الصحيحة.",
        recordingTrackId: line.sourceId,
        options,
        correctIndex,
        explanationEn: line.explanationEn || correctOpt,
        explanationAr: line.explanationAr || line.translationAr,
        targetChunks: line.targetChunks,
      });
    } else {
      const { options, correctIndex } = makeDistinctOptions(
        line.audioText,
        FALLBACK_DIST_BANK,
        rng
      );
      pushUniqueQuestion({
        id: `wk_listen_${objectiveQuestions.length + 1}`,
        type: "listening_tts_mcq",
        promptEn: "Listen carefully to the speaker. Which statement matches what you heard?",
        promptAr: "استمع جيداً للمتحدث واختر الجملة المطابقة لما سمعته:",
        audioText: line.audioText,
        options,
        correctIndex,
        explanationEn: `Spoken audio: "${line.audioText}"`,
        explanationAr: line.translationAr,
        targetChunks: line.targetChunks,
      });
    }
  }

  // Pad deterministically from grounded pools if user only completed 1 item
  let safetyCounter = 0;
  const fallbackGroundings = [
    ...scope.vocabWords.map((v) => ({
      promptKey: v.word,
      meaning: v.meaning,
      meaningAr: v.meaningAr || v.meaning,
      audioText: v.example,
    })),
    ...scope.chunks.map((c) => ({
      promptKey: c.chunk,
      meaning: c.meaningEn,
      meaningAr: c.meaningAr,
      audioText: c.example,
    })),
  ];

  const readingSentenceGroundings = scope.readingExcerpts.flatMap((re) => {
    const sentences = re.excerpt
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 25);
    const pool = sentences.length > 0 ? sentences : [re.excerpt.trim()].filter(Boolean);
    return pool.map((sentence) => ({
      titleEn: re.titleEn,
      titleAr: re.titleAr,
      excerpt: re.excerpt,
      sentence,
    }));
  });

  while (
    objectiveQuestions.length < WEEKLY_EXAM_LIMITS.minQuestions &&
    safetyCounter < 20
  ) {
    const item =
      fallbackGroundings.length > 0
        ? fallbackGroundings[safetyCounter % fallbackGroundings.length]
        : null;
    const readingItem =
      !item && readingSentenceGroundings.length > 0
        ? readingSentenceGroundings[safetyCounter % readingSentenceGroundings.length]
        : null;
    safetyCounter += 1;

    if (item && safetyCounter % 2 === 1) {
      const { options, correctIndex } = makeDistinctOptions(
        item.audioText,
        FALLBACK_DIST_BANK,
        rng
      );
      pushUniqueQuestion({
        id: `wk_listen_pad_${objectiveQuestions.length + 1}`,
        type: "listening_tts_mcq",
        promptEn: `Listen to the sentence using "${item.promptKey}" and identify the exact statement heard (${safetyCounter}):`,
        promptAr: `استمع إلى الجملة المستخدم فيها "${item.promptKey}" واختر ما سمعته بدقة (${safetyCounter}):`,
        audioText: item.audioText,
        options,
        correctIndex,
        explanationEn: `Audio transcript: "${item.audioText}"`,
        explanationAr: item.meaningAr,
        targetChunks: [item.promptKey],
      });
    } else if (item) {
      const { options, correctIndex } = makeDistinctOptions(
        item.meaning,
        meaningPool,
        rng
      );
      pushUniqueQuestion({
        id: `wk_vocab_pad_${objectiveQuestions.length + 1}`,
        type: "vocab_mcq",
        promptEn: `Confirm the meaning of "${item.promptKey}" (#${safetyCounter}):`,
        promptAr: `تأكيد معنى التعبير "${item.promptKey}" (#${safetyCounter}):`,
        options,
        correctIndex,
        explanationEn: `"${item.promptKey}" means: ${item.meaning}`,
        explanationAr: item.meaningAr,
        targetChunks: [item.promptKey],
      });
    } else if (readingItem && safetyCounter % 2 === 1) {
      const { options, correctIndex } = makeDistinctOptions(
        readingItem.sentence,
        FALLBACK_DIST_BANK,
        rng
      );
      pushUniqueQuestion({
        id: `wk_read_listen_pad_${objectiveQuestions.length + 1}`,
        type: "listening_tts_mcq",
        promptEn: `Listen to an excerpt from "${readingItem.titleEn}" and select the matching statement (${safetyCounter}):`,
        promptAr: `استمع لمقتطف من "${readingItem.titleAr}" واختر الجملة المطابقة (${safetyCounter}):`,
        audioText: readingItem.sentence,
        options,
        correctIndex,
        explanationEn: `From "${readingItem.titleEn}": "${readingItem.sentence}"`,
        explanationAr: `جملة من نص "${readingItem.titleAr}".`,
        targetChunks: [readingItem.titleEn],
      });
    } else if (readingItem) {
      const { options, correctIndex } = makeDistinctOptions(
        readingItem.sentence,
        FALLBACK_DIST_BANK,
        rng
      );
      pushUniqueQuestion({
        id: `wk_read_comp_pad_${objectiveQuestions.length + 1}`,
        type: "reading_comp_mcq",
        promptEn: `Review the reading excerpt from "${readingItem.titleEn}" (#${safetyCounter}) and pick the accurate sentence:`,
        promptAr: `راجع الفقرة من "${readingItem.titleAr}" (#${safetyCounter}) واختر الجملة الصحيحة:`,
        passage: readingItem.excerpt,
        options,
        correctIndex,
        explanationEn: `Grounded directly in "${readingItem.titleEn}": ${readingItem.sentence}`,
        explanationAr: `مستخرج مباشرة من "${readingItem.titleAr}".`,
        targetChunks: [readingItem.titleEn],
      });
    } else {
      const meta = scope.items[(safetyCounter - 1) % Math.max(1, scope.items.length)];
      const fallbackText =
        meta?.titleEn || `Level ${scope.cefrLevel} English study milestone`;
      const targetTopic = meta?.titleEn || "Reading Comprehension";
      const { options, correctIndex } = makeDistinctOptions(
        fallbackText,
        FALLBACK_DIST_BANK,
        rng
      );
      pushUniqueQuestion({
        id: `wk_core_pad_${objectiveQuestions.length + 1}`,
        type: "listening_tts_mcq",
        promptEn: `Listen and select the matching study focus (#${safetyCounter}):`,
        promptAr: `استمع واختر محور التدريب المطابق (#${safetyCounter}):`,
        audioText: `In this lesson we practiced ${fallbackText}.`,
        options,
        correctIndex,
        explanationEn: `The speaker referenced "${fallbackText}".`,
        explanationAr: `أشار المتحدث إلى "${meta?.titleAr || fallbackText}".`,
        targetChunks: [targetTopic],
      });
    }
  }

  // Cap objective questions cleanly at targetQuestions (<= 12)
  const finalObjective = objectiveQuestions.slice(
    0,
    WEEKLY_EXAM_LIMITS.targetQuestions
  );

  const listening = objectiveQuestions.find(q => q.type === "listening_tts_mcq");
  if (listening && !finalObjective.includes(listening)) {
    finalObjective[finalObjective.length - 1] = listening;
  }

  // Build 1..2 applied_writing tasks grounded in chunks/vocab
  const chunkCandidates = [
    ...scope.chunks.map((c) => ({ chunk: c.chunk, example: c.example })),
    ...scope.vocabWords.map((v) => ({ chunk: v.word, example: v.example })),
  ];
  const primaryChunks = chunkCandidates
    .slice(0, 2)
    .map((c) => c.chunk)
    .filter(Boolean);
  const writingTargets =
    primaryChunks.length > 0 ? primaryChunks : [FALLBACK_WRITING_CHUNKS[0]];

  const writingTasks: WeeklyWritingTask[] = [
    {
      id: "wt_1",
      type: "applied_writing",
      promptEn: `Write 1–2 clear, natural English sentences using at least one of these expressions: ${writingTargets
        .map((c) => `"${c}"`)
        .join(", ")}.`,
      promptAr: `اكتب جملة أو جملتين إنجليزيتين واضحتين توظف فيهما واحداً على الأقل من: ${writingTargets
        .map((c) => `"${c}"`)
        .join("، ")}.`,
      targetChunks: writingTargets,
      modelExample:
        chunkCandidates[0]?.example ||
        `I try to ${writingTargets[0]} during my English practice every day.`,
    },
  ];

  if (chunkCandidates.length >= 4) {
    const secondaryTargets = chunkCandidates
      .slice(2, 4)
      .map((c) => c.chunk)
      .filter(Boolean);
    if (secondaryTargets.length > 0) {
      writingTasks.push({
        id: "wt_2",
        type: "applied_writing",
        promptEn: `Write a practical real-life sentence demonstrating "${secondaryTargets[0]}" in context.`,
        promptAr: `اكتب جملة عملية من واقع الحياة توضح استخدام "${secondaryTargets[0]}" في السياق.`,
        targetChunks: secondaryTargets,
        modelExample:
          chunkCandidates[2]?.example ||
          `Using "${secondaryTargets[0]}" makes my English sound much more natural.`,
      });
    }
  }

  return {
    objectiveQuestions: finalObjective,
    writingTasks,
  };
}

export const weeklyExamPaperSchema = z.object({
  objectiveQuestions: z
    .array(
      z.object({
        id: z.string().min(1),
        type: z.enum([
          "vocab_mcq",
          "chunk_dialogue_mcq",
          "reading_comp_mcq",
          "listening_tts_mcq",
        ]),
        promptEn: z.string().trim().min(5),
        promptAr: z.string().trim().min(3),
        passage: z.string().optional(),
        audioText: z.string().optional(),
        options: z.tuple([
          z.string().trim().min(1),
          z.string().trim().min(1),
          z.string().trim().min(1),
          z.string().trim().min(1),
        ]),
        correctIndex: z.number().int().min(0).max(3),
        explanationEn: z.string().trim().min(1),
        explanationAr: z.string().trim().min(1),
        targetChunks: z.array(z.string().trim().min(1)).default([]),
      })
    )
    .min(WEEKLY_EXAM_LIMITS.minQuestions)
    .max(WEEKLY_EXAM_LIMITS.maxQuestions),
  writingTasks: z
    .array(
      z.object({
        id: z.string().min(1),
        type: z.literal("applied_writing"),
        promptEn: z.string().trim().min(5),
        promptAr: z.string().trim().min(3),
        targetChunks: z.array(z.string().trim().min(1)).min(1),
        modelExample: z.string().trim().min(3),
      })
    )
    .min(1)
    .max(2),
});

// Only resolve a recording from a server-selected course ID. Never accept media URLs from generated content.
function weeklyAudio(q: WeeklyObjectiveQuestion) {
  if (q.type !== "listening_tts_mcq") return {};
  const track = q.recordingTrackId && LISTENING_TRACKS.find(t => t.id === q.recordingTrackId);
  if (!track) return { audioText: q.audioText };
  return {
    recording: {
      id: track.id,
      title: track.titleEn,
      audioUrl: track.audioUrl,
      durationSec: track.durationSec,
      speakers: track.speakers,
      cues: track.segments.map(({ speaker, startSec, endSec }) => ({ speaker, startSec, endSec })),
    },
  };
}

export function stripWeeklyExamAnswers(
  paper: WeeklyExamPaper
): ClientWeeklyExamPaper {
  return {
    objectiveQuestions: paper.objectiveQuestions.map((q) => ({
      id: q.id,
      type: q.type,
      promptEn: q.promptEn,
      promptAr: q.promptAr,
      ...(q.passage !== undefined ? { passage: q.passage } : {}),
      ...weeklyAudio(q),
      options: [...q.options] as [string, string, string, string],
      targetChunks: [...q.targetChunks],
    })),
    writingTasks: paper.writingTasks.map((t) => ({
      ...t,
      targetChunks: [...t.targetChunks],
    })),
  };
}

export function evaluateWeeklyWritingHeuristic(
  task: WeeklyWritingTask,
  userAnswer: string
): WeeklyWritingEvaluation {
  const clean = userAnswer.trim();
  if (!clean) {
    return {
      taskId: task.id,
      promptEn: task.promptEn,
      promptAr: task.promptAr,
      targetChunks: task.targetChunks,
      userAnswer: "",
      score: 0,
      passed: false,
      feedbackEn:
        "No answer was submitted for this writing prompt. Try forming a complete sentence using the target expression.",
      feedbackAr:
        "لم يتم كتابة إجابة لهذا السؤال. جرّب تكوين جملة كاملة توظف التعبير المطلوب.",
      modelExample: task.modelExample,
    };
  }

  const words = clean.split(/\s+/).filter(Boolean);
  const normalizedInput = normalizeSpellingAnswer(clean);
  const usedTarget =
    task.targetChunks.length === 0 ||
    task.targetChunks.some((chunk) => {
      const normalizedChunk = normalizeSpellingAnswer(chunk);
      return (
        normalizedChunk.length > 0 && normalizedInput.includes(normalizedChunk)
      );
    });

  const hasPunctuation = /[.!?]$/.test(clean);
  const hasCapitalStart = /^[A-Z]/.test(clean);

  // Too short (< 5 words) -> must remain < 60 & passed: false
  if (words.length < 5) {
    const score = Math.min(48, words.length * 10 + (usedTarget ? 10 : 0));
    return {
      taskId: task.id,
      promptEn: task.promptEn,
      promptAr: task.promptAr,
      targetChunks: task.targetChunks,
      userAnswer: clean,
      score,
      passed: false,
      feedbackEn:
        "Your response is too short (under 5 words). Expand it into a complete natural sentence with clear context.",
      feedbackAr:
        "إجابتك قصيرة جداً (أقل من 5 كلمات). وسّعها إلى جملة كاملة ذات معنى وسياق واضح.",
      modelExample: task.modelExample,
    };
  }

  // Missing target chunk despite sufficient length -> must remain < 60 & passed: false
  if (!usedTarget) {
    const score = Math.min(54, 32 + Math.min(12, words.length) + (hasPunctuation ? 10 : 0));
    return {
      taskId: task.id,
      promptEn: task.promptEn,
      promptAr: task.promptAr,
      targetChunks: task.targetChunks,
      userAnswer: clean,
      score,
      passed: false,
      feedbackEn: `Write a complete sentence that directly uses at least one required expression (${task.targetChunks.join(", ")}).`,
      feedbackAr: `احرص على توظيف أحد التعبيرات المطلوبة مباشرة داخل الجملة (${task.targetChunks.join("، ")}).`,
      modelExample: task.modelExample,
    };
  }

  let score = 68;
  score += Math.min(15, Math.max(0, words.length - 5) * 2);
  if (hasPunctuation) score += 10;
  if (hasCapitalStart) score += 7;
  score = Math.min(98, Math.max(60, Math.round(score)));

  return {
    taskId: task.id,
    promptEn: task.promptEn,
    promptAr: task.promptAr,
    targetChunks: task.targetChunks,
    userAnswer: clean,
    score,
    passed: score >= 60,
    feedbackEn: hasPunctuation
      ? "Great job applying the target expression inside a complete, well-punctuated sentence."
      : "Good use of the target expression! Remember to end complete sentences with proper punctuation.",
    feedbackAr: hasPunctuation
      ? "أحسنت في توظيف التعبير المطلوب داخل جملة واضحة وسليمة الترقيم."
      : "توظيف ممتاز للتعبير المطلوب! تذكّر إنهاء الجملة بعلامة الترقيم المناسبة.",
    modelExample: task.modelExample,
  };
}

export async function evaluateWeeklyWritingWithAi(
  writingTasks: readonly WeeklyWritingTask[],
  responses: Record<string, string>,
  cefrLevel: string,
  userId: string
): Promise<WeeklyWritingEvaluation[]> {
  const heuristicResults = writingTasks.map((task) =>
    evaluateWeeklyWritingHeuristic(task, responses[task.id] ?? "")
  );

  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const hasNonEmpty = writingTasks.some(
    (task) => (responses[task.id] ?? "").trim().length >= 5
  );
  if (!hasAnyLlmProviderConfigured() || !hasNonEmpty || writingTasks.length === 0) {
    return heuristicResults;
  }

  if (await takeBudget("exam", userId) !== "allowed") return heuristicResults;

  try {
    const prompt = `You are a supportive English Writing Coach evaluating ${writingTasks.length} applied sentence task(s) at CEFR ${cefrLevel}.
Tasks and learner answers:
${JSON.stringify(
  writingTasks.map((t) => ({
    taskId: t.id,
    targetChunks: t.targetChunks,
    promptEn: t.promptEn,
    userAnswer: (responses[t.id] ?? "").slice(0, 600),
    modelExample: t.modelExample,
  }))
)}

Return strictly raw JSON:
{
  "evaluations": [
    {
      "taskId": "wt_1",
      "score": 85,
      "passed": true,
      "feedbackEn": "...",
      "feedbackAr": "...",
      "modelExample": "..."
    }
  ]
}`;

    const aiResponse = await generateContentWithFallback(
      apiKey,
      getGeminiModelForTask("smart"),
      prompt,
      {
        responseMimeType: "application/json",
        tier: "smart",
        abortSignal: AbortSignal.timeout(WEEKLY_EXAM_LIMITS.aiTimeoutMs),
      }
    );

    const parsedJson = extractJsonFromText(aiResponse.text ?? "") as {
      evaluations?: Array<Record<string, unknown>>;
    } | null;

    if (!parsedJson || !Array.isArray(parsedJson.evaluations)) {
      return heuristicResults;
    }

    const byId = new Map<string, Record<string, unknown>>();
    for (const item of parsedJson.evaluations) {
      if (item && typeof item === "object" && typeof item.taskId === "string") {
        byId.set(item.taskId, item);
      }
    }

    return writingTasks.map((task, idx) => {
      const fb = heuristicResults[idx]!;
      const rawAnswer = (responses[task.id] ?? "").trim();
      if (!rawAnswer) return fb;

      const aiItem = byId.get(task.id);
      if (!aiItem) return fb;

      const rawScore = Number(aiItem.score);
      const score = Number.isFinite(rawScore)
        ? Math.max(0, Math.min(100, Math.round(rawScore)))
        : fb.score;

      return {
        taskId: task.id,
        promptEn: task.promptEn,
        promptAr: task.promptAr,
        targetChunks: task.targetChunks,
        userAnswer: rawAnswer,
        score,
        passed:
          typeof aiItem.passed === "boolean" ? aiItem.passed : score >= 60,
        feedbackEn:
          typeof aiItem.feedbackEn === "string" && aiItem.feedbackEn.trim()
            ? aiItem.feedbackEn.trim().slice(0, 350)
            : fb.feedbackEn,
        feedbackAr:
          typeof aiItem.feedbackAr === "string" && aiItem.feedbackAr.trim()
            ? aiItem.feedbackAr.trim().slice(0, 350)
            : fb.feedbackAr,
        modelExample:
          typeof aiItem.modelExample === "string" && aiItem.modelExample.trim()
            ? aiItem.modelExample.trim().slice(0, 260)
            : task.modelExample,
      };
    });
  } catch {
    return heuristicResults;
  }
}

export function buildWeeklyFallbackExaminerReport({
  cefrLevel,
  overallScore,
  sectionScores,
  missedChunks,
}: {
  cefrLevel: string;
  overallScore: number;
  sectionScores: WeeklyExamResultData["sectionScores"];
  missedChunks: readonly WeeklyMissedChunkItem[];
}): ComprehensiveExaminerReport {
  const sections = [
    { key: "vocab", en: "Vocabulary", ar: "المفردات", score: sectionScores.vocab },
    {
      key: "shadowing",
      en: "Dialogue & Shadowing",
      ar: "الشادوينج والتعابير",
      score: sectionScores.shadowing,
    },
    { key: "reading", en: "Reading", ar: "القراءة", score: sectionScores.reading },
    {
      key: "listening",
      en: "Listening",
      ar: "الاستماع",
      score: sectionScores.listening,
    },
    { key: "writing", en: "Applied Writing", ar: "الكتابة التطبيقية", score: sectionScores.writing },
  ];

  const sortedDesc = [...sections].sort((a, b) => b.score - a.score);
  const strongest = sortedDesc[0]!;
  const weakest = sortedDesc[sortedDesc.length - 1]!;

  return {
    overallSummaryEn: `You completed your weekly ${cefrLevel} check-up with an overall score of ${overallScore}%. Your strongest skill this week was ${strongest.en} (${strongest.score}%), while ${weakest.en} (${weakest.score}%) is your top growth opportunity.`,
    overallSummaryAr: `أتممت اختبارك الأسبوعي لمستوى ${cefrLevel} بدرجة إجمالية ${overallScore}%. أبرز نقاط قوتك هذا الأسبوع كانت في ${strongest.ar} (${strongest.score}%)، بينما تمثل مهارة ${weakest.ar} (${weakest.score}%) فرصتك الأهم للتحسن.`,
    strengthsEn: [
      `${strongest.en} (${strongest.score}%) reflects strong retention from your completed lessons.`,
      overallScore >= 85
        ? "Excellent overall mastery across your weekly study milestones."
        : "Consistent completion across multiple learning modes.",
    ],
    strengthsAr: [
      `أداؤك في ${strongest.ar} (${strongest.score}%) يعكس تثبيتاً قوياً للدروس التي أتممتها.`,
      overallScore >= 85
        ? "إتقان ممتاز عبر منجزاتك الأسبوعية هذا الأسبوع."
        : "استمرارية رائعة عبر مهارات المنهج المختلفة.",
    ],
    weaknessesEn: [
      `${weakest.en} (${weakest.score}%) would benefit from quick targeted review.`,
      missedChunks.length > 0
        ? `Save the ${missedChunks.length} missed chunk(s) below into your FSRS deck to lock them in.`
        : "Keep practicing longer applied sentences using newly learned idioms.",
    ],
    weaknessesAr: [
      `تحتاج مهارة ${weakest.ar} (${weakest.score}%) إلى مراجعة مركزة سريعة.`,
      missedChunks.length > 0
        ? `احفظ التعابير الفائتة (${missedChunks.length}) في بطاقات المراجعة لتثبيتها بـ FSRS.`
        : "واصل التدرب على توظيف التعبيرات الجديدة في جمل أطول.",
    ],
    actionPlanEn: [
      "Complete your daily due FSRS flashcards cleanly before unlocking new units.",
      missedChunks.length > 0
        ? 'Click "Add All Missed Chunks" below and practice them in Study -> Writing mode.'
        : "Finish 2–3 new lessons across Listening, Shadowing, and Reading before next week's exam.",
    ],
    actionPlanAr: [
      "أنجز بطاقات المراجعة اليومية المستحقة في FSRS بانتظام.",
      missedChunks.length > 0
        ? 'اضغط على "إضافة كل التعابير الفائتة" بالأسفل وراجعها في وضع الكتابة.'
        : "أتمّ 2–3 دروس جديدة بين الاستماع والشادوينج والقراءة قبل الاختبار القادم.",
    ],
  };
}
