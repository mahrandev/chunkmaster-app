import { findSpecializedBook } from "@/data/specialized-books";
import { CEFR_DESCRIPTIONS, CEFR_WORD_COUNTS, type CEFRLevel } from "@/data/cefr-words";

export type JourneyBookNum = 1 | 2 | 3 | 4 | 5 | 6;
export type EssentialLevelCode = `4000_Book_${JourneyBookNum}`;

export interface EssentialBookMeta {
  num: JourneyBookNum;
  levelCode: EssentialLevelCode;
  titleEn: string;
  titleAr: string;
  subtitleEn: string;
  subtitleAr: string;
  gradientFrom: string;
  gradientTo: string;
  totalWords: number;
  badge: string;
}

export interface JourneyTrackMeta {
  levelCode: string;
  kind: "essential" | "specialized" | "cefr";
  title: string;
  subtitle: string;
  badge: string;
  gradientFrom: string;
  gradientTo: string;
  totalWords: number;
  primaryCategory: string;
  iconName?: string;
}

export const ESSENTIAL_BOOKS: readonly EssentialBookMeta[] = [
  {
    num: 1,
    levelCode: "4000_Book_1",
    titleEn: "Book 1",
    titleAr: "الكتاب ١",
    subtitleEn: "Beginner Essentials",
    subtitleAr: "أساسيات للمبتدئين",
    gradientFrom: "#059669",
    gradientTo: "#064e3b",
    totalWords: 600,
    badge: "3600 Series",
  },
  {
    num: 2,
    levelCode: "4000_Book_2",
    titleEn: "Book 2",
    titleAr: "الكتاب ٢",
    subtitleEn: "Elementary Phrases",
    subtitleAr: "عبارات ابتدائية",
    gradientFrom: "#d97706",
    gradientTo: "#78350f",
    totalWords: 600,
    badge: "3600 Series",
  },
  {
    num: 3,
    levelCode: "4000_Book_3",
    titleEn: "Book 3",
    titleAr: "الكتاب ٣",
    subtitleEn: "Pre-Intermediate Words",
    subtitleAr: "كلمات دون المتوسط",
    gradientFrom: "#2563eb",
    gradientTo: "#1e3a8a",
    totalWords: 600,
    badge: "3600 Series",
  },
  {
    num: 4,
    levelCode: "4000_Book_4",
    titleEn: "Book 4",
    titleAr: "الكتاب ٤",
    subtitleEn: "Intermediate Concepts",
    subtitleAr: "مفاهيم متوسطة",
    gradientFrom: "#0891b2",
    gradientTo: "#164e63",
    totalWords: 600,
    badge: "3600 Series",
  },
  {
    num: 5,
    levelCode: "4000_Book_5",
    titleEn: "Book 5",
    titleAr: "الكتاب ٥",
    subtitleEn: "Upper-Intermediate Vocab",
    subtitleAr: "مفردات فوق المتوسط",
    gradientFrom: "#db2777",
    gradientTo: "#831843",
    totalWords: 600,
    badge: "3600 Series",
  },
  {
    num: 6,
    levelCode: "4000_Book_6",
    titleEn: "Book 6",
    titleAr: "الكتاب ٦",
    subtitleEn: "Advanced Expressions",
    subtitleAr: "تعبيرات متقدمة",
    gradientFrom: "#ea580c",
    gradientTo: "#7c2d12",
    totalWords: 600,
    badge: "3600 Series",
  },
];

const SPECIALIZED_AR_LABELS: Record<string, { title: string; subtitle: string }> = {
  Tourism_Book: {
    title: "السياحة والسفر",
    subtitle: "المطارات، الفنادق، المعالم السياحية والمزيد",
  },
  Business_Book: {
    title: "الإنجليزية للأعمال",
    subtitle: "الاجتماعات، المفاوضات، المالية والتسويق",
  },
  Tech_Book: {
    title: "التكنولوجيا وتقنية المعلومات",
    subtitle: "البرمجيات، الأجهزة، الشبكات والذكاء الاصطناعي",
  },
  Medicine_Book: {
    title: "الطب والرعاية الصحية",
    subtitle: "التشريح، الأعراض، الإجراءات الطبية والرعاية",
  },
  Academic_Book: {
    title: "الإنجليزية الأكاديمية والبحثية",
    subtitle: "البحوث، التحليل، المناقشات والكتابة الأكاديمية",
  },
  Customer_Book: {
    title: "خدمة العملاء والضيافة",
    subtitle: "المساعدة، الرضا، التواصل والرعاية",
  },
  Legal_Book: {
    title: "اللغة الإنجليزية القانونية",
    subtitle: "العقود، التقاضي، الحقوق والمصطلحات",
  },
  Conversational_Book: {
    title: "التعبيرات والمصطلحات الحوارية",
    subtitle: "التعبيرات الاصطلاحية، العامية والحديث اليومي",
  },
};

function isCEFRCode(levelCode: string): levelCode is CEFRLevel {
  return Object.prototype.hasOwnProperty.call(CEFR_WORD_COUNTS, levelCode);
}

function findEssentialBook(levelCode: string): EssentialBookMeta | null {
  return ESSENTIAL_BOOKS.find((b) => b.levelCode === levelCode) ?? null;
}

export function isKnownJourneyLevel(levelCode: string): boolean {
  if (!levelCode || typeof levelCode !== "string") return false;
  if (findEssentialBook(levelCode)) return true;
  if (findSpecializedBook(levelCode)) return true;
  if (isCEFRCode(levelCode)) return true;
  return false;
}

export function getJourneyTotalWords(levelCode: string): number {
  const essential = findEssentialBook(levelCode);
  if (essential) return essential.totalWords;

  const specialized = findSpecializedBook(levelCode);
  if (specialized) return specialized.totalWords;

  if (isCEFRCode(levelCode)) {
    return CEFR_WORD_COUNTS[levelCode];
  }

  return 0;
}

export function getJourneyPrimaryCategory(levelCode: string): string | null {
  const essential = findEssentialBook(levelCode);
  if (essential) {
    return `Journey: 3600 Essential Words - Book ${essential.num}`;
  }

  const specialized = findSpecializedBook(levelCode);
  if (specialized && specialized.categoryName.startsWith("Journey: ")) {
    return specialized.categoryName;
  }

  if (isCEFRCode(levelCode)) {
    return `Journey: ${levelCode}`;
  }

  return null;
}

export function getJourneyCategoryNames(levelCode: string): string[] {
  const essential = findEssentialBook(levelCode);
  if (essential) {
    return [
      `Journey: 3600 Essential Words - Book ${essential.num}`,
      `Journey: 4000 Essential Words - Book ${essential.num}`,
      `Journey: Book ${essential.num}`,
    ];
  }

  const specialized = findSpecializedBook(levelCode);
  if (specialized && specialized.categoryName.startsWith("Journey: ")) {
    return [specialized.categoryName];
  }

  if (isCEFRCode(levelCode)) {
    return [`Journey: ${levelCode}`];
  }

  return [];
}

export function getJourneyTrackMeta(levelCode: string, isRTL: boolean): JourneyTrackMeta | null {
  const essential = findEssentialBook(levelCode);
  if (essential) {
    return {
      levelCode: essential.levelCode,
      kind: "essential",
      title: isRTL ? essential.titleAr : essential.titleEn,
      subtitle: isRTL ? essential.subtitleAr : essential.subtitleEn,
      badge: essential.badge,
      gradientFrom: essential.gradientFrom,
      gradientTo: essential.gradientTo,
      totalWords: essential.totalWords,
      primaryCategory: `Journey: 3600 Essential Words - Book ${essential.num}`,
    };
  }

  const specialized = findSpecializedBook(levelCode);
  if (specialized) {
    const arMeta = SPECIALIZED_AR_LABELS[specialized.levelCode];
    return {
      levelCode: specialized.levelCode,
      kind: "specialized",
      title: isRTL ? (arMeta?.title ?? specialized.titleAr ?? specialized.title) : specialized.title,
      subtitle: isRTL ? (arMeta?.subtitle ?? specialized.subtitle) : specialized.subtitle,
      badge: specialized.badge,
      gradientFrom: specialized.gradientFrom,
      gradientTo: specialized.gradientTo,
      totalWords: specialized.totalWords,
      primaryCategory: specialized.categoryName,
      iconName: specialized.iconName,
    };
  }

  if (isCEFRCode(levelCode)) {
    const cefrDesc = CEFR_DESCRIPTIONS[levelCode];
    return {
      levelCode,
      kind: "cefr",
      title: isRTL ? `المستوى ${levelCode}` : `CEFR ${levelCode}`,
      subtitle: isRTL ? cefrDesc.titleAr : cefrDesc.title,
      badge: "CEFR",
      gradientFrom: "#2563eb",
      gradientTo: "#172554",
      totalWords: CEFR_WORD_COUNTS[levelCode],
      primaryCategory: `Journey: ${levelCode}`,
    };
  }

  return null;
}

export { CEFR_WORD_COUNTS };
