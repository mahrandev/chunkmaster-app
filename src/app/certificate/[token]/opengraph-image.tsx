import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";
import { buildPublicCertificateData } from "@/lib/certificate";

export const runtime = "nodejs";
export const alt = "ChunkMaster Verified Assessment Certificate";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

function toAsciiSafeName(name: string): string {
  const isLatinSafe = /^[\x20-\x7E\u00C0-\u024F]+$/.test(name);
  return isLatinSafe ? name : "Verified ChunkMaster Learner";
}

export default async function Image({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;

  let cert = null;
  try {
    const attempt = await prisma.testAttempt.findUnique({
      where: { shareToken: token },
      select: {
        shareToken: true,
        testType: true,
        trackKey: true,
        cefrLevel: true,
        overallScore: true,
        sectionScores: true,
        details: true,
        createdAt: true,
        user: { select: { name: true } },
      },
    });
    if (attempt) {
      cert = buildPublicCertificateData(attempt);
    }
  } catch {
    cert = null;
  }

  if (!cert) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "linear-gradient(135deg, #090d1a 0%, #0f294d 60%, #0b192c 100%)",
            color: "#ffffff",
            padding: "64px",
            fontFamily: "Arial, Helvetica, sans-serif",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px", fontSize: 32, fontWeight: 800 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: 14,
                background: "#2563eb",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              C
            </div>
            <span>ChunkMaster</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ fontSize: 56, fontWeight: 900 }}>
              Free English CEFR Level &amp; Career Assessments
            </div>
            <div style={{ fontSize: 28, color: "#cbd5e1" }}>
              Test Grammar, Reading, Recorded Conversations &amp; AI Writing in 10 minutes.
            </div>
          </div>
          <div style={{ fontSize: 22, color: "#60a5fa", fontWeight: 700 }}>
            chunkmaster-v2.vercel.app/tests
          </div>
        </div>
      ),
      size
    );
  }

  const ogHolderName = toAsciiSafeName(cert.holderName);
  const issuedDate = new Date(cert.issuedAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #090d1a 0%, #0f294d 55%, #0b192c 100%)",
          color: "#ffffff",
          padding: "56px 64px",
          fontFamily: "Arial, Helvetica, sans-serif",
          border: "2px solid rgba(96, 165, 250, 0.35)",
        }}
      >
        {/* Top bar */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: 46,
                height: 46,
                borderRadius: 12,
                background: "#2563eb",
                color: "#ffffff",
                fontSize: 26,
                fontWeight: 900,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              C
            </div>
            <span style={{ fontSize: 28, fontWeight: 800 }}>ChunkMaster</span>
          </div>

          <div
            style={{
              display: "flex",
              padding: "10px 20px",
              borderRadius: 999,
              background: "rgba(16, 185, 129, 0.16)",
              border: "1px solid rgba(52, 211, 153, 0.45)",
              color: "#6ee7b7",
              fontSize: 15,
              fontWeight: 800,
              letterSpacing: "0.06em",
            }}
          >
            VERIFIED ASSESSMENT CERTIFICATE
          </div>
        </div>

        {/* Center Highlight */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "36px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", maxWidth: 740 }}>
            <div style={{ fontSize: 16, fontWeight: 700, color: "#94a3b8", letterSpacing: "0.08em" }}>
              AWARDED TO
            </div>
            <div style={{ fontSize: 52, fontWeight: 900, lineHeight: 1.08, color: "#ffffff" }}>
              {ogHolderName}
            </div>
            <div style={{ fontSize: 26, fontWeight: 700, color: "#bfdbfe", marginTop: "4px" }}>
              {cert.titleEn}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              minWidth: 240,
              padding: "24px 32px",
              borderRadius: 24,
              background: "rgba(15, 23, 42, 0.85)",
              border: "2px solid rgba(59, 130, 246, 0.55)",
            }}
          >
            <div style={{ fontSize: 14, fontWeight: 800, color: "#94a3b8", letterSpacing: "0.08em" }}>
              {cert.cefrLevel ? "CEFR LEVEL" : "OVERALL SCORE"}
            </div>
            <div style={{ fontSize: 74, fontWeight: 900, lineHeight: 1.05, color: "#ffffff", margin: "6px 0" }}>
              {cert.cefrLevel || `${cert.overallScore}%`}
            </div>
            <div style={{ fontSize: 20, fontWeight: 800, color: "#6ee7b7" }}>
              {cert.cefrLevel ? `Score ${cert.overallScore}%` : cert.passed ? "PASSED" : "COMPLETED"}
            </div>
          </div>
        </div>

        {/* 4 Section Chips */}
        <div style={{ display: "flex", gap: "18px" }}>
          {cert.sections.slice(0, 4).map((sec) => (
            <div
              key={sec.key}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                padding: "16px 18px",
                borderRadius: 16,
                background: "rgba(15, 23, 42, 0.72)",
                border: "1px solid rgba(148, 163, 184, 0.25)",
              }}
            >
              <span style={{ fontSize: 14, fontWeight: 600, color: "#cbd5e1" }}>
                {sec.labelEn}
              </span>
              <span style={{ fontSize: 30, fontWeight: 900, color: "#60a5fa" }}>
                {sec.score}%
              </span>
            </div>
          ))}
        </div>

        {/* Footer */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 16, color: "#94a3b8" }}>
          <span>
            {cert.certificateCode} · Issued {issuedDate}
          </span>
          <span style={{ color: "#93c5fd", fontWeight: 700 }}>
            Test your English level free in 10 min • ChunkMaster
          </span>
        </div>
      </div>
    ),
    size
  );
}
