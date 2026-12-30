/**
 * Achievement catalog (single source of truth).
 * Consumed by `prisma/seed-achievements.ts` (DB upsert on build) and by the UI
 * (`AchievementBadge`) to resolve tier, category and glyph from an achievement key.
 * Keep this file dependency-free: the seed script imports it via a relative path.
 */

export type AchievementTier = "bronze" | "silver" | "gold" | "diamond";

export type AchievementCategory =
  | "consistency"
  | "vocabulary"
  | "listening"
  | "shadowing"
  | "reading"
  | "mastery";

export type AchievementType =
  | "STREAK"
  | "VOCAB"
  | "DIFFICULT"
  | "REVIEWS"
  | "XP"
  | "VOCAB_UNIT"
  | "LISTENING"
  | "SHADOWING"
  | "READING"
  | "TEST"
  | "HIGH_SCORE"
  | "EXPLORER"
  | "INBOX_ZERO"
  | "PERFECT_SCORE"
  | "DAILY_CARDS"
  | "JOURNEY";

export interface AchievementDef {
  key: string;
  type: AchievementType;
  targetValue: number;
  tier: AchievementTier;
  category: AchievementCategory;
  icon: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  secret?: boolean;
  hintEn?: string;
  hintAr?: string;
}

type Row = [
  key: string,
  target: number,
  tier: AchievementTier,
  icon: string,
  nameEn: string,
  nameAr: string,
  descEn: string,
  descAr: string,
];

function group(type: AchievementType, category: AchievementCategory, rows: Row[]): AchievementDef[] {
  return rows.map(([key, targetValue, tier, icon, nameEn, nameAr, descriptionEn, descriptionAr]) => ({
    key,
    type,
    targetValue,
    tier,
    category,
    icon,
    nameEn,
    nameAr,
    descriptionEn,
    descriptionAr,
  }));
}

export const ACHIEVEMENT_CATALOG: AchievementDef[] = [
  ...group("STREAK", "consistency", [
    ["streak_3", 3, "bronze", "Flame", "First Spark", "الشرارة الأولى", "Study 3 days in a row", "ذاكر 3 أيام متتالية"],
    ["streak_7", 7, "bronze", "Flame", "Commitment Hero", "بطل الالتزام", "Maintain a 7-day study streak", "حافظ على Streak لمدة 7 أيام متتالية"],
    ["streak_14", 14, "silver", "Zap", "Two-Week Warrior", "محارب الأسبوعين", "Maintain a 14-day study streak", "حافظ على Streak لمدة 14 يوماً متتالية"],
    ["streak_30", 30, "gold", "Zap", "Commitment Master", "أسطورة الالتزام", "Maintain a 30-day study streak", "حافظ على Streak لمدة 30 يوماً متتالية"],
    ["streak_100", 100, "diamond", "Sparkles", "Unstoppable", "لا يُقهر", "Maintain a 100-day study streak", "حافظ على Streak لمدة 100 يوم متتالية"],
  ]),
  ...group("VOCAB", "vocabulary", [
    ["vocab_25", 25, "bronze", "BookOpen", "Word Collector", "جامع الكلمات", "Learn 25 words", "تعلّم 25 كلمة"],
    ["vocab_100", 100, "bronze", "BookOpen", "Vocabulary Builder", "بنّاء المفردات", "Learn 100 words", "تعلّم 100 كلمة"],
    ["vocab_250", 250, "silver", "BookMarked", "Word Hunter", "صائد الكلمات", "Learn 250 words", "تعلّم 250 كلمة"],
    ["vocab_500", 500, "gold", "Crown", "Vocabulary King", "ملك المفردات", "Learn 500 words", "تعلّم 500 كلمة"],
    ["vocab_1000", 1000, "gold", "Trophy", "Vocabulary Emperor", "إمبراطور المفردات", "Learn 1,000 words", "تعلّم 1000 كلمة"],
    ["vocab_2500", 2500, "diamond", "Gem", "Living Dictionary", "قاموس متحرك", "Learn 2,500 words", "تعلّم 2500 كلمة"],
  ]),
  ...group("VOCAB_UNIT", "vocabulary", [
    ["unit_1", 1, "bronze", "Layers", "First Unit", "الوحدة الأولى", "Complete 1 vocabulary unit", "أكمل وحدة كلمات واحدة"],
    ["unit_10", 10, "silver", "Layers", "Unit Climber", "متسلّق الوحدات", "Complete 10 vocabulary units", "أكمل 10 وحدات كلمات"],
    ["unit_50", 50, "gold", "Layers", "Unit Crusher", "سيّد الوحدات", "Complete 50 vocabulary units", "أكمل 50 وحدة كلمات"],
    ["unit_180", 180, "diamond", "GraduationCap", "Vocabulary Graduate", "خريج الكلمات", "Complete all 180 vocabulary units", "أكمل كل وحدات الكلمات الـ180"],
  ]),
  ...group("LISTENING", "listening", [
    ["listen_1", 1, "bronze", "Headphones", "First Listen", "أول استماع", "Complete 1 listening track", "أكمل مسار استماع واحد"],
    ["listen_10", 10, "silver", "Headphones", "Good Ear", "أذن حسّاسة", "Complete 10 listening tracks", "أكمل 10 مسارات استماع"],
    ["listen_30", 30, "gold", "Headphones", "Sharp Ear", "أذن ذهبية", "Complete 30 listening tracks", "أكمل 30 مسار استماع"],
    ["listen_72", 96, "diamond", "Headphones", "Master Listener", "سيّد الاستماع", "Complete all 96 listening tracks", "أكمل كل مسارات الاستماع الـ96"],
  ]),
  ...group("SHADOWING", "shadowing", [
    ["shadow_1", 1, "bronze", "Mic", "First Echo", "أول ترديد", "Complete 1 shadowing scene", "أكمل مشهد شادوينج واحد"],
    ["shadow_5", 5, "silver", "Mic", "Echo Artist", "فنان الترديد", "Complete 5 shadowing scenes", "أكمل 5 مشاهد شادوينج"],
    ["shadow_20", 20, "gold", "Film", "Scene Stealer", "نجم المشاهد", "Complete 20 shadowing scenes", "أكمل 20 مشهد شادوينج"],
    ["shadow_40", 60, "diamond", "Film", "Hollywood Voice", "صوت هوليوود", "Complete all 60 shadowing scenes", "أكمل كل مشاهد الشادوينج الـ60"],
  ]),
  ...group("READING", "reading", [
    ["read_1", 1, "bronze", "BookOpen", "First Page-Turner", "أول كتاب", "Finish 1 reading item", "أنهِ عملاً قرائياً واحداً"],
    ["read_3", 3, "silver", "BookMarked", "Bookworm", "دودة كتب", "Finish 3 reading items", "أنهِ 3 أعمال قرائية"],
    ["read_10", 10, "gold", "BookMarked", "Library Regular", "رفيق المكتبة", "Finish 10 reading items", "أنهِ 10 أعمال قرائية"],
    ["read_26", 34, "diamond", "Crown", "Grand Reader", "القارئ الأكبر", "Finish all 34 reading items", "أنهِ كل الأعمال القرائية الـ34"],
  ]),
  ...group("REVIEWS", "consistency", [
    ["reviews_100", 100, "bronze", "RotateCcw", "Warm-Up", "الإحماء", "Complete 100 card reviews", "أكمل 100 مراجعة بطاقة"],
    ["reviews_500", 500, "silver", "RotateCcw", "Review Rhythm", "إيقاع المراجعة", "Complete 500 card reviews", "أكمل 500 مراجعة بطاقة"],
    ["reviews_2000", 2000, "gold", "Brain", "Memory Machine", "آلة الذاكرة", "Complete 2,000 card reviews", "أكمل 2000 مراجعة بطاقة"],
    ["reviews_10000", 10000, "diamond", "Brain", "Review Legend", "أسطورة المراجعة", "Complete 10,000 card reviews", "أكمل 10000 مراجعة بطاقة"],
  ]),
  ...group("DIFFICULT", "mastery", [
    ["hard_10", 10, "bronze", "ShieldAlert", "Tough Start", "بداية قوية", "Master 10 hard cards", "أتقن 10 بطاقات صعبة"],
    ["hard_50", 50, "silver", "ShieldAlert", "Conqueror of Difficulties", "قاهر الصعاب", "Master 50 hard cards", "أتقن 50 بطاقة صعبة"],
    ["hard_150", 150, "gold", "Swords", "Boss Slayer", "قاتل الوحوش", "Master 150 hard cards", "أتقن 150 بطاقة صعبة"],
    ["hard_300", 300, "diamond", "Swords", "Unbreakable Mind", "عقل لا ينكسر", "Master 300 hard cards", "أتقن 300 بطاقة صعبة"],
  ]),
  ...group("XP", "mastery", [
    ["xp_500", 500, "bronze", "Star", "Rising Star", "نجم صاعد", "Earn 500 XP", "اكسب 500 نقطة خبرة"],
    ["xp_2500", 2500, "silver", "Star", "XP Collector", "جامع الخبرة", "Earn 2,500 XP", "اكسب 2500 نقطة خبرة"],
    ["xp_10000", 10000, "gold", "Medal", "XP Champion", "بطل الخبرة", "Earn 10,000 XP", "اكسب 10000 نقطة خبرة"],
    ["xp_50000", 50000, "diamond", "Medal", "XP Titan", "عملاق الخبرة", "Earn 50,000 XP", "اكسب 50000 نقطة خبرة"],
  ]),
  ...group("TEST", "mastery", [
    ["test_1", 1, "bronze", "ClipboardCheck", "Test Taker", "خوض الاختبار", "Take your first test", "خض أول اختبار لك"],
    ["test_5", 5, "silver", "ClipboardCheck", "Exam Regular", "منتظم الاختبارات", "Take 5 tests", "خض 5 اختبارات"],
    ["test_15", 15, "gold", "ClipboardCheck", "Exam Veteran", "محترف الاختبارات", "Take 15 tests", "خض 15 اختباراً"],
  ]),
  ...group("HIGH_SCORE", "mastery", [
    ["ace_1", 1, "silver", "Target", "Bullseye", "إصابة مباشرة", "Score 90%+ on a lesson or quiz", "احصل على 90%+ في درس أو اختبار"],
    ["ace_10", 10, "gold", "Target", "Sharpshooter", "قنّاص الدرجات", "Score 90%+ on 10 lessons or quizzes", "احصل على 90%+ في 10 دروس أو اختبارات"],
    ["ace_30", 30, "diamond", "Target", "Perfectionist", "المثالي", "Score 90%+ on 30 lessons or quizzes", "احصل على 90%+ في 30 درساً أو اختباراً"],
  ]),
  ...group("EXPLORER", "mastery", [
    ["explorer_4", 4, "gold", "Compass", "All-Rounder", "اللاعب الشامل", "Complete something in all 4 courses: Vocabulary, Listening, Shadowing, and Reading", "أنجز شيئاً في الكورسات الأربعة: الكلمات والاستماع والشادوينج والقراءة"],
  ]),
  {
    key: "secret_inbox_zero",
    type: "INBOX_ZERO",
    targetValue: 1,
    tier: "silver",
    category: "consistency",
    icon: "Sparkles",
    nameEn: "Inbox Zero",
    nameAr: "صندوق فاضي",
    descriptionEn: "Clear every due card (with at least 10 studied cards)",
    descriptionAr: "صفّر كل البطاقات المستحقة (مع 10 بطاقات مدروسة على الأقل)",
    secret: true,
    hintEn: "Leave nothing due for today...",
    hintAr: "لا تترك أي بطاقة مستحقة اليوم...",
  },
  {
    key: "secret_perfect_100",
    type: "PERFECT_SCORE",
    targetValue: 1,
    tier: "silver",
    category: "mastery",
    icon: "Target",
    nameEn: "Flawless 100%",
    nameAr: "الدرجة الكاملة",
    descriptionEn: "Score a perfect 100% on any lesson, quiz, or test",
    descriptionAr: "احصل على 100% كاملة في أي درس أو اختبار",
    secret: true,
    hintEn: "Not a single mistake allowed...",
    hintAr: "بدون ولا غلطة واحدة...",
  },
  {
    key: "secret_daily_50",
    type: "DAILY_CARDS",
    targetValue: 50,
    tier: "gold",
    category: "consistency",
    icon: "Flame",
    nameEn: "Study Marathon",
    nameAr: "ماراثون المذاكرة",
    descriptionEn: "Review 50 or more cards in a single day",
    descriptionAr: "راجع 50 بطاقة أو أكثر في يوم واحد",
    secret: true,
    hintEn: "Go all-in during one big study day...",
    hintAr: "جلسة مذاكرة طويلة في يوم واحد...",
  },
  {
    key: "secret_career_pioneer",
    type: "JOURNEY",
    targetValue: 1,
    tier: "bronze",
    category: "mastery",
    icon: "Compass",
    nameEn: "Pathfinder",
    nameAr: "مستكشف المسارات",
    descriptionEn: "Complete a Career Track unit or save career vocabulary",
    descriptionAr: "أكمل وحدة في المسارات المهنية أو احفظ مفردات مهنية",
    secret: true,
    hintEn: "Venture beyond the main courses...",
    hintAr: "جرّب طريقاً إضافياً خارج الكورسات الأساسية...",
  },
];

const CATALOG_BY_KEY = new Map(ACHIEVEMENT_CATALOG.map((a) => [a.key, a]));

export function getAchievementDef(key: string): AchievementDef | undefined {
  return CATALOG_BY_KEY.get(key);
}

export const ACHIEVEMENT_TIER_XP: Record<AchievementTier, number> = {
  bronze: 25,
  silver: 50,
  gold: 100,
  diamond: 250,
};

export function getAchievementXpReward(key: string): number {
  const tier = getAchievementDef(key)?.tier ?? "bronze";
  return ACHIEVEMENT_TIER_XP[tier];
}

export const ACHIEVEMENT_TIER_ORDER: AchievementTier[] = ["bronze", "silver", "gold", "diamond"];

export const ACHIEVEMENT_CATEGORY_ORDER: AchievementCategory[] = [
  "consistency",
  "vocabulary",
  "listening",
  "shadowing",
  "reading",
  "mastery",
];

export const ACHIEVEMENT_CATEGORY_LABELS: Record<AchievementCategory, { en: string; ar: string }> = {
  consistency: { en: "Consistency", ar: "الالتزام" },
  vocabulary: { en: "Vocabulary", ar: "الكلمات" },
  listening: { en: "Listening", ar: "الاستماع" },
  shadowing: { en: "Shadowing", ar: "الشادوينج" },
  reading: { en: "Reading", ar: "القراءة" },
  mastery: { en: "Mastery & Challenges", ar: "الإتقان والتحديات" },
};

export const ACHIEVEMENT_TIER_LABELS: Record<AchievementTier, { en: string; ar: string }> = {
  bronze: { en: "Bronze", ar: "برونزي" },
  silver: { en: "Silver", ar: "فضي" },
  gold: { en: "Gold", ar: "ذهبي" },
  diamond: { en: "Diamond", ar: "ماسي" },
};
