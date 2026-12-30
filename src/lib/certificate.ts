import { randomBytes } from "node:crypto";
import { resolveActiveCurriculumLevel } from "@/lib/active-level";
import type { PublicCertificateData } from "@/lib/share-utils";

export {
  buildShareUrls,
  type PublicCertificateData,
  type PublicCertificateSection,
} from "@/lib/share-utils";

export interface CertificateSourceAttempt {
  shareToken: string | null;
  testType: string;
  trackKey: string | null;
  cefrLevel: string | null;
  overallScore: number;
  sectionScores: unknown;
  details: unknown;
  createdAt: Date | string;
  user?: { name?: string | null } | null;
}

function clampScore(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function sanitizeHolderName(name?: string | null): string {
  if (!name) return "ChunkMaster Learner";

  let cleaned = name
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "ChunkMaster Learner";

  if (cleaned.includes("@")) {
    const localPart = cleaned.split("@")[0]?.trim() || "";
    cleaned = localPart || "ChunkMaster Learner";
  }

  if (cleaned.length > 48) {
    cleaned = cleaned.slice(0, 48).trimEnd();
  }

  return cleaned || "ChunkMaster Learner";
}

export function generateShareToken(): string {
  return randomBytes(9).toString("base64url");
}

export function formatCertificateCode(token: string): string {
  const alnum = token.replace(/[^a-zA-Z0-9]/g, "").toUpperCase();
  const code = (alnum || "CHUNKMST").slice(0, 8);
  return `CM-${code}`;
}

export function buildPublicCertificateData(
  attempt: CertificateSourceAttempt
): PublicCertificateData | null {
  if (!attempt.shareToken) {
    return null;
  }

  const details =
    attempt.details && typeof attempt.details === "object"
      ? (attempt.details as Record<string, unknown>)
      : {};
  const gradingStatus =
    typeof details.gradingStatus === "string" ? details.gradingStatus : "COMPLETED";

  if (gradingStatus === "GRADING" || gradingStatus === "FAILED") {
    return null;
  }

  const scores =
    attempt.sectionScores && typeof attempt.sectionScores === "object"
      ? (attempt.sectionScores as Record<string, unknown>)
      : {};

  const createdDate =
    attempt.createdAt instanceof Date
      ? attempt.createdAt
      : new Date(attempt.createdAt);
  const issuedAt = Number.isNaN(createdDate.getTime())
    ? new Date().toISOString()
    : createdDate.toISOString();

  const holderName = sanitizeHolderName(attempt.user?.name);
  const overallScore = clampScore(attempt.overallScore);
  const certificateCode = formatCertificateCode(attempt.shareToken);

  if (attempt.testType !== "PLACEMENT") {
    return null;
  }

  return {
    token: attempt.shareToken,
    certificateCode,
    holderName,
    testType: "PLACEMENT",
    trackKey: null,
    titleEn: "CEFR English Level Assessment",
    titleAr: "اختبار تحديد المستوى العام في الإنجليزية (CEFR)",
    cefrLevel: resolveActiveCurriculumLevel(attempt.cefrLevel) ?? "B1",
    overallScore,
    passed: null,
    sections: [
      {
        key: "grammarVocab",
        labelEn: "Grammar & Vocabulary",
        labelAr: "القواعد والمفردات",
        score: clampScore(scores.grammarVocab),
      },
      {
        key: "reading",
        labelEn: "Reading Comprehension",
        labelAr: "فهم القراءة",
        score: clampScore(scores.reading),
      },
      {
        key: "listening",
        labelEn: "Listening",
        labelAr: "الاستماع",
        score: clampScore(scores.listening),
      },
      {
        key: "writing",
        labelEn: "AI-Evaluated Writing",
        labelAr: "الكتابة المقيمة بالذكاء الاصطناعي",
        score: clampScore(scores.writing),
      },
    ],
    issuedAt,
  };
}
