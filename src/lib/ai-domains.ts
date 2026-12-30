export const AI_DOMAIN_IDS = [
  "legal",
  "accounting_finance",
  "customer_service",
  "medicine",
  "tech",
  "marketing_sales",
  "hr",
  "business",
  "tourism",
  "academic",
] as const;

export type AiDomainId = (typeof AI_DOMAIN_IDS)[number];

export interface AiSpecialtyDomainConfig {
  id: AiDomainId;
  labelEn: string;
  labelAr: string;
  promptDescription: string;
  emoji: string;
}

export const AI_SPECIALTY_DOMAINS: readonly AiSpecialtyDomainConfig[] = [
  {
    id: "legal",
    labelEn: "Legal & Contracts",
    labelAr: "القانون والعقود",
    promptDescription: "legal drafting, contracts, compliance, and courtroom usage",
    emoji: "⚖️",
  },
  {
    id: "accounting_finance",
    labelEn: "Accounting & Finance",
    labelAr: "المحاسبة والمالية",
    promptDescription: "accounting, financial statements, auditing, banking, and budgeting",
    emoji: "📊",
  },
  {
    id: "customer_service",
    labelEn: "Customer Service",
    labelAr: "خدمة العملاء",
    promptDescription: "customer support, client tickets, conflict resolution, and service calls",
    emoji: "🎧",
  },
  {
    id: "medicine",
    labelEn: "Medical & Healthcare",
    labelAr: "الطب والرعاية الصحية",
    promptDescription: "clinical care, patient communication, medical reports, and healthcare teams",
    emoji: "🩺",
  },
  {
    id: "tech",
    labelEn: "Software & Tech",
    labelAr: "التقنية والبرمجة",
    promptDescription: "software engineering, product specs, debugging, and tech standups",
    emoji: "💻",
  },
  {
    id: "marketing_sales",
    labelEn: "Marketing & Sales",
    labelAr: "التسويق والمبيعات",
    promptDescription: "marketing campaigns, client pitches, B2B sales, and conversion copy",
    emoji: "📣",
  },
  {
    id: "hr",
    labelEn: "Human Resources",
    labelAr: "الموارد البشرية",
    promptDescription: "hiring interviews, onboarding, performance reviews, and workplace policies",
    emoji: "🤝",
  },
  {
    id: "business",
    labelEn: "Business & Management",
    labelAr: "الإدارة والأعمال",
    promptDescription: "executive meetings, operations, strategy, and corporate emails",
    emoji: "💼",
  },
  {
    id: "tourism",
    labelEn: "Tourism & Hospitality",
    labelAr: "السياحة والضيافة",
    promptDescription: "hotels, travel reservations, guest hospitality, and aviation",
    emoji: "✈️",
  },
  {
    id: "academic",
    labelEn: "Academic & IELTS",
    labelAr: "البحث الأكاديمي وIELTS",
    promptDescription: "academic essays, research discussions, and IELTS/TOEFL writing & speaking",
    emoji: "🎓",
  },
] as const;

export const LAST_AI_DOMAIN_STORAGE_KEY = "chunkmaster_last_ai_domain";

const DOMAIN_SET = new Set<string>(AI_DOMAIN_IDS);
const DOMAIN_MAP = new Map<AiDomainId, AiSpecialtyDomainConfig>(
  AI_SPECIALTY_DOMAINS.map((domain) => [domain.id, domain])
);

export function isValidAiDomain(value: unknown): value is AiDomainId {
  return typeof value === "string" && DOMAIN_SET.has(value);
}

export function getAiDomainConfig(domain: AiDomainId): AiSpecialtyDomainConfig {
  return DOMAIN_MAP.get(domain) ?? AI_SPECIALTY_DOMAINS[0];
}

export function getAiDomainCacheKey(domain: AiDomainId): string {
  return `domain:${domain}`;
}

export function resolveDefaultAiDomain(stored?: string | null): AiDomainId {
  if (isValidAiDomain(stored)) {
    return stored;
  }
  return "business";
}
