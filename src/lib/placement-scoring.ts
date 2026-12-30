import type {
  CefrLevel,
  PlacementMcqQuestion,
  PlacementTestForm,
} from "@/data/placement-test";

export const PLACEMENT_COOLDOWN_DAYS = 30;
export const PLACEMENT_COOLDOWN_MS = PLACEMENT_COOLDOWN_DAYS * 24 * 60 * 60 * 1000;

export const CEFR_WEIGHTS: Record<CefrLevel, number> = {
  A1: 1,
  A2: 1.5,
  B1: 2,
  B2: 2.5,
};

export interface CooldownStatus {
  canTakeTest: boolean;
  lastAttemptAt: string | null;
  nextAvailableAt: string | null;
  daysRemaining: number;
  hoursRemaining: number;
}

export type PlacementCooldownStatus = CooldownStatus;

export function computeCooldownStatus(
  lastAttemptAt: Date | string | null | undefined,
  cooldownDays: number,
  now = new Date()
): CooldownStatus {
  if (!lastAttemptAt) {
    return {
      canTakeTest: true,
      lastAttemptAt: null,
      nextAvailableAt: null,
      daysRemaining: 0,
      hoursRemaining: 0,
    };
  }

  const lastDate =
    lastAttemptAt instanceof Date ? lastAttemptAt : new Date(lastAttemptAt);
  if (Number.isNaN(lastDate.getTime())) {
    return {
      canTakeTest: true,
      lastAttemptAt: null,
      nextAvailableAt: null,
      daysRemaining: 0,
      hoursRemaining: 0,
    };
  }

  const cooldownMs = Math.max(1, cooldownDays) * 24 * 60 * 60 * 1000;
  const elapsedMs = now.getTime() - lastDate.getTime();
  if (elapsedMs >= cooldownMs) {
    return {
      canTakeTest: true,
      lastAttemptAt: lastDate.toISOString(),
      nextAvailableAt: null,
      daysRemaining: 0,
      hoursRemaining: 0,
    };
  }

  const remainingMs = cooldownMs - Math.max(0, elapsedMs);
  const nextAvailableDate = new Date(lastDate.getTime() + cooldownMs);
  const daysRemaining = Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
  const hoursRemaining = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));

  return {
    canTakeTest: false,
    lastAttemptAt: lastDate.toISOString(),
    nextAvailableAt: nextAvailableDate.toISOString(),
    daysRemaining,
    hoursRemaining,
  };
}

export function getPlacementCooldownStatus(
  lastAttemptAt: Date | string | null | undefined,
  now = new Date()
): PlacementCooldownStatus {
  return computeCooldownStatus(lastAttemptAt, PLACEMENT_COOLDOWN_DAYS, now);
}

function scoreMcqBucket(
  questions: readonly PlacementMcqQuestion[],
  answers: Record<string, number>
): { score: number; correctCount: number; totalCount: number } {
  if (questions.length === 0) {
    return { score: 0, correctCount: 0, totalCount: 0 };
  }

  let totalWeight = 0;
  let earnedWeight = 0;
  let correctCount = 0;

  for (const q of questions) {
    const weight = CEFR_WEIGHTS[q.cefr] ?? 1;
    totalWeight += weight;
    const picked = answers[q.id];
    if (typeof picked === "number" && picked === q.correctIndex) {
      earnedWeight += weight;
      correctCount += 1;
    }
  }

  const score = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
  return {
    score,
    correctCount,
    totalCount: questions.length,
  };
}

export interface PlacementSubmittedAnswers {
  grammar: Record<string, number>;
  reading: Record<string, number>;
  listening: Record<string, number>;
}

export interface PlacementQuestionReview {
  id: string;
  section: "grammar" | "reading" | "listening";
  cefr: CefrLevel;
  promptEn: string;
  options: string[];
  selectedIndex: number | null; // null when unanswered or -1
  correctIndex: number;
  isCorrect: boolean;
  passageTitle?: string;
}

function sanitizeAnswerBucket(
  rawBucket: unknown,
  validIds: ReadonlySet<string>
): Record<string, number> {
  if (!rawBucket || typeof rawBucket !== "object" || Array.isArray(rawBucket)) {
    return {};
  }

  const sanitized: Record<string, number> = {};
  for (const [key, value] of Object.entries(rawBucket)) {
    if (!validIds.has(key)) continue;
    if (
      typeof value !== "number" ||
      !Number.isInteger(value) ||
      value < -1 ||
      value > 3
    ) {
      continue;
    }
    sanitized[key] = value;
  }

  return sanitized;
}

/**
 * Sanitizes raw submitted answer maps strictly against valid question IDs in the
 * given placement form and integer choices in `[-1, 3]`.
 */
export function sanitizeSubmittedAnswers(
  raw: unknown,
  form: PlacementTestForm
): PlacementSubmittedAnswers {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { grammar: {}, reading: {}, listening: {} };
  }

  const rawObj = raw as Record<string, unknown>;
  const grammarIds = new Set(form.grammarVocab.map((q) => q.id));
  const readingIds = new Set(
    form.reading.flatMap((p) => p.questions.map((q) => q.id))
  );
  const listeningIds = new Set(
    form.listening.flatMap((c) => c.questions.map((q) => q.id))
  );

  return {
    grammar: sanitizeAnswerBucket(rawObj.grammar, grammarIds),
    reading: sanitizeAnswerBucket(rawObj.reading, readingIds),
    listening: sanitizeAnswerBucket(rawObj.listening, listeningIds),
  };
}

function toQuestionReview(
  question: PlacementMcqQuestion,
  section: PlacementQuestionReview["section"],
  bucket: Record<string, number>,
  passageTitle?: string
): PlacementQuestionReview {
  const rawPick = Object.prototype.hasOwnProperty.call(bucket, question.id)
    ? bucket[question.id]
    : undefined;
  const selectedIndex =
    typeof rawPick === "number" &&
    Number.isInteger(rawPick) &&
    rawPick >= 0 &&
    rawPick < question.options.length
      ? rawPick
      : null;
  const isCorrect =
    selectedIndex !== null && selectedIndex === question.correctIndex;

  return {
    id: question.id,
    section,
    cefr: question.cefr,
    promptEn: question.prompt,
    options: [...question.options],
    selectedIndex,
    correctIndex: question.correctIndex,
    isCorrect,
    ...(passageTitle ? { passageTitle } : {}),
  };
}

/**
 * Builds the ordered objective question review list (`grammar`, then `reading`,
 * then `listening`) for a placement form and sanitized user answers.
 */
export function buildPlacementQuestionReviews(
  form: PlacementTestForm,
  answers: PlacementSubmittedAnswers
): PlacementQuestionReview[] {
  const grammarReviews = form.grammarVocab.map((q) =>
    toQuestionReview(q, "grammar", answers.grammar)
  );
  const readingReviews = form.reading.flatMap((passage) =>
    passage.questions.map((q) =>
      toQuestionReview(q, "reading", answers.reading, passage.title)
    )
  );
  const listeningReviews = form.listening.flatMap((clip) =>
    clip.questions.map((q) =>
      toQuestionReview(q, "listening", answers.listening, clip.title)
    )
  );

  return [...grammarReviews, ...readingReviews, ...listeningReviews];
}

export interface ObjectiveGradingResult {
  grammarVocabScore: number;
  readingScore: number;
  listeningScore: number;
  grammarCorrect: number;
  grammarTotal: number;
  readingCorrect: number;
  readingTotal: number;
  listeningCorrect: number;
  listeningTotal: number;
}

export function gradeObjectiveSections(
  form: PlacementTestForm,
  answers: {
    grammarAnswers: Record<string, number>;
    readingAnswers: Record<string, number>;
    listeningAnswers: Record<string, number>;
  }
): ObjectiveGradingResult {
  const gv = scoreMcqBucket(form.grammarVocab, answers.grammarAnswers);

  const allReadingQuestions = form.reading.flatMap((p) => p.questions);
  const rd = scoreMcqBucket(allReadingQuestions, answers.readingAnswers);

  const allListeningQuestions = form.listening.flatMap((clip) => clip.questions);
  const ls = scoreMcqBucket(allListeningQuestions, answers.listeningAnswers);

  return {
    grammarVocabScore: gv.score,
    readingScore: rd.score,
    listeningScore: ls.score,
    grammarCorrect: gv.correctCount,
    grammarTotal: gv.totalCount,
    readingCorrect: rd.correctCount,
    readingTotal: rd.totalCount,
    listeningCorrect: ls.correctCount,
    listeningTotal: ls.totalCount,
  };
}

export interface WritingEvaluationResult {
  task1Score: number;
  task2Score: number;
  overallWritingScore: number;
  strengthEn: string;
  strengthAr: string;
  improveEn: string;
  improveAr: string;
  usedFallback?: boolean;
}

function scoreSingleHeuristicResponse(text: string, targetWords: number): number {
  const clean = text.trim();
  if (!clean) return 0;

  const words = clean.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  if (wordCount < 5) return Math.min(20, wordCount * 4);

  const lengthRatio = Math.min(1, wordCount / Math.max(20, targetWords));
  const lengthPts = lengthRatio * 45;

  const normalizedWords = words.map((w) => w.toLowerCase().replace(/[^a-z']/g, "")).filter(Boolean);
  const uniqueRatio = normalizedWords.length > 0 ? new Set(normalizedWords).size / normalizedWords.length : 0;
  const advancedWords = normalizedWords.filter((w) => w.length >= 7).length;
  const lexicalPts = Math.min(30, uniqueRatio * 20 + Math.min(10, advancedWords * 1.5));

  const hasSentencePunctuation = /[.!?]/.test(clean) ? 12 : 4;
  const hasMultipleSentences = (clean.match(/[.!?]+/g) || []).length >= 2 ? 13 : 5;
  const structurePts = hasSentencePunctuation + hasMultipleSentences;

  return Math.max(0, Math.min(100, Math.round(lengthPts + lexicalPts + structurePts)));
}

export function evaluateWritingHeuristicFallback(
  responses: Record<string, string>,
  taskIds: [string, string] = ["w1", "w2"]
): WritingEvaluationResult {
  const r1 = responses[taskIds[0]] ?? "";
  const r2 = responses[taskIds[1]] ?? "";
  const task1Score = scoreSingleHeuristicResponse(r1, 45);
  const task2Score = scoreSingleHeuristicResponse(r2, 95);
  const overallWritingScore = Math.round((task1Score * 0.4) + (task2Score * 0.6));

  return {
    task1Score,
    task2Score,
    overallWritingScore,
    strengthEn:
      "You completed the written prompts with structured ideas and measurable vocabulary range.",
    strengthAr:
      "أتممت مهام الكتابة بأفكار واضحة وتنوع جيد في المفردات.",
    improveEn:
      "AI examiner grading was temporarily busy, so an automated rubric was applied. Aim to support arguments with linking words and varied complex sentences.",
    improveAr:
      "كان مصحح الذكاء الاصطناعي مشغولاً مؤقتاً لذا تم تطبيق تقييم تلقائي. احرص على ربط الجمل بأدوات ربط واضحة وتنويع التراكيب.",
    usedFallback: true,
  };
}

export interface CefrPlacementDecision {
  overallScore: number;
  cefrLevel: CefrLevel;
  cappedReason: string | null;
  recommendedTrack: {
    code: string;
    labelEn: string;
    labelAr: string;
  };
}

function getRecommendedTrackForLevel(level: CefrLevel): CefrPlacementDecision["recommendedTrack"] {
  switch (level) {
    case "A1":
      return {
        code: "4000_Book_1",
        labelEn: "Core Essential Vocabulary — Book 1 (A1 Foundations)",
        labelAr: "الكتاب الأول (الكلمات الأساسية) — الأساسيات A1",
      };
    case "A2":
      return {
        code: "4000_Book_2",
        labelEn: "Core Essential Vocabulary — Book 2 (Elementary A2)",
        labelAr: "الكتاب الثاني (الكلمات الأساسية) — المرحلة التأسيسية A2",
      };
    case "B1":
      return {
        code: "B1",
        labelEn: "CEFR B1 Track & Pre-Intermediate Books",
        labelAr: "مسار B1 والكتب دون المتوسطة",
      };
    case "B2":
      return {
        code: "B2",
        labelEn: "CEFR B2 Track & Specialized Tracks (Business / Legal)",
        labelAr: "مسار B2 والمسارات المتخصصة (الأعمال والقانون)",
      };
  }
}

export function computePlacementCefrLevel(scores: {
  grammarVocab: number;
  reading: number;
  listening: number;
  writing: number;
}): CefrPlacementDecision {
  const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const gv = clamp(scores.grammarVocab);
  const rd = clamp(scores.reading);
  const ls = clamp(scores.listening);
  const wr = clamp(scores.writing);

  const overallScore = Math.round((gv + rd + ls + wr) / 4);

  let level: CefrLevel;
  if (overallScore >= 68) level = "B2";
  else if (overallScore >= 50) level = "B1";
  else if (overallScore >= 32) level = "A2";
  else level = "A1";

  let cappedReason: string | null = null;

  if (level === "B2" && (wr < 50 || ls < 45)) {
    level = "B1";
    cappedReason =
      cappedReason ||
      "To confirm B2 proficiency, Writing (50%+) and Listening (45%+) must meet upper-intermediate benchmarks.";
  }

  if (level === "B1" && wr < 30) {
    level = "A2";
    cappedReason =
      cappedReason ||
      "Active Writing score was below 30%, so your placement was set to A2 to strengthen sentence production.";
  }

  return {
    overallScore,
    cefrLevel: level,
    cappedReason,
    recommendedTrack: getRecommendedTrackForLevel(level),
  };
}

export interface ExaminerWritingCorrection {
  original: string;
  corrected: string;
  reasonEn: string;
  reasonAr: string;
}

export interface ComprehensiveExaminerReport {
  overallSummaryEn: string;
  overallSummaryAr: string;
  strengthsEn: string[];
  strengthsAr: string[];
  weaknessesEn: string[];
  weaknessesAr: string[];
  actionPlanEn: string[];
  actionPlanAr: string[];
  writingCorrections?: ExaminerWritingCorrection[];
}

export function buildPlacementFallbackReport(
  scores: {
    grammarVocab: number;
    reading: number;
    listening: number;
    writing: number;
  },
  cefrLevel: CefrLevel
): ComprehensiveExaminerReport {
  const skills: {
    key: keyof typeof scores;
    en: string;
    ar: string;
    score: number;
    tipEn: string;
    tipAr: string;
  }[] = [
    {
      key: "grammarVocab",
      en: "Grammar & Vocabulary",
      ar: "القواعد والمفردات",
      score: scores.grammarVocab,
      tipEn: "Review core verb tenses and high-frequency chunks with daily FSRS spaced repetition.",
      tipAr: "راجع الأزمنة الأساسية والتعبيرات الشائعة يومياً عبر نظام البطاقات المتباعدة.",
    },
    {
      key: "reading",
      en: "Reading Comprehension",
      ar: "فهم المقروء",
      score: scores.reading,
      tipEn: "Read 1 graded chapter or short story daily in /reading and save unfamiliar chunks.",
      tipAr: "اقرأ فصلاً أو قصة يومياً في قسم القراءة واحفظ العبارات الجديدة مباشرة.",
    },
    {
      key: "listening",
      en: "Listening",
      ar: "الاستماع",
      score: scores.listening,
      tipEn: "Practice 30-second scenes in /practice/shadowing with Subtitles Off first.",
      tipAr: "تدرّب في مشاهد الـ Shadowing بدون ترجمة أولاً لتدريب أذنك على الإيقاع الطبيعي.",
    },
    {
      key: "writing",
      en: "Writing",
      ar: "الكتابة",
      score: scores.writing,
      tipEn: "Practice Writing mode in Study sessions and write short daily responses with linking words.",
      tipAr: "استخدم وضع الكتابة في الدراسة واكتب فقرات قصيرة باستخدام أدوات الربط.",
    },
  ];

  const sortedDesc = [...skills].sort((a, b) => b.score - a.score);
  const strongest = skills.filter((s) => s.score >= 70);
  const weakest = skills.filter((s) => s.score < 70);

  const strengthsEn =
    strongest.length > 0
      ? strongest.map((s) => `Strong command of ${s.en} (${s.score}%).`)
      : [`Solid foundational potential shown best in ${sortedDesc[0].en} (${sortedDesc[0].score}%).`];

  const strengthsAr =
    strongest.length > 0
      ? strongest.map((s) => `أداء قوي في مهارة ${s.ar} بنسبة (${s.score}%).`)
      : [`بداية مشجعة برزت بشكل أكبر في ${sortedDesc[0].ar} (${sortedDesc[0].score}%).`];

  const targetWeak = weakest.length > 0 ? weakest : [sortedDesc[sortedDesc.length - 1]];
  const weaknessesEn = targetWeak.map((s) =>
    s.score < 70
      ? `${s.en} (${s.score}%) needs targeted reinforcement to raise your overall ceiling.`
      : `Fine-tuning ${s.en} (${s.score}%) will push you smoothly toward the next CEFR band.`
  );
  const weaknessesAr = targetWeak.map((s) =>
    s.score < 70
      ? `تحتاج مهارة ${s.ar} (${s.score}%) إلى تركيز وتدريب إضافي لرفع مستواك العام.`
      : `صقل مهارة ${s.ar} (${s.score}%) سيساعدك على الانتقال بثقة للمستوى الأعلى.`
  );

  const actionPlanEn = targetWeak.slice(0, 3).map((s) => s.tipEn);
  const actionPlanAr = targetWeak.slice(0, 3).map((s) => s.tipAr);

  return {
    overallSummaryEn: `Your verified baseline is CEFR ${cefrLevel}. Your strongest area is ${sortedDesc[0].en} (${sortedDesc[0].score}%), while prioritizing ${sortedDesc[sortedDesc.length - 1].en} (${sortedDesc[sortedDesc.length - 1].score}%) will unlock balanced fluency over the next 30 days.`,
    overallSummaryAr: `مستواك المعتمد حالياً هو ${cefrLevel}. أقوى مهاراتك هي ${sortedDesc[0].ar} (${sortedDesc[0].score}%)، والتركيز على ${sortedDesc[sortedDesc.length - 1].ar} (${sortedDesc[sortedDesc.length - 1].score}%) سيحقق لك تقدماً ملموساً خلال الـ 30 يوماً القادمة.`,
    strengthsEn,
    strengthsAr,
    weaknessesEn,
    weaknessesAr,
    actionPlanEn,
    actionPlanAr,
  };
}

export function normalizeComprehensiveReport(
  raw: Record<string, unknown> | null | undefined,
  fallback: ComprehensiveExaminerReport,
  includeWritingCorrections = false
): ComprehensiveExaminerReport {
  if (!raw || typeof raw !== "object") {
    return fallback;
  }

  const pickStr = (val: unknown, fb: string, maxLen = 700): string =>
    typeof val === "string" && val.trim().length > 8 ? val.trim().slice(0, maxLen) : fb;

  const pickArr = (val: unknown, fb: string[]): string[] => {
    if (!Array.isArray(val)) return fb;
    const cleaned = val
      .filter((item): item is string => typeof item === "string" && item.trim().length > 4)
      .map((item) => item.trim().slice(0, 300))
      .slice(0, 4);
    return cleaned.length > 0 ? cleaned : fb;
  };

  let writingCorrections: ExaminerWritingCorrection[] | undefined;
  if (includeWritingCorrections && Array.isArray(raw.writingCorrections)) {
    const parsedCorrections: ExaminerWritingCorrection[] = [];
    for (const entry of raw.writingCorrections.slice(0, 4)) {
      if (!entry || typeof entry !== "object") continue;
      const obj = entry as Record<string, unknown>;
      const original = typeof obj.original === "string" ? obj.original.trim().slice(0, 300) : "";
      const corrected = typeof obj.corrected === "string" ? obj.corrected.trim().slice(0, 300) : "";
      const reasonEn = typeof obj.reasonEn === "string" ? obj.reasonEn.trim().slice(0, 300) : "";
      const reasonAr = typeof obj.reasonAr === "string" ? obj.reasonAr.trim().slice(0, 300) : "";
      if (original && corrected && (reasonEn || reasonAr)) {
        parsedCorrections.push({
          original,
          corrected,
          reasonEn: reasonEn || "Improved grammar and naturalness.",
          reasonAr: reasonAr || "تحسين الصياغة والدقة اللغوية.",
        });
      }
    }
    if (parsedCorrections.length > 0) {
      writingCorrections = parsedCorrections;
    }
  }

  return {
    overallSummaryEn: pickStr(raw.overallSummaryEn, fallback.overallSummaryEn),
    overallSummaryAr: pickStr(raw.overallSummaryAr, fallback.overallSummaryAr),
    strengthsEn: pickArr(raw.strengthsEn, fallback.strengthsEn),
    strengthsAr: pickArr(raw.strengthsAr, fallback.strengthsAr),
    weaknessesEn: pickArr(raw.weaknessesEn, fallback.weaknessesEn),
    weaknessesAr: pickArr(raw.weaknessesAr, fallback.weaknessesAr),
    actionPlanEn: pickArr(raw.actionPlanEn, fallback.actionPlanEn),
    actionPlanAr: pickArr(raw.actionPlanAr, fallback.actionPlanAr),
    ...(writingCorrections ? { writingCorrections } : {}),
  };
}
