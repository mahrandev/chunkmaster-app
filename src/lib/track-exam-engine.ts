import { createHmac, timingSafeEqual } from "crypto";
import { maskChunkInText, normalizeSpellingAnswer } from "@/lib/study-utils";
import type { TrackExamMeta, TrackWordEntry } from "@/lib/track-exam-loader";
import {
  computeCooldownStatus,
  type ComprehensiveExaminerReport,
  type CooldownStatus,
} from "@/lib/placement-scoring";

export const TRACK_COOLDOWN_DAYS = 15;
export const TRACK_COOLDOWN_MS = TRACK_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;
export type TrackCooldownStatus = CooldownStatus;

export function getTrackCooldownStatus(
  lastAttemptAt: Date | string | null | undefined,
  now = new Date()
): TrackCooldownStatus {
  return computeCooldownStatus(lastAttemptAt, TRACK_COOLDOWN_DAYS, now);
}

export interface TrackContextQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  wordEntry: TrackWordEntry;
}

export interface TrackDefinitionQuestion {
  id: string;
  word: string;
  ipa: string;
  options: [string, string, string, string];
  correctIndex: number;
  wordEntry: TrackWordEntry;
}

export interface TrackListeningItem {
  id: string;
  audioText: string;
  exampleAudioText: string | null;
  maskedExample: string;
  wordType: string;
  expectedWord: string;
  wordEntry: TrackWordEntry;
}

export interface TrackSentenceTask {
  id: string;
  word: string;
  ipa: string;
  meaning: string;
  wordType: string;
  wordEntry: TrackWordEntry;
}

export interface GeneratedTrackExam {
  trackKey: string;
  testType: TrackExamMeta["testType"];
  seed: string;
  contextQuestions: TrackContextQuestion[];
  definitionQuestions: TrackDefinitionQuestion[];
  listeningItems: TrackListeningItem[];
  sentenceTasks: TrackSentenceTask[];
}

export interface ClientTrackExamPaper {
  trackKey: string;
  testType: TrackExamMeta["testType"];
  contextQuestions: {
    id: string;
    prompt: string;
    options: [string, string, string, string];
  }[];
  definitionQuestions: {
    id: string;
    word: string;
    ipa: string;
    options: [string, string, string, string];
  }[];
  listeningItems: {
    id: string;
    audioText: string;
    exampleAudioText: string | null;
    maskedExample: string;
    wordType: string;
  }[];
  sentenceTasks: {
    id: string;
    word: string;
    ipa: string;
    meaning: string;
    wordType: string;
  }[];
}

function hashSeedToUint32(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function createPrng(seed: string): () => number {
  let state = hashSeedToUint32(seed) || 1;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getTrackExamSigningSecret(): string {
  const configured =
    process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be configured in production");
  }
  return "dev-track-secret";
}

export function signTrackExamSeed(
  userId: string,
  trackKey: string,
  seed: string,
  secret: string
): string {
  return createHmac("sha256", secret)
    .update(`${userId}::${trackKey}::${seed}`)
    .digest("hex");
}

export function verifyTrackExamSignature(
  userId: string,
  trackKey: string,
  seed: string,
  signature: string,
  secret: string
): boolean {
  if (!signature || typeof signature !== "string") return false;
  const expected = signTrackExamSeed(userId, trackKey, seed, secret);
  if (signature.length !== expected.length) return false;
  try {
    return timingSafeEqual(
      Buffer.from(signature, "utf8"),
      Buffer.from(expected, "utf8")
    );
  } catch {
    return false;
  }
}

function pickDistractors(
  target: TrackWordEntry,
  pool: readonly TrackWordEntry[],
  rng: () => number,
  getKey: (item: TrackWordEntry) => string,
  count = 3
): TrackWordEntry[] {
  const targetKey = getKey(target).toLowerCase();
  const candidates = shuffleWithRng(pool, rng);
  const picked: TrackWordEntry[] = [];
  const seenKeys = new Set<string>([targetKey]);

  for (const candidate of candidates) {
    const candidateKey = getKey(candidate).toLowerCase();
    if (!candidateKey || seenKeys.has(candidateKey)) continue;
    seenKeys.add(candidateKey);
    picked.push(candidate);
    if (picked.length === count) break;
  }

  return picked;
}

export function generateTrackExam(
  meta: TrackExamMeta,
  pool: readonly TrackWordEntry[],
  seed: string
): GeneratedTrackExam {
  if (pool.length < 16) {
    throw new Error(`Track "${meta.trackKey}" pool too small (${pool.length} < 16)`);
  }

  const rng = createPrng(`${meta.trackKey}:${seed}`);

  // Prefer words whose example sentence cleanly masks the target word for Cloze/Listening
  const maskable = shuffleWithRng(
    pool.filter((entry) => maskChunkInText(entry.example, entry.word).includes("[ _____ ]")),
    rng
  );
  const maskableIds = new Set(maskable.map((w) => w.id));
  const nonMaskable = shuffleWithRng(
    pool.filter((entry) => !maskableIds.has(entry.id)),
    rng
  );
  const prioritized = [...maskable, ...nonMaskable];

  const selected = prioritized.slice(0, 16);
  const contextWords = selected.slice(0, 5);
  const definitionWords = selected.slice(5, 10);
  const listeningWords = selected.slice(10, 13);
  const sentenceWords = selected.slice(13, 16);

  const contextQuestions: TrackContextQuestion[] = contextWords.map((entry, idx) => {
    const distractors = pickDistractors(entry, pool, rng, (w) => w.word, 3);
    const allChoices = shuffleWithRng([entry, ...distractors], rng);
    const options = allChoices.map((c) => c.word) as [string, string, string, string];
    const correctIndex = allChoices.findIndex((c) => c.id === entry.id);

    const maskedPrompt = maskChunkInText(entry.example, entry.word);
    const safePrompt = maskedPrompt.includes("[ _____ ]")
      ? maskedPrompt
      : `${maskedPrompt} ([ _____ ])`;

    return {
      id: `ctx_${idx + 1}_${entry.id}`,
      prompt: safePrompt,
      options,
      correctIndex,
      wordEntry: entry,
    };
  });

  const definitionQuestions: TrackDefinitionQuestion[] = definitionWords.map((entry, idx) => {
    const distractors = pickDistractors(
      entry,
      pool,
      rng,
      (w) => maskChunkInText(w.meaning, w.word),
      3
    );
    const allChoices = shuffleWithRng([entry, ...distractors], rng);
    const options = allChoices.map((c) =>
      maskChunkInText(c.meaning, c.word)
    ) as [string, string, string, string];
    const correctIndex = allChoices.findIndex((c) => c.id === entry.id);

    return {
      id: `def_${idx + 1}_${entry.id}`,
      word: entry.word,
      ipa: entry.ipa,
      options,
      correctIndex,
      wordEntry: entry,
    };
  });

  const listeningItems: TrackListeningItem[] = listeningWords.map((entry, idx) => {
    const maskedExample = maskChunkInText(entry.example, entry.word);
    return {
      id: `lsn_${idx + 1}_${entry.id}`,
      audioText: entry.word,
      exampleAudioText: entry.example.length <= 420 ? entry.example : null,
      maskedExample,
      wordType: entry.wordType,
      expectedWord: entry.word,
      wordEntry: entry,
    };
  });

  const sentenceTasks: TrackSentenceTask[] = sentenceWords.map((entry, idx) => ({
    id: `snt_${idx + 1}_${entry.id}`,
    word: entry.word,
    ipa: entry.ipa,
    meaning: entry.meaning,
    wordType: entry.wordType,
    wordEntry: entry,
  }));

  return {
    trackKey: meta.trackKey,
    testType: meta.testType,
    seed,
    contextQuestions,
    definitionQuestions,
    listeningItems,
    sentenceTasks,
  };
}

export function stripTrackExamAnswers(exam: GeneratedTrackExam): ClientTrackExamPaper {
  return {
    trackKey: exam.trackKey,
    testType: exam.testType,
    contextQuestions: exam.contextQuestions.map(({ id, prompt, options }) => ({
      id,
      prompt,
      options,
    })),
    definitionQuestions: exam.definitionQuestions.map(({ id, word, ipa, options }) => ({
      id,
      word,
      ipa,
      options,
    })),
    listeningItems: exam.listeningItems.map(
      ({ id, audioText, exampleAudioText, maskedExample, wordType }) => ({
        id,
        audioText,
        exampleAudioText,
        maskedExample,
        wordType,
      })
    ),
    sentenceTasks: exam.sentenceTasks.map(({ id, word, ipa, meaning, wordType }) => ({
      id,
      word,
      ipa,
      meaning,
      wordType,
    })),
  };
}

export interface TrackObjectiveGradingResult {
  contextScore: number;
  definitionScore: number;
  listeningScore: number;
  contextCorrect: number;
  contextTotal: number;
  definitionCorrect: number;
  definitionTotal: number;
  listeningCorrect: number;
  listeningTotal: number;
  missedWordEntries: TrackWordEntry[];
}

export function gradeTrackObjectiveSections(
  exam: GeneratedTrackExam,
  answers: {
    contextAnswers: Record<string, number>;
    definitionAnswers: Record<string, number>;
    listeningAnswers: Record<string, string>;
  }
): TrackObjectiveGradingResult {
  const missedMap = new Map<string, TrackWordEntry>();

  let contextCorrect = 0;
  for (const q of exam.contextQuestions) {
    if (answers.contextAnswers[q.id] === q.correctIndex) {
      contextCorrect += 1;
    } else {
      missedMap.set(q.wordEntry.word.toLowerCase(), q.wordEntry);
    }
  }

  let definitionCorrect = 0;
  for (const q of exam.definitionQuestions) {
    if (answers.definitionAnswers[q.id] === q.correctIndex) {
      definitionCorrect += 1;
    } else {
      missedMap.set(q.wordEntry.word.toLowerCase(), q.wordEntry);
    }
  }

  let listeningCorrect = 0;
  for (const item of exam.listeningItems) {
    const attemptNorm = normalizeSpellingAnswer(answers.listeningAnswers[item.id] || "");
    const expectedNorm = normalizeSpellingAnswer(item.expectedWord);
    if (attemptNorm && attemptNorm === expectedNorm) {
      listeningCorrect += 1;
    } else {
      missedMap.set(item.wordEntry.word.toLowerCase(), item.wordEntry);
    }
  }

  const pct = (ok: number, total: number) => (total > 0 ? Math.round((ok / total) * 100) : 0);

  return {
    contextScore: pct(contextCorrect, exam.contextQuestions.length),
    definitionScore: pct(definitionCorrect, exam.definitionQuestions.length),
    listeningScore: pct(listeningCorrect, exam.listeningItems.length),
    contextCorrect,
    contextTotal: exam.contextQuestions.length,
    definitionCorrect,
    definitionTotal: exam.definitionQuestions.length,
    listeningCorrect,
    listeningTotal: exam.listeningItems.length,
    missedWordEntries: Array.from(missedMap.values()),
  };
}

export interface SentenceEvaluationItem {
  taskId: string;
  word: string;
  userSentence: string;
  score: number;
  passed: boolean;
  feedbackEn: string;
  feedbackAr: string;
  improvedSentence: string;
}

export interface TrackSentencesEvaluationResult {
  sentenceScore: number;
  evaluations: SentenceEvaluationItem[];
  usedFallback: boolean;
}

function containsTargetWordOrStem(sentence: string, targetWord: string): boolean {
  const lowerSentence = sentence.toLowerCase();
  const trimmedTarget = targetWord.trim().toLowerCase();
  if (!trimmedTarget) return false;
  if (lowerSentence.includes(trimmedTarget)) return true;

  const words = trimmedTarget.split(/\s+/).filter(Boolean);
  if (words.length === 1 && words[0].length >= 4) {
    const stem = words[0].slice(0, -1);
    return lowerSentence.includes(stem);
  }
  return false;
}

export function evaluateTrackSentencesHeuristicFallback(
  tasks: readonly TrackSentenceTask[],
  responses: Record<string, string>
): TrackSentencesEvaluationResult {
  const evaluations: SentenceEvaluationItem[] = tasks.map((task) => {
    const raw = (responses[task.id] || "").trim();
    const words = raw.split(/\s+/).filter(Boolean);
    const hasWord = containsTargetWordOrStem(raw, task.word);

    let score = 0;
    if (words.length >= 4 && hasWord) {
      const lengthBonus = Math.min(20, Math.max(0, words.length - 4) * 5);
      const punctuationBonus = /[.!?]$/.test(raw) ? 10 : 0;
      score = Math.min(100, 65 + lengthBonus + punctuationBonus);
    } else if (words.length >= 4) {
      score = 30;
    } else if (raw.length > 0) {
      score = 15;
    }

    const passed = score >= 60;

    return {
      taskId: task.id,
      word: task.word,
      userSentence: raw,
      score,
      passed,
      feedbackEn: passed
        ? `Good practical sentence incorporating "${task.word}" naturally.`
        : hasWord
        ? `Try writing a fuller complete sentence using "${task.word}".`
        : `Your sentence needs to include "${task.word}" accurately in context.`,
      feedbackAr: passed
        ? `جملة جيدة تستخدم "${task.word}" بشكل واضح في السياق.`
        : hasWord
        ? `حاول كتابة جملة مكتملة المعنى باستخدام "${task.word}".`
        : `تحتاج الجملة لاستخدام التعبير "${task.word}" بدقة في السياق.`,
      improvedSentence: task.wordEntry.example,
    };
  });

  const sentenceScore =
    evaluations.length > 0
      ? Math.round(evaluations.reduce((sum, e) => sum + e.score, 0) / evaluations.length)
      : 0;

  return {
    sentenceScore,
    evaluations,
    usedFallback: true,
  };
}

export function computeTrackExamOutcome(scores: {
  contextScore: number;
  definitionScore: number;
  listeningScore: number;
  sentenceScore: number;
}): { overallScore: number; passed: boolean; xpAwarded: number } {
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const overallScore = Math.round(
    clamp(scores.contextScore) * 0.3 +
      clamp(scores.definitionScore) * 0.25 +
      clamp(scores.listeningScore) * 0.2 +
      clamp(scores.sentenceScore) * 0.25
  );
  const passed = overallScore >= 75;
  return {
    overallScore,
    passed,
    xpAwarded: passed ? 30 : 10,
  };
}

export function buildTrackFallbackReport(
  meta: { titleEn: string; titleAr: string },
  scores: {
    context: number;
    definition: number;
    listening: number;
    sentences: number;
  },
  missedCount: number
): ComprehensiveExaminerReport {
  const rows = [
    {
      en: "Context Cloze",
      ar: "إكمال الجمل في السياق",
      score: scores.context,
      tipEn: "Study chunks inside full example sentences rather than isolated translations.",
      tipAr: "راجع الكلمات داخل جملها الأصلية لترسيخ التوظيف الصحيح في السياق.",
    },
    {
      en: "Meaning Match",
      ar: "مطابقة المعنى",
      score: scores.definition,
      tipEn: "Use Reverse Recall (Meaning -> Word) during your FSRS sessions.",
      tipAr: "استخدم وضع التذكر العكسي (المعنى ← الكلمة) أثناء جلسات الدراسة.",
    },
    {
      en: "Listening & Spelling",
      ar: "الاستماع والإملاء",
      score: scores.listening,
      tipEn: "Practice Spelling mode in Study and slow down Gemini voice at 0.78x for tricky words.",
      tipAr: "تدرّب بوضع الكتابة والإملاء في الدراسة واستمع للنطق ببطء للكلمات الصعبة.",
    },
    {
      en: "Sentence Writing",
      ar: "كتابة الجمل",
      score: scores.sentences,
      tipEn: "Write 1 original sentence whenever unlocking new words in this track.",
      tipAr: "اكتب جملة قصيرة من تعبيرك لكل كلمة جديدة تفتحها في هذا المسار.",
    },
  ];

  const sortedDesc = [...rows].sort((a, b) => b.score - a.score);
  const strong = rows.filter((r) => r.score >= 75);
  const weak = rows.filter((r) => r.score < 75);

  const strengthsEn =
    strong.length > 0
      ? strong.map((r) => `Strong accuracy in ${r.en} (${r.score}%).`)
      : [`Best relative focus in ${sortedDesc[0].en} (${sortedDesc[0].score}%).`];
  const strengthsAr =
    strong.length > 0
      ? strong.map((r) => `دقة ممتازة في قسم ${r.ar} (${r.score}%).`)
      : [`أفضل أداء نسبي كان في قسم ${sortedDesc[0].ar} (${sortedDesc[0].score}%).`];

  const targetWeak = weak.length > 0 ? weak : [sortedDesc[sortedDesc.length - 1]];
  const weaknessesEn = targetWeak.map((r) =>
    r.score < 75
      ? `${r.en} (${r.score}%) needs targeted review before your next attempt in 15 days.`
      : `Keep reinforcing ${r.en} (${r.score}%) to retain mastery long-term.`
  );
  const weaknessesAr = targetWeak.map((r) =>
    r.score < 75
      ? `قسم ${r.ar} (${r.score}%) يحتاج لمراجعة مركزة قبل المحاولة القادمة بعد 15 يوماً.`
      : `استمر في تثبيت قسم ${r.ar} (${r.score}%) للحفاظ على الإتقان.`
  );

  const actionPlanEn = [
    ...(missedCount > 0
      ? [`Add all ${missedCount} missed word(s) below into your FSRS deck for active recall.`]
      : []),
    ...targetWeak.slice(0, 2).map((r) => r.tipEn),
  ];

  const actionPlanAr = [
    ...(missedCount > 0
      ? [`أضف الكلمات الخاطئة (${missedCount}) لبطاقات المراجعة لتثبيتها قبل الامتحان القادم.`]
      : []),
    ...targetWeak.slice(0, 2).map((r) => r.tipAr),
  ];

  return {
    overallSummaryEn: `Comprehensive evaluation for ${meta.titleEn}: you excelled in ${sortedDesc[0].en} (${sortedDesc[0].score}%) and can gain the most progress by strengthening ${sortedDesc[sortedDesc.length - 1].en} (${sortedDesc[sortedDesc.length - 1].score}%).`,
    overallSummaryAr: `التقييم الشامل لاختبار «${meta.titleAr}»: تميزت في قسم ${sortedDesc[0].ar} (${sortedDesc[0].score}%)، وستحقق أكبر قفزة بتطوير ${sortedDesc[sortedDesc.length - 1].ar} (${sortedDesc[sortedDesc.length - 1].score}%).`,
    strengthsEn,
    strengthsAr,
    weaknessesEn,
    weaknessesAr,
    actionPlanEn,
    actionPlanAr,
  };
}
