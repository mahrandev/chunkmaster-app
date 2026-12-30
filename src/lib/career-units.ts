import { findSpecializedBookBySlug } from "@/data/specialized-books";

export const CAREER_UNITS_PER_TRACK = 8;
export const CAREER_WORDS_PER_UNIT = 25;
export const CAREER_UNIT_ID_REGEX = /^career:([a-z0-9-]+):u([1-8])$/;

export interface CareerTopicLabel {
  en: string;
  ar: string;
}

export interface CareerTrackSummary {
  levelCode: string;
  topicSlug: string;
  title: string;
  titleAr: string;
  subtitle: string;
  subtitleAr: string;
  description: string;
  descriptionAr: string;
  categoryName: string;
  totalWords: number;
  unitCount: number;
  iconName: string;
  gradientFrom: string;
  gradientTo: string;
  sampleTopics: CareerTopicLabel[];
}

export interface CareerUnitSummary {
  unitId: string;
  trackSlug: string;
  unitNum: number;
  topicEn: string;
  topicAr: string;
  wordCount: number;
  previewWords: string[];
}

export interface CareerWordEntry {
  id: string;
  word: string;
  type: string;
  book: number;
  unit: number;
  index_in_unit: number;
  global_index: number;
  ipa: string;
  meaning_clean: string;
  meaning_ar?: string;
  meaningAr: string | null;
  example_clean: string;
  wordType: string;
  image: string;
  tags: string;
}

export interface CareerSearchResult {
  id: string;
  word: string;
  ipa: string;
  wordType: string;
  trackSlug: string;
  trackTitleEn: string;
  trackTitleAr: string;
  unitNum: number;
  topicEn: string;
  topicAr: string;
  meaningEn: string;
  meaningAr: string | null;
  example: string;
}

export const CAREER_TAG_LABELS: Record<string, CareerTopicLabel> = {
  // Tourism & Travel
  airport: { en: "Airport & Flights", ar: "المطار والرحلات" },
  hotel: { en: "Hotel & Check-In", ar: "الفندق وتسجيل الوصول" },
  booking: { en: "Bookings & Reservations", ar: "الحجوزات والترتيبات" },
  sightseeing: { en: "Sightseeing & Tours", ar: "المعالم والجولات" },
  dining: { en: "Dining & Restaurants", ar: "الطعام والمطاعم" },
  transport: { en: "Local Transport", ar: "المواصلات والتنقل" },
  shopping: { en: "Shopping & Souvenirs", ar: "التسوق والهدايا" },
  emergency: { en: "Emergencies", ar: "حالات الطوارئ" },

  // Business English
  meetings: { en: "Meetings & Agendas", ar: "الاجتماعات وجداول الأعمال" },
  negotiations: { en: "Negotiations & Deals", ar: "المفاوضات والصفقات" },
  finance: { en: "Finance & Budgeting", ar: "المالية والميزانية" },
  marketing: { en: "Marketing & Growth", ar: "التسويق والنمو" },
  leadership: { en: "Leadership & Management", ar: "القيادة والإدارة" },
  hr: { en: "HR & Recruiting", ar: "الموارد البشرية والتوظيف" },
  operations: { en: "Operations & Supply", ar: "العمليات والتشغيل" },
  strategy: { en: "Corporate Strategy", ar: "الاستراتيجية المؤسسية" },

  // Technology & IT
  development: { en: "Software Development", ar: "تطوير البرمجيات" },
  design: { en: "UI/UX & Product Design", ar: "التصميم وتجربة المستخدم" },
  data: { en: "Data & Analytics", ar: "البيانات والتحليلات" },
  security: { en: "Cybersecurity", ar: "الأمن السيبراني" },
  cloud: { en: "Cloud & DevOps", ar: "السحابة والـ DevOps" },
  hardware: { en: "Hardware & Systems", ar: "العتاد والأنظمة" },
  ai: { en: "AI & Machine Learning", ar: "الذكاء الاصطناعي" },
  agile: { en: "Agile & Sprints", ar: "الأجايل وإدارة الفرق" },

  // Medicine & Healthcare
  anatomy: { en: "Human Anatomy", ar: "التشريح البشري" },
  symptoms: { en: "Symptoms & Triage", ar: "الأعراض والفرز" },
  diagnosis: { en: "Diagnosis & Tests", ar: "التشخيص والفحوصات" },
  treatments: { en: "Treatments & Medication", ar: "العلاج والأدوية" },
  surgery: { en: "Surgery & Procedures", ar: "الجراحة والإجراءات" },
  care: { en: "Patient Care", ar: "رعاية المرضى" },
  admin: { en: "Hospital Administration", ar: "إدارة المستشفيات" },

  // Academic English
  research: { en: "Research & Methodology", ar: "البحث والمنهجية" },
  writing: { en: "Academic Writing", ar: "الكتابة الأكاديمية" },
  seminars: { en: "Seminars & Debates", ar: "الندوات والمناقشات" },
  logic: { en: "Logic & Arguments", ar: "المنطق والحجج" },
  university: { en: "University Life", ar: "الحياة الجامعية" },
  science: { en: "Science & Experiments", ar: "العلوم والتجارب" },
  discourse: { en: "Academic Discourse", ar: "الخطاب الأكاديمي" },
  institutions: { en: "Academic Institutions", ar: "المؤسسات الأكاديمية" },

  // Customer Service & Hospitality
  inquiries: { en: "Customer Inquiries", ar: "استفسارات العملاء" },
  hospitality: { en: "Guest Hospitality", ar: "الضيافة والاستقبال" },
  communication: { en: "Clear Communication", ar: "التواصل الفعّال" },
  services: { en: "Service Delivery", ar: "تقديم الخدمات" },
  leisure: { en: "Leisure & Concierge", ar: "الترفيه والكونسيرج" },
  feedback: { en: "Feedback & Reviews", ar: "التقييم والملاحظات" },

  // Legal English
  contracts: { en: "Contracts & Clauses", ar: "العقود والبنود" },
  ip: { en: "Intellectual Property", ar: "الملكية الفكرية" },
  litigation: { en: "Litigation & Courts", ar: "التقاضي والمحاكم" },
  compliance: { en: "Compliance & Regulation", ar: "الامتثال واللوائح" },
  property: { en: "Property & Real Estate", ar: "العقارات والملكية" },
  employment: { en: "Employment Law", ar: "قانون العمل" },
  corporate: { en: "Corporate Law", ar: "قانون الشركات" },
  international: { en: "International Law", ar: "القانون الدولي" },

  // Conversational Chunks & Idioms
  idioms: { en: "Everyday Idioms", ar: "التعبيرات الاصطلاحية" },
  fillers: { en: "Natural Fillers", ar: "عبارات الربط الطبيعية" },
  social: { en: "Socializing", ar: "التفاعل الاجتماعي" },
  agreement: { en: "Agreement & Disagreement", ar: "الموافقة والاختلاف" },
  emotions: { en: "Expressing Emotions", ar: "التعبير عن المشاعر" },
  opinions: { en: "Sharing Opinions", ar: "إبداء الرأي" },
  conversational: { en: "Casual Exchanges", ar: "الحوارات اليومية" },
  openers: { en: "Conversation Openers", ar: "افتتاحيات الحديث" },
};

const TRACK_UNIT_TOPIC_OVERRIDES: Record<string, CareerTopicLabel> = {
  "tourism-travel:emergency": { en: "Travel Emergencies", ar: "طوارئ السفر" },
  "medicine-healthcare:emergency": { en: "Medical Emergencies", ar: "الطوارئ الطبية" },
  "customer-service:emergency": { en: "Escalations & Crises", ar: "الأزمات والتصعيد" },
  "customer-service:dining": { en: "Hospitality Dining", ar: "الضيافة والمطاعم" },
};

export const CAREER_UNIT_TOPICS: Readonly<Record<string, readonly CareerTopicLabel[]>> = {
  "tourism-travel": [
    CAREER_TAG_LABELS.airport,
    CAREER_TAG_LABELS.hotel,
    CAREER_TAG_LABELS.booking,
    CAREER_TAG_LABELS.sightseeing,
    CAREER_TAG_LABELS.dining,
    CAREER_TAG_LABELS.transport,
    CAREER_TAG_LABELS.shopping,
    TRACK_UNIT_TOPIC_OVERRIDES["tourism-travel:emergency"],
  ],
  "business-english": [
    CAREER_TAG_LABELS.meetings,
    CAREER_TAG_LABELS.negotiations,
    CAREER_TAG_LABELS.finance,
    CAREER_TAG_LABELS.marketing,
    CAREER_TAG_LABELS.leadership,
    CAREER_TAG_LABELS.hr,
    CAREER_TAG_LABELS.operations,
    CAREER_TAG_LABELS.strategy,
  ],
  "technology-it": [
    CAREER_TAG_LABELS.development,
    CAREER_TAG_LABELS.design,
    CAREER_TAG_LABELS.data,
    CAREER_TAG_LABELS.security,
    CAREER_TAG_LABELS.cloud,
    CAREER_TAG_LABELS.hardware,
    CAREER_TAG_LABELS.ai,
    CAREER_TAG_LABELS.agile,
  ],
  "medicine-healthcare": [
    CAREER_TAG_LABELS.anatomy,
    CAREER_TAG_LABELS.symptoms,
    CAREER_TAG_LABELS.diagnosis,
    CAREER_TAG_LABELS.treatments,
    CAREER_TAG_LABELS.surgery,
    CAREER_TAG_LABELS.care,
    TRACK_UNIT_TOPIC_OVERRIDES["medicine-healthcare:emergency"],
    CAREER_TAG_LABELS.admin,
  ],
  "academic-english": [
    CAREER_TAG_LABELS.research,
    CAREER_TAG_LABELS.writing,
    CAREER_TAG_LABELS.seminars,
    CAREER_TAG_LABELS.logic,
    CAREER_TAG_LABELS.university,
    CAREER_TAG_LABELS.science,
    CAREER_TAG_LABELS.discourse,
    CAREER_TAG_LABELS.institutions,
  ],
  "customer-service": [
    CAREER_TAG_LABELS.inquiries,
    CAREER_TAG_LABELS.hospitality,
    TRACK_UNIT_TOPIC_OVERRIDES["customer-service:dining"],
    CAREER_TAG_LABELS.communication,
    CAREER_TAG_LABELS.services,
    CAREER_TAG_LABELS.leisure,
    TRACK_UNIT_TOPIC_OVERRIDES["customer-service:emergency"],
    CAREER_TAG_LABELS.feedback,
  ],
  "legal-english": [
    CAREER_TAG_LABELS.contracts,
    CAREER_TAG_LABELS.ip,
    CAREER_TAG_LABELS.litigation,
    CAREER_TAG_LABELS.compliance,
    CAREER_TAG_LABELS.property,
    CAREER_TAG_LABELS.employment,
    CAREER_TAG_LABELS.corporate,
    CAREER_TAG_LABELS.international,
  ],
  "conversational-idioms": [
    CAREER_TAG_LABELS.idioms,
    CAREER_TAG_LABELS.fillers,
    CAREER_TAG_LABELS.social,
    CAREER_TAG_LABELS.agreement,
    CAREER_TAG_LABELS.emotions,
    CAREER_TAG_LABELS.opinions,
    CAREER_TAG_LABELS.conversational,
    CAREER_TAG_LABELS.openers,
  ],
};

export function getCareerUnitTopic(
  trackSlug: string,
  unitNum: number,
  rawTag?: string | null
): CareerTopicLabel {
  const normalizedTag = (rawTag ?? "").trim().toLowerCase();
  if (normalizedTag) {
    const override = TRACK_UNIT_TOPIC_OVERRIDES[`${trackSlug}:${normalizedTag}`];
    if (override) return override;
    const label = CAREER_TAG_LABELS[normalizedTag];
    if (label) return label;
  }

  const fromList = CAREER_UNIT_TOPICS[trackSlug]?.[unitNum - 1];
  if (fromList) return fromList;

  return {
    en: `Unit ${unitNum}`,
    ar: `الوحدة ${unitNum}`,
  };
}

export function buildCareerUnitId(trackSlug: string, unitNum: number): string {
  return `career:${trackSlug}:u${unitNum}`;
}

export function parseCareerUnitId(contentId: string): {
  trackSlug: string;
  unitNum: number;
  levelCode: string;
} | null {
  if (typeof contentId !== "string") return null;
  const match = CAREER_UNIT_ID_REGEX.exec(contentId.trim());
  if (!match) return null;

  const trackSlug = match[1];
  const unitNum = Number(match[2]);
  const book = findSpecializedBookBySlug(trackSlug);
  if (!book) return null;

  return {
    trackSlug: book.topicSlug,
    unitNum,
    levelCode: book.levelCode,
  };
}

export function getCareerTrackSubtitlesAr(levelCode: string): string {
  switch (levelCode) {
    case "Tourism_Book":
      return "المطارات، الفنادق، المعالم السياحية والمزيد";
    case "Business_Book":
      return "الاجتماعات، المفاوضات، المالية والتسويق";
    case "Tech_Book":
      return "البرمجيات، الأجهزة، الشبكات والذكاء الاصطناعي";
    case "Medicine_Book":
      return "التشريح، الأعراض، الإجراءات الطبية والرعاية";
    case "Academic_Book":
      return "البحوث، التحليل، المناقشات والكتابة الأكاديمية";
    case "Customer_Book":
      return "المساعدة، الرضا، التواصل والرعاية";
    case "Legal_Book":
      return "العقود، التقاضي، الحقوق والمصطلحات";
    case "Conversational_Book":
      return "التعبيرات الاصطلاحية، العامية والحديث اليومي";
    default:
      return "";
  }
}
