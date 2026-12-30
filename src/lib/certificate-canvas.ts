import type { PublicCertificateData } from "@/lib/share-utils";

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function downloadCertificatePng(
  certificate: PublicCertificateData,
  isRTL: boolean
): void {
  if (typeof document === "undefined") return;

  const width = 1200;
  const height = 630;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Background gradient
  const bgGradient = ctx.createLinearGradient(0, 0, width, height);
  bgGradient.addColorStop(0, "#090d1a");
  bgGradient.addColorStop(0.55, "#0f294d");
  bgGradient.addColorStop(1, "#0b192c");
  ctx.fillStyle = bgGradient;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative glow circles
  const blueGlow = ctx.createRadialGradient(220, 120, 10, 220, 120, 320);
  blueGlow.addColorStop(0, "rgba(59, 130, 246, 0.25)");
  blueGlow.addColorStop(1, "rgba(59, 130, 246, 0)");
  ctx.fillStyle = blueGlow;
  ctx.fillRect(0, 0, width, height);

  const emeraldGlow = ctx.createRadialGradient(1020, 500, 10, 1020, 500, 340);
  emeraldGlow.addColorStop(0, "rgba(16, 185, 129, 0.2)");
  emeraldGlow.addColorStop(1, "rgba(16, 185, 129, 0)");
  ctx.fillStyle = emeraldGlow;
  ctx.fillRect(0, 0, width, height);

  // Outer and inner decorative border
  ctx.strokeStyle = "rgba(96, 165, 250, 0.4)";
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, 28, 28, width - 56, height - 56, 26);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 1;
  drawRoundedRect(ctx, 40, 40, width - 80, height - 80, 20);
  ctx.stroke();

  // Top left crest: ChunkMaster
  ctx.fillStyle = "#2563eb";
  drawRoundedRect(ctx, 72, 68, 44, 44, 12);
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px Arial, Helvetica, sans-serif";
  ctx.textBaseline = "middle";
  ctx.textAlign = "center";
  ctx.fillText("C", 94, 91);

  ctx.textAlign = "left";
  ctx.font = "bold 26px Arial, Helvetica, sans-serif";
  ctx.fillStyle = "#f8fafc";
  ctx.fillText("ChunkMaster", 130, 90);

  // Top right badge: VERIFIED ASSESSMENT CERTIFICATE
  ctx.fillStyle = "rgba(16, 185, 129, 0.16)";
  drawRoundedRect(ctx, 770, 68, 358, 40, 20);
  ctx.fill();
  ctx.strokeStyle = "rgba(52, 211, 153, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = "#6ee7b7";
  ctx.font = "bold 14px Arial, Helvetica, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("VERIFIED ASSESSMENT CERTIFICATE", 949, 89);

  // Main holder + assessment title
  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 16px Arial, Helvetica, sans-serif";
  ctx.fillText(
    isRTL ? "تُمنح هذه الشهادة الموثقة إلى" : "AWARDED TO",
    72,
    162
  );

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 46px Arial, Helvetica, sans-serif";
  ctx.fillText(certificate.holderName, 72, 212, 700);

  ctx.fillStyle = "#bfdbfe";
  ctx.font = "600 22px Arial, Helvetica, sans-serif";
  ctx.fillText(
    isRTL ? certificate.titleAr : certificate.titleEn,
    72,
    264,
    700
  );

  ctx.fillStyle = "#94a3b8";
  ctx.font = "500 16px Arial, Helvetica, sans-serif";
  ctx.fillText(
    isRTL ? certificate.titleEn : `Overall Assessment Score: ${certificate.overallScore}%`,
    72,
    300,
    700
  );

  // Right-side giant score/level showcase badge
  ctx.fillStyle = "rgba(30, 41, 59, 0.85)";
  drawRoundedRect(ctx, 845, 150, 283, 186, 24);
  ctx.fill();
  ctx.strokeStyle = "rgba(59, 130, 246, 0.55)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 14px Arial, Helvetica, sans-serif";
  ctx.fillText(
    certificate.cefrLevel ? "CEFR LEVEL" : "OVERALL SCORE",
    986,
    185
  );

  ctx.fillStyle = "#ffffff";
  ctx.font = "900 72px Arial, Helvetica, sans-serif";
  ctx.fillText(
    certificate.cefrLevel || `${certificate.overallScore}%`,
    986,
    248
  );

  ctx.fillStyle = "#6ee7b7";
  ctx.font = "bold 18px Arial, Helvetica, sans-serif";
  ctx.fillText(
    certificate.cefrLevel
      ? `Score ${certificate.overallScore}%`
      : certificate.passed
      ? "PASSED"
      : "COMPLETED",
    986,
    304
  );

  // 4 Section breakdown pills
  const pillWidth = 248;
  const pillGap = 20;
  const startX = 72;
  const pillY = 382;

  certificate.sections.slice(0, 4).forEach((sec, idx) => {
    const px = startX + idx * (pillWidth + pillGap);
    ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
    drawRoundedRect(ctx, px, pillY, pillWidth, 98, 16);
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 14px Arial, Helvetica, sans-serif";
    ctx.fillText(sec.labelEn, px + 18, pillY + 32, pillWidth - 36);

    ctx.fillStyle = "#60a5fa";
    ctx.font = "bold 30px Arial, Helvetica, sans-serif";
    ctx.fillText(`${sec.score}%`, px + 18, pillY + 70);
  });

  // Footer
  const issuedDate = new Date(certificate.issuedAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "500 15px Arial, Helvetica, sans-serif";
  ctx.fillText(
    `Certificate ID: ${certificate.certificateCode}   •   Issued: ${issuedDate}`,
    72,
    546
  );

  const footerHost =
    typeof window !== "undefined" && window.location.host
      ? window.location.host
      : "chunkmaster-v2.vercel.app";

  ctx.textAlign = "right";
  ctx.fillStyle = "#93c5fd";
  ctx.font = "bold 15px Arial, Helvetica, sans-serif";
  ctx.fillText(`${footerHost}/tests`, width - 72, 546);

  const dataUrl = canvas.toDataURL("image/png");
  const anchor = document.createElement("a");
  anchor.href = dataUrl;
  anchor.download = `ChunkMaster-Certificate-${certificate.cefrLevel || certificate.overallScore}.png`;
  anchor.click();
}
