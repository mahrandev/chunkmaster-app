import { placementFormIds, type PlacementFormId } from "@/data/placement-test";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import type {
  ComprehensiveExaminerReport,
  PlacementSubmittedAnswers,
} from "@/lib/placement-scoring";

export interface GuestPlacementClaimPayload {
  formId: PlacementFormId;
  version: number;
  cefrLevel: string;
  overallScore: number;
  sectionScores: {
    grammarVocab: number;
    reading: number;
    listening: number;
    writing: number;
  };
  objective: {
    grammarCorrect: number;
    grammarTotal: number;
    readingCorrect: number;
    readingTotal: number;
    listeningCorrect: number;
    listeningTotal: number;
  };
  writingFeedback: {
    task1Score: number;
    task2Score: number;
    overallWritingScore: number;
    strengthEn: string;
    strengthAr: string;
    improveEn: string;
    improveAr: string;
    usedFallback: boolean;
  };
  examinerReport: ComprehensiveExaminerReport;
  cappedReason: string | null;
  recommendedTrack: {
    code: string;
    labelEn: string;
    labelAr: string;
  };
  submittedAnswers?: PlacementSubmittedAnswers;
  writingPendingAi?: boolean;
  writingResponses?: Record<string, string>;
  completedAt: string;
  exp: number;
}

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;

function getSigningSecret(): string {
  const configured =
    process.env.AUTH_SECRET?.trim() || process.env.NEXTAUTH_SECRET?.trim();
  if (configured) return configured;
  if (process.env.NODE_ENV === "production") {
    throw new Error("AUTH_SECRET must be configured in production");
  }
  return "chunkmaster-dev-guest-placement-secret";
}

function computeSignature(encodedPayload: string): string {
  return createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest("base64url");
}

export function signGuestPlacementToken(
  payload: Omit<GuestPlacementClaimPayload, "exp">,
  ttlMs = DEFAULT_TTL_MS
): string {
  const fullPayload: GuestPlacementClaimPayload = {
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString(
    "base64url"
  );
  const sig = computeSignature(encoded);
  return `${encoded}.${sig}`;
}

function isValidPayloadShape(
  value: unknown
): value is GuestPlacementClaimPayload {
  if (!value || typeof value !== "object") return false;
  const obj = value as Record<string, unknown>;
  if (!placementFormIds.some(id => id === obj.formId)) return false;
  if (typeof obj.version !== "number" || !Number.isFinite(obj.version)) return false;
  if (typeof obj.cefrLevel !== "string") return false;
  if (typeof obj.overallScore !== "number" || !Number.isFinite(obj.overallScore)) {
    return false;
  }
  if (!obj.sectionScores || typeof obj.sectionScores !== "object") return false;
  if (!obj.objective || typeof obj.objective !== "object") return false;
  if (!obj.writingFeedback || typeof obj.writingFeedback !== "object") return false;
  if (!obj.examinerReport || typeof obj.examinerReport !== "object") return false;
  if (!obj.recommendedTrack || typeof obj.recommendedTrack !== "object") return false;
  if (
    obj.submittedAnswers !== undefined &&
    (typeof obj.submittedAnswers !== "object" ||
      obj.submittedAnswers === null ||
      Array.isArray(obj.submittedAnswers))
  ) {
    return false;
  }
  if (
    obj.writingPendingAi !== undefined &&
    typeof obj.writingPendingAi !== "boolean"
  ) {
    return false;
  }
  if (obj.writingResponses !== undefined) {
    if (
      typeof obj.writingResponses !== "object" ||
      obj.writingResponses === null ||
      Array.isArray(obj.writingResponses)
    ) {
      return false;
    }
    for (const val of Object.values(obj.writingResponses as Record<string, unknown>)) {
      if (typeof val !== "string" || val.length > 4000) return false;
    }
  }
  if (typeof obj.completedAt !== "string") return false;
  if (typeof obj.exp !== "number" || !Number.isFinite(obj.exp)) return false;
  return true;
}

export function verifyGuestPlacementToken(
  token: string,
  now = Date.now()
): GuestPlacementClaimPayload | null {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encoded, providedSig] = parts;
  if (!encoded || !providedSig) return null;

  const expectedSig = computeSignature(encoded);
  const providedBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (providedBuf.length !== expectedBuf.length) return null;
  if (!timingSafeEqual(providedBuf, expectedBuf)) return null;

  try {
    const raw = Buffer.from(encoded, "base64url").toString("utf8");
    const parsed: unknown = JSON.parse(raw);
    if (!isValidPayloadShape(parsed)) return null;
    if (parsed.exp <= now) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function hashGuestClaimToken(token: string): string {
  return createHash("sha256").update(token).digest("hex").slice(0, 24);
}
