import React from "react";
import { getSiteUrl } from "@/lib/seo";

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630,
} as const;

export const OG_CONTENT_TYPE = "image/png";

export function getOgSiteHost(): string {
  return getSiteUrl()
    .replace(/^https?:\/\//i, "")
    .replace(/\/+$/, "");
}

export function BrainSvg({ size = 28 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="#ffffff"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z" />
      <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z" />
      <path d="M12 5V18" />
    </svg>
  );
}

export function toOgSafeText(
  input: string | null | undefined,
  fallback: string,
  maxLen = 110
): string {
  if (!input) return fallback;

  const nonSpaceTotal = input.replace(/\s+/g, "").length;
  if (nonSpaceTotal === 0) return fallback;

  let cleaned = input
    .replace(/[^\x20-\x7E\u00C0-\u024F]/g, " ")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-:|·•—]+|[\s\-:|·•—]+$/g, "")
    .trim();

  if (cleaned.startsWith("(") && cleaned.endsWith(")")) {
    cleaned = cleaned.slice(1, -1).trim();
  }

  const alnumCount = (cleaned.match(/[A-Za-z0-9]/g) ?? []).length;
  const hadNonLatin = /[^\x20-\x7E\u00C0-\u024F]/.test(input);
  if (alnumCount < 2 || (hadNonLatin && alnumCount / nonSpaceTotal < 0.4)) {
    return fallback;
  }

  if (cleaned.length <= maxLen) {
    return cleaned;
  }

  return `${cleaned.slice(0, Math.max(10, maxLen - 3)).trimEnd()}...`;
}

export interface OgBrandCardProps {
  badge: string;
  title: string;
  subtitle: string;
  pills: string[];
  footerRight?: string;
}

export function OgBrandCard({
  badge,
  title,
  subtitle,
  pills,
  footerRight = getOgSiteHost(),
}: OgBrandCardProps) {
  return (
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
      {/* Top Bar */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: 14,
              background: "linear-gradient(135deg, #1d4ed8 0%, #2563eb 55%, #0ea5e9 100%)",
              border: "1px solid rgba(191, 219, 254, 0.4)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <BrainSvg size={30} />
          </div>
          <span style={{ fontSize: 30, fontWeight: 800, color: "#f8fafc" }}>
            ChunkMaster
          </span>
        </div>

        <div
          style={{
            display: "flex",
            padding: "10px 22px",
            borderRadius: 999,
            background: "rgba(16, 185, 129, 0.16)",
            border: "1px solid rgba(52, 211, 153, 0.45)",
            color: "#6ee7b7",
            fontSize: 15,
            fontWeight: 800,
            letterSpacing: "0.06em",
          }}
        >
          {badge}
        </div>
      </div>

      {/* Main Content */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "20px",
          maxWidth: 1040,
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 56,
            fontWeight: 900,
            lineHeight: 1.08,
            color: "#ffffff",
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 26,
            lineHeight: 1.38,
            color: "#cbd5e1",
            maxWidth: 960,
          }}
        >
          {subtitle}
        </div>
      </div>

      {/* Pills & Footer */}
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "22px",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px" }}>
          {pills.slice(0, 4).map((pill) => (
            <div
              key={pill}
              style={{
                display: "flex",
                padding: "10px 18px",
                borderRadius: 14,
                background: "rgba(15, 23, 42, 0.78)",
                border: "1px solid rgba(96, 165, 250, 0.35)",
                color: "#bfdbfe",
                fontSize: 18,
                fontWeight: 700,
              }}
            >
              {pill}
            </div>
          ))}
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(148, 163, 184, 0.2)",
            paddingTop: "18px",
            fontSize: 18,
            color: "#94a3b8",
          }}
        >
          <span>FSRS Spaced Repetition • Gemini Neural TTS (EN/AR)</span>
          <span style={{ color: "#93c5fd", fontWeight: 700 }}>{footerRight}</span>
        </div>
      </div>
    </div>
  );
}
