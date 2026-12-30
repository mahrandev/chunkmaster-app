import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import React from "react";
import { ImageResponse } from "next/og";
import { BrainSvg } from "../src/lib/og-theme";

const OUT_DIR = join(process.cwd(), "public", "pwa");
const PUBLIC_DIR = join(process.cwd(), "public");
const BRAND_GRADIENT =
  "linear-gradient(135deg, #1d4ed8 0%, #2563eb 52%, #0ea5e9 100%)";

mkdirSync(OUT_DIR, { recursive: true });

async function renderPngBuffer(
  width: number,
  height: number,
  element: React.ReactElement
): Promise<Buffer> {
  const response = new ImageResponse(element, { width, height });
  return Buffer.from(await response.arrayBuffer());
}

async function savePng(
  filename: string,
  width: number,
  height: number,
  element: React.ReactElement
): Promise<Buffer> {
  const buffer = await renderPngBuffer(width, height, element);
  const outPath = join(OUT_DIR, filename);
  writeFileSync(outPath, buffer);
  console.log(
    `Generated ${filename} (${width}x${height}, ${buffer.byteLength} bytes)`
  );
  return buffer;
}

function renderFullBleedBrainIcon(canvasSize: number, brainSize: number) {
  return (
    <div
      style={{
        width: canvasSize,
        height: canvasSize,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: BRAND_GRADIENT,
      }}
    >
      <BrainSvg size={brainSize} />
    </div>
  );
}

function renderRoundedBrainIcon(
  canvasSize: number,
  tileSize: number,
  brainSize: number
) {
  return (
    <div
      style={{
        width: canvasSize,
        height: canvasSize,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "transparent",
      }}
    >
      <div
        style={{
          width: tileSize,
          height: tileSize,
          borderRadius: Math.round(tileSize * 0.24),
          background: BRAND_GRADIENT,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <BrainSvg size={brainSize} />
      </div>
    </div>
  );
}

function renderBrainBadge(size: number) {
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.24),
        background: BRAND_GRADIENT,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <BrainSvg size={Math.round(size * 0.56)} />
    </div>
  );
}

function renderFaviconTile(size: number) {
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "transparent",
      }}
    >
      <div
        style={{
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.25),
          background: BRAND_GRADIENT,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <BrainSvg size={Math.round(size * 0.72)} />
      </div>
    </div>
  );
}

/**
 * Packages PNG frames into a standard multi-size Windows/Browser .ico binary.
 */
function buildMultiSizeIco(entries: Array<{ size: number; png: Buffer }>): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // ICO type
  header.writeUInt16LE(entries.length, 4);

  const directory = Buffer.alloc(entries.length * 16);
  let imageOffset = 6 + entries.length * 16;

  for (let i = 0; i < entries.length; i += 1) {
    const { size, png } = entries[i];
    const base = i * 16;
    const dim = size >= 256 ? 0 : size;

    directory.writeUInt8(dim, base);
    directory.writeUInt8(dim, base + 1);
    directory.writeUInt8(0, base + 2);
    directory.writeUInt8(0, base + 3);
    directory.writeUInt16LE(1, base + 4);
    directory.writeUInt16LE(32, base + 6);
    directory.writeUInt32LE(png.byteLength, base + 8);
    directory.writeUInt32LE(imageOffset, base + 12);

    imageOffset += png.byteLength;
  }

  return Buffer.concat([header, directory, ...entries.map((entry) => entry.png)]);
}

async function main() {
  // 1. Standard Android / Desktop PWA Icons (transparent outer canvas + rounded full-bleed Brain tile)
  await savePng("icon-192.png", 192, 192, renderRoundedBrainIcon(192, 168, 92));
  await savePng("icon-512.png", 512, 512, renderRoundedBrainIcon(512, 420, 228));

  // 2. Maskable Adaptive Icon (opaque full-bleed gradient, Brain safely inside 80% safe zone)
  await savePng(
    "icon-maskable-512.png",
    512,
    512,
    renderFullBleedBrainIcon(512, 228)
  );

  // 3. iOS Apple Touch Icon (180x180 opaque full-bleed square; iOS adds its own squircle mask)
  await savePng(
    "apple-touch-icon.png",
    180,
    180,
    renderFullBleedBrainIcon(180, 96)
  );

  // 4. Portrait Launch Splash Screen for iOS (1080x1920, Crisp Light Mode)
  await savePng(
    "splash-portrait.png",
    1080,
    1920,
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "160px 80px",
          background: "#ffffff",
          color: "#0f172a",
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        <div style={{ display: "flex", height: 48 }} />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "24px",
          }}
        >
          {renderBrainBadge(220)}

          <div
            style={{
              display: "flex",
              fontSize: 72,
              fontWeight: 900,
              color: "#0f172a",
              letterSpacing: "-0.025em",
            }}
          >
            ChunkMaster
          </div>

          <div
            style={{
              display: "flex",
              fontSize: 28,
              color: "#475569",
              fontWeight: 600,
              textAlign: "center",
            }}
          >
            Master English Smarter
          </div>
        </div>

        <div
          style={{
            display: "flex",
            padding: "14px 30px",
            borderRadius: 999,
            background: "rgba(37, 99, 235, 0.08)",
            border: "1px solid rgba(37, 99, 235, 0.22)",
            color: "#2563eb",
            fontSize: 22,
            fontWeight: 700,
          }}
        >
          FSRS Spaced Repetition · Neural TTS
        </div>
      </div>
    )
  );

  // 5. Mobile Rich Install Preview Screenshot (750x1334, Crisp Light Mode)
  await savePng(
    "screenshot-mobile.png",
    750,
    1334,
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 40px",
          background: "#f8fafc",
          color: "#0f172a",
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            {renderBrainBadge(56)}
            <span style={{ fontSize: 32, fontWeight: 900, color: "#0f172a" }}>
              ChunkMaster
            </span>
          </div>
          <div
            style={{
              display: "flex",
              padding: "8px 18px",
              borderRadius: 999,
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              color: "#047857",
              fontSize: 16,
              fontWeight: 800,
            }}
          >
            FREE APP
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "22px" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              padding: "28px",
              borderRadius: 24,
              background: "#ffffff",
              border: "2px solid rgba(37, 99, 235, 0.35)",
              boxShadow: "0 12px 28px rgba(15, 23, 42, 0.06)",
            }}
          >
            <span style={{ fontSize: 16, color: "#2563eb", fontWeight: 800 }}>
              FREE PLACEMENT ASSESSMENT
            </span>
            <span style={{ fontSize: 36, fontWeight: 900, color: "#0f172a" }}>
              CEFR Level B2 Certified
            </span>
            <span style={{ fontSize: 20, color: "#475569", lineHeight: 1.4 }}>
              Grammar, Reading, Neural TTS Listening &amp; AI Writing in 10 minutes.
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              padding: "28px",
              borderRadius: 24,
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              boxShadow: "0 8px 20px rgba(15, 23, 42, 0.04)",
            }}
          >
            <span style={{ fontSize: 16, color: "#059669", fontWeight: 800 }}>
              FSRS SMART FLASHCARDS
            </span>
            <span style={{ fontSize: 32, fontWeight: 900, color: "#0f172a" }}>
              &quot;Breach of contract&quot;
            </span>
            <span style={{ fontSize: 20, color: "#475569", lineHeight: 1.4 }}>
              Flashcard, Reverse Recall, Spelling Mode &amp; Slow 0.8x Neural Audio.
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              padding: "28px",
              borderRadius: 24,
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              boxShadow: "0 8px 20px rgba(15, 23, 42, 0.04)",
            }}
          >
            <span style={{ fontSize: 16, color: "#d97706", fontWeight: 800 }}>
              8 SPECIALIZED CAREER TRACKS
            </span>
            <span style={{ fontSize: 30, fontWeight: 900, color: "#0f172a" }}>
              Legal · Business · Tech · Medical
            </span>
            <span style={{ fontSize: 20, color: "#475569", lineHeight: 1.4 }}>
              Plus 4000 Essential English Words &amp; 30s Animation Shadowing.
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            padding: "20px",
            borderRadius: 18,
            background: "#2563eb",
            color: "#ffffff",
            fontSize: 24,
            fontWeight: 800,
          }}
        >
          Study Anywhere · Offline Ready
        </div>
      </div>
    )
  );

  // 6. Desktop Rich Install Preview Screenshot (1280x720, Crisp Light Mode)
  await savePng(
    "screenshot-wide.png",
    1280,
    720,
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background: "#f8fafc",
          color: "#0f172a",
          fontFamily: "Arial, Helvetica, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            {renderBrainBadge(60)}
            <span style={{ fontSize: 34, fontWeight: 900, color: "#0f172a" }}>
              ChunkMaster
            </span>
          </div>

          <div
            style={{
              display: "flex",
              padding: "10px 22px",
              borderRadius: 999,
              background: "#ecfdf5",
              border: "1px solid #a7f3d0",
              color: "#047857",
              fontSize: 16,
              fontWeight: 800,
            }}
          >
            FSRS + GEMINI NEURAL TTS
          </div>
        </div>

        <div style={{ display: "flex", gap: "24px" }}>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              padding: "28px",
              borderRadius: 24,
              background: "#ffffff",
              border: "2px solid rgba(37, 99, 235, 0.35)",
              boxShadow: "0 12px 28px rgba(15, 23, 42, 0.06)",
            }}
          >
            <span style={{ fontSize: 15, color: "#2563eb", fontWeight: 800 }}>
              1. FSRS SPACED REPETITION
            </span>
            <span style={{ fontSize: 30, fontWeight: 900, color: "#0f172a" }}>
              90% Long-Term Recall
            </span>
            <span style={{ fontSize: 19, color: "#475569", lineHeight: 1.4 }}>
              Flashcard, Reverse Recall, Spelling &amp; Rescue modes with offline audio cache.
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              padding: "28px",
              borderRadius: 24,
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              boxShadow: "0 8px 20px rgba(15, 23, 42, 0.04)",
            }}
          >
            <span style={{ fontSize: 15, color: "#059669", fontWeight: 800 }}>
              2. CEFR LEVEL &amp; TRACK EXAMS
            </span>
            <span style={{ fontSize: 30, fontWeight: 900, color: "#0f172a" }}>
              Verified Certificates
            </span>
            <span style={{ fontSize: 19, color: "#475569", lineHeight: 1.4 }}>
              10-minute CEFR A1-B2 placement test plus 14 Book and Career Track assessments.
            </span>
          </div>

          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              padding: "28px",
              borderRadius: 24,
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              boxShadow: "0 8px 20px rgba(15, 23, 42, 0.04)",
            }}
          >
            <span style={{ fontSize: 15, color: "#d97706", fontWeight: 800 }}>
              3. ANIMATION SHADOWING
            </span>
            <span style={{ fontSize: 30, fontWeight: 900, color: "#0f172a" }}>
              30-Second Speaking Drills
            </span>
            <span style={{ fontSize: 19, color: "#475569", lineHeight: 1.4 }}>
              Toggle EN/AR captions and save real-world chunks directly into your FSRS deck.
            </span>
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 20,
            color: "#64748b",
          }}
        >
          <span>
            5,600+ Bilingual Dictionary Pages · 4000 Essential Words · Graded Reading
          </span>
          <span style={{ color: "#2563eb", fontWeight: 800 }}>
            chunkmaster-v2.vercel.app
          </span>
        </div>
      </div>
    )
  );

  // 7. Browser Favicons (16x16, 32x32 PNGs + multi-size 16/32/48 public/favicon.ico)
  const favicon16 = await savePng("favicon-16x16.png", 16, 16, renderFaviconTile(16));
  const favicon32 = await savePng("favicon-32x32.png", 32, 32, renderFaviconTile(32));
  const favicon48 = await renderPngBuffer(48, 48, renderFaviconTile(48));
  const icoBuffer = buildMultiSizeIco([
    { size: 16, png: favicon16 },
    { size: 32, png: favicon32 },
    { size: 48, png: favicon48 },
  ]);
  writeFileSync(join(PUBLIC_DIR, "favicon.ico"), icoBuffer);
  console.log(
    `Generated public/favicon.ico (16/32/48, ${icoBuffer.byteLength} bytes)`
  );
}

main().catch((err) => {
  console.error("Failed to generate PWA assets:", err);
  process.exit(1);
});
