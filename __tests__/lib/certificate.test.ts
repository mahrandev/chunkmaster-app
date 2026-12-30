import { describe, expect, it } from "vitest";
import {
  buildPublicCertificateData,
  buildShareUrls,
  formatCertificateCode,
  generateShareToken,
  sanitizeHolderName,
} from "@/lib/certificate";

describe("certificate helpers", () => {
  it("sanitizes holder names safely and prevents email exposure", () => {
    expect(sanitizeHolderName(null)).toBe("ChunkMaster Learner");
    expect(sanitizeHolderName("   ")).toBe("ChunkMaster Learner");
    expect(sanitizeHolderName("alex.taylor@example.com")).toBe("alex.taylor");
    expect(sanitizeHolderName("@example.com")).toBe("ChunkMaster Learner");
    expect(sanitizeHolderName("Alex\u0000   Taylor\n")).toBe("Alex Taylor");

    const longName = "A".repeat(70);
    expect(sanitizeHolderName(longName)).toHaveLength(48);
  });

  it("generates unique 12-char URL-safe share tokens and formatted codes", () => {
    const t1 = generateShareToken();
    const t2 = generateShareToken();
    expect(t1).toMatch(/^[A-Za-z0-9_-]{12}$/);
    expect(t2).toMatch(/^[A-Za-z0-9_-]{12}$/);
    expect(t1).not.toBe(t2);

    expect(formatCertificateCode("abc12_xy9900")).toBe("CM-ABC12XY9");
  });

  it("builds public certificate data for completed PLACEMENT attempts only and returns null for non-PLACEMENT types", () => {
    // Missing shareToken -> null
    expect(
      buildPublicCertificateData({
        shareToken: null,
        testType: "PLACEMENT",
        trackKey: null,
        cefrLevel: "B2",
        overallScore: 84,
        sectionScores: { grammarVocab: 85, reading: 80, listening: 90, writing: 81 },
        details: { gradingStatus: "COMPLETED" },
        createdAt: new Date("2026-11-23T12:00:00.000Z"),
        user: { name: "Alex Taylor" },
      })
    ).toBeNull();

    // Still grading or failed -> null
    expect(
      buildPublicCertificateData({
        shareToken: "tok_12345678",
        testType: "PLACEMENT",
        trackKey: null,
        cefrLevel: "B2",
        overallScore: 0,
        sectionScores: {},
        details: { gradingStatus: "GRADING" },
        createdAt: new Date(),
        user: { name: "Alex Taylor" },
      })
    ).toBeNull();

    // Valid PLACEMENT attempt
    const placementCert = buildPublicCertificateData({
      shareToken: "tok_12345678",
      testType: "PLACEMENT",
      trackKey: null,
      cefrLevel: "b2",
      overallScore: 86.6,
      sectionScores: {
        grammarVocab: 90,
        reading: 85,
        listening: 105,
        writing: -5,
      },
      details: { gradingStatus: "COMPLETED" },
      createdAt: new Date("2026-11-23T12:00:00.000Z"),
      user: { name: "alextaylor@example.com" },
    });

    expect(placementCert).not.toBeNull();
    expect(placementCert?.holderName).toBe("alextaylor");
    expect(placementCert?.cefrLevel).toBe("B2");
    expect(placementCert?.overallScore).toBe(87);
    expect(placementCert?.certificateCode).toBe("CM-TOK12345");
    expect(placementCert?.sections.map((s) => s.score)).toEqual([90, 85, 100, 0]);
    expect(JSON.stringify(placementCert)).not.toContain("@example.com");

    // Legacy C1 attempts clamp cleanly to B2 on public certificates
    const legacyC1Cert = buildPublicCertificateData({
      shareToken: "tok_legacyc1",
      testType: "PLACEMENT",
      trackKey: "C1",
      cefrLevel: "C1",
      overallScore: 90,
      sectionScores: { grammarVocab: 92, reading: 90, listening: 88, writing: 90 },
      details: { gradingStatus: "COMPLETED" },
      createdAt: new Date("2026-11-23T12:00:00.000Z"),
      user: { name: "Legacy Learner" },
    });
    expect(legacyC1Cert?.cefrLevel).toBe("B2");

    // Non-PLACEMENT attempts are private reports only -> always return null
    for (const nonPlacementType of [
      "SPECIALIZED_TRACK",
      "JOURNEY_BOOK",
      "WEEKLY_AI_PROGRESS",
    ] as const) {
      expect(
        buildPublicCertificateData({
          shareToken: "trk_98765432",
          testType: nonPlacementType,
          trackKey: nonPlacementType === "WEEKLY_AI_PROGRESS" ? "A2" : "legal_english",
          cefrLevel: nonPlacementType === "WEEKLY_AI_PROGRESS" ? "A2" : null,
          overallScore: 88,
          sectionScores: { context: 90, definition: 85, listening: 92, sentences: 85 },
          details: { gradingStatus: "COMPLETED", passed: true },
          createdAt: "2026-11-23T12:00:00.000Z",
          user: { name: "Sara Ali" },
        })
      ).toBeNull();
    }
  });

  it("builds properly encoded social share URLs", () => {
    const urls = buildShareUrls({
      url: "https://chunkmaster-v2.vercel.app/certificate/abc123",
      title: "ChunkMaster Certificate",
      text: "Check my CEFR B2 score!",
    });

    expect(urls.whatsapp).toContain("https://wa.me/?text=");
    expect(urls.whatsapp).toContain(encodeURIComponent("https://chunkmaster-v2.vercel.app/certificate/abc123"));
    expect(urls.linkedin).toBe(
      "https://www.linkedin.com/sharing/share-offsite/?url=https%3A%2F%2Fchunkmaster-v2.vercel.app%2Fcertificate%2Fabc123"
    );
    expect(urls.facebook).toContain("https://www.facebook.com/sharer/sharer.php?u=");
    expect(urls.x).toContain("https://twitter.com/intent/tweet?text=");
  });

  it("never exposes submittedAnswers, questionReviews, question IDs, or correctIndex in public certificate data", () => {
    const cert = buildPublicCertificateData({
      shareToken: "tok_safe_cert",
      testType: "PLACEMENT",
      trackKey: null,
      cefrLevel: "B2",
      overallScore: 88,
      sectionScores: { grammarVocab: 90, reading: 85, listening: 90, writing: 87 },
      details: {
        gradingStatus: "COMPLETED",
        formId: "form_a",
        submittedAnswers: {
          grammar: { fa_gv_1: 1, fa_gv_2: 2 },
          reading: { fa_rd_1: 0 },
          listening: { fa_ls_1: 3 },
        },
        questionReviews: [
          {
            id: "fa_gv_1",
            section: "grammar",
            cefr: "A1",
            promptEn: "Secret question",
            options: ["a", "b", "c", "d"],
            selectedIndex: 1,
            correctIndex: 1,
            isCorrect: true,
          },
        ],
      },
      createdAt: new Date("2026-11-23T12:00:00.000Z"),
      user: { name: "Amr Mahran" },
    });

    expect(cert).not.toBeNull();
    const serialized = JSON.stringify(cert);
    expect(serialized).not.toContain("submittedAnswers");
    expect(serialized).not.toContain("questionReviews");
    expect(serialized).not.toContain("correctIndex");
    expect(serialized).not.toContain("fa_gv_1");
    expect(serialized).not.toContain("Secret question");
  });
});
