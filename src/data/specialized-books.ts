import type { SpecializedBookConfig } from "@/types";

export const SPECIALIZED_BOOKS: SpecializedBookConfig[] = [
  {
    levelCode: "Tourism_Book",
    topicSlug: "tourism-travel",
    title: "Tourism & Travel",
    titleAr: "السياحة والسفر",
    subtitle: "Airport, Hotels, Sightseeing & more",
    description:
      "Master 200 essential English words, collocations, and travel chunks for airports, hotel check-ins, navigation, dining, and sightseeing.",
    descriptionAr:
      "أتقن 200 كلمة وتعبير إنجليزي أساسي للسفر والسياحة تشمل المطارات والفنادق والتنقل والمطاعم والمعالم السياحية.",
    categoryName: "Journey: Tourism & Travel",
    dataImport: () => import("@/data/tourism-words.json"),
    totalWords: 200,
    gradientFrom: "#d97706",
    gradientTo: "#78350f",
    badge: "SPECIALIZED",
    iconName: "Plane",
  },
  {
    levelCode: "Business_Book",
    topicSlug: "business-english",
    title: "Business English",
    titleAr: "إنجليزية الأعمال",
    subtitle: "Meetings, Negotiations, Finance & more",
    description:
      "Learn 200 high-impact Business English phrases and corporate vocabulary for meetings, negotiations, project management, finance, and leadership.",
    descriptionAr:
      "تعلّم 200 مصطلح وتعبير إنجليزي عملي في بيئة الأعمال والاجتماعات والمفاوضات والمالية وإدارة المشاريع.",
    categoryName: "Journey: Business English",
    dataImport: () => import("@/data/business-words.json"),
    totalWords: 200,
    gradientFrom: "#2563eb",
    gradientTo: "#1e3a8a",
    badge: "SPECIALIZED",
    iconName: "Briefcase",
  },
  {
    levelCode: "Tech_Book",
    topicSlug: "technology-it",
    title: "Technology & IT",
    titleAr: "التكنولوجيا وتقنية المعلومات",
    subtitle: "Software, Hardware, Networks & AI",
    description:
      "Build fluency across 200 software engineering, DevOps, cloud, cybersecurity, and artificial intelligence English terms and chunks.",
    descriptionAr:
      "طوّر حصيلتك في 200 مصطلح إنجليزي تقني للبرمجة والشبكات والأمن السيبراني والذكاء الاصطناعي.",
    categoryName: "Journey: Technology & IT",
    dataImport: () => import("@/data/tech-words.json"),
    totalWords: 200,
    gradientFrom: "#06b6d4",
    gradientTo: "#0f172a",
    badge: "SPECIALIZED",
    iconName: "Laptop",
  },
  {
    levelCode: "Medicine_Book",
    topicSlug: "medicine-healthcare",
    title: "Medicine & Healthcare",
    titleAr: "الطب والرعاية الصحية",
    subtitle: "Anatomy, Symptoms, Procedures & care",
    description:
      "Study 200 medical and healthcare English terms covering anatomy, symptoms, diagnoses, hospital procedures, and patient communication.",
    descriptionAr:
      "ادرس 200 مصطلح وتعبير طبي باللغة الإنجليزية يغطي التشريح والأعراض والتشخيص والإجراءات العلاجية والتواصل مع المرضى.",
    categoryName: "Journey: Medicine & Healthcare",
    dataImport: () => import("@/data/medicine-words.json"),
    totalWords: 200,
    gradientFrom: "#10b981",
    gradientTo: "#0f766e",
    badge: "SPECIALIZED",
    iconName: "HeartPulse",
  },
  {
    levelCode: "Academic_Book",
    topicSlug: "academic-english",
    title: "Academic English",
    titleAr: "الإنجليزية الأكاديمية",
    subtitle: "Research, analysis, arguments & writing",
    description:
      "Prepare for IELTS, TOEFL, and university research with 200 academic vocabulary chunks for methodology, evidence, critique, and scholarly writing.",
    descriptionAr:
      "استعد لاختبارات IELTS و TOEFL والبحث العلمي عبر 200 تعبير ومصطلح أكاديمي للتحليل والمنهجية والكتابة البحثية.",
    categoryName: "Journey: Academic English",
    dataImport: () => import("@/data/academic-words.json"),
    totalWords: 200,
    gradientFrom: "#0284c7",
    gradientTo: "#0c4a6e",
    badge: "SPECIALIZED",
    iconName: "GraduationCap",
  },
  {
    levelCode: "Customer_Book",
    topicSlug: "customer-service",
    title: "Customer Service & Hospitality",
    titleAr: "خدمة العملاء والضيافة",
    subtitle: "Assistance, satisfaction, communication & care",
    description:
      "Master 200 professional customer support, call center, and hospitality phrases for handling inquiries, de-escalation, and client care.",
    descriptionAr:
      "أتقن 200 عبارة ومصطلح احترافي لخدمة العملاء ومراكز الدعم والضيافة والتعامل اللبق مع الشكاوى والاستفسارات.",
    categoryName: "Journey: Customer Service & Hospitality",
    dataImport: () => import("@/data/customer-words.json"),
    totalWords: 200,
    gradientFrom: "#fda4af",
    gradientTo: "#9f1239",
    badge: "SPECIALIZED",
    iconName: "Heart",
  },
  {
    levelCode: "Legal_Book",
    topicSlug: "legal-english",
    title: "Legal English",
    titleAr: "الإنجليزية القانونية",
    subtitle: "Contracts, litigation, rights & terminology",
    description:
      "Learn 200 essential Legal English chunks for contracts, corporate law, litigation, courtroom proceedings, compliance, and client correspondence.",
    descriptionAr:
      "تعلّم 200 مصطلح وتعبير في الإنجليزية القانونية لصياغة العقود والتقاضي والمرافعات والامتثال القانوني ومراسلات الموكلين.",
    categoryName: "Journey: Legal English",
    dataImport: () => import("@/data/legal-words.json"),
    totalWords: 200,
    gradientFrom: "#4b5563",
    gradientTo: "#78350f",
    badge: "SPECIALIZED",
    iconName: "Scale",
  },
  {
    levelCode: "Conversational_Book",
    topicSlug: "conversational-idioms",
    title: "Conversational Chunks & Idioms",
    titleAr: "التعبيرات والمصطلحات اليومية",
    subtitle: "Idiomatic expressions, slang & daily speech",
    description:
      "Sound natural in everyday English with 200 high-frequency idioms, phrasal expressions, and conversational chunks used by native speakers.",
    descriptionAr:
      "تحدث بطلاقة طبيعية مع 200 تعبير اصطلاحي وعبارة محادثة يومية شائعة يستخدمها الناطقون بالإنجليزية.",
    categoryName: "Journey: Conversational Chunks & Idioms",
    dataImport: () => import("@/data/conversational-words.json"),
    totalWords: 200,
    gradientFrom: "#38bdf8",
    gradientTo: "#0369a1",
    badge: "SPECIALIZED",
    iconName: "MessageSquare",
  },
];

/** Lookup helpers — used across unlock, hook, and auto-unlocker */
export function findSpecializedBook(levelCode: string) {
  return SPECIALIZED_BOOKS.find((b) => b.levelCode === levelCode) ?? null;
}

export function findSpecializedBookBySlug(topicSlug: string) {
  return SPECIALIZED_BOOKS.find((b) => b.topicSlug === topicSlug) ?? null;
}

export function isSpecializedLevel(levelCode: string) {
  return SPECIALIZED_BOOKS.some((b) => b.levelCode === levelCode);
}
