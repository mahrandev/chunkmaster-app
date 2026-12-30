export const activities = [
  "review",
  "vocabulary",
  "listening",
  "reading",
  "shadowing",
  "speaking",
  "podcast",
  "career",
  "tests",
] as const;
export type Activity = (typeof activities)[number];

export const legacyActivities = [...activities, "writing"] as const;
export type LegacyActivity = (typeof legacyActivities)[number];

export const catalog: Record<
  Activity,
  { href: string; en: string; ar: string }
> = {
  review: {
    href: "/study",
    en: "Smart Review (FSRS)",
    ar: "المراجعة الذكية (FSRS)",
  },
  vocabulary: {
    href: "/vocabulary",
    en: "Vocabulary Course",
    ar: "كورس المفردات",
  },
  listening: {
    href: "/listening",
    en: "Guided Listening",
    ar: "كورس الاستماع الموجّه",
  },
  reading: {
    href: "/reading",
    en: "Immersive Reading",
    ar: "كورس القراءة",
  },
  shadowing: {
    href: "/practice/shadowing",
    en: "Shadowing Studio",
    ar: "كورس الشادوينج",
  },
  speaking: {
    href: "/speaking",
    en: "Speaking Club",
    ar: "نادي المحادثة",
  },
  podcast: {
    href: "/podcasts",
    en: "Podcasts",
    ar: "البودكاست",
  },
  career: {
    href: "/journey",
    en: "Career Tracks",
    ar: "المسارات المهنية",
  },
  tests: {
    href: "/tests",
    en: "Weekly Exam & Tests",
    ar: "الاختبارات والاختبار الأسبوعي",
  },
};

export const legacyCatalog: Record<
  LegacyActivity,
  { href?: string; en: string; ar: string }
> = {
  ...catalog,
  writing: { en: "Writing", ar: "الكتابة" },
};
