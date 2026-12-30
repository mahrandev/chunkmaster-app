// CEFR Level definitions
export const CEFR_LEVELS = ["A1", "A2", "B1", "B2"] as const;
export type CEFRLevel = (typeof CEFR_LEVELS)[number];

export const CEFR_DESCRIPTIONS: Record<CEFRLevel, { title: string; titleAr: string; description: string; descriptionAr: string }> = {
  A1: {
    title: "Beginner",
    titleAr: "مبتدئ",
    description: "Master fundamental daily words. Perfect for laying a solid vocabulary foundation.",
    descriptionAr: "أتقن الكلمات اليومية الأساسية. مثالي لوضع أساس قوي للمفردات."
  },
  A2: {
    title: "Elementary",
    titleAr: "دون المتوسط",
    description: "Expand into expressions and essential details of everyday life and personal interests.",
    descriptionAr: "توسع في التعبيرات والتفاصيل الأساسية للحياة اليومية والاهتمامات الشخصية."
  },
  B1: {
    title: "Intermediate",
    titleAr: "متوسط",
    description: "Express opinions, follow detailed texts, and learn key vocabulary for work and travel.",
    descriptionAr: "عبر عن الآراء، وتابع النصوص المفصلة، وتعلم المفردات الأساسية للعمل والسفر."
  },
  B2: {
    title: "Upper Intermediate",
    titleAr: "فوق المتوسط",
    description: "Master complex concepts, technical terminology, and idioms for fluent discussions.",
    descriptionAr: "أتقن المفاهيم المعقدة، والمصطلحات الفنية، والاصطلاحات للمناقشات الطليقة."
  },
};

export const CEFR_WORD_COUNTS: Record<CEFRLevel, number> = {
  A1: 898,
  A2: 866,
  B1: 806,
  B2: 2720,
};

// CEFR words are loaded dynamically from the server (Free Dictionary API or offline presets)
// The full JOURNEY_WORDS list from the original words.js is imported as JSON for performance
// To use the full list, import the JSON directly:
// import journeyWords from "./journey-words.json"
//

