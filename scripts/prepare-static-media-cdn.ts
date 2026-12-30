// Local-only static media CDN preparation & loopback verification script.
// NEVER uploads files, NEVER deletes public/* assets, and NEVER touches DNS/Cloudflare.
// Scans public/audio/ & public/covers/, checks Cloudflare Pages 25 MiB cap, computes SHA-256,
// and optionally runs a loopback HTTP test checking CORS, MIME, HEAD, and 206 Range seeking.

import { createHash } from "node:crypto";
import { createReadStream, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, relative, sep } from "node:path";

const MAX_CF_ASSET_BYTES = 25 * 1024 * 1024;
const PUBLIC_DIR = join(process.cwd(), "public");
const SCAN_DIRS = ["audio", "covers"] as const;

const MIME_MAP: Record<string, string> = {
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

interface MediaEntry {
  urlPath: string;
  sizeBytes: number;
  contentType: string;
  sha256: string;
  over25MiB: boolean;
}

function walk(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    if (name.startsWith(".")) continue;
    const full = join(dir, name);
    if (full === join(PUBLIC_DIR, "audio", "placement")) continue;
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (st.isFile()) out.push(full);
  }
  return out;
}

async function verifyLoopbackHeaders(entries: MediaEntry[]) {
  const samples = [
    entries.find((e) => e.urlPath.endsWith(".mp3")),
    entries.find((e) => e.urlPath.endsWith(".m4a")),
    entries.find((e) => e.urlPath.endsWith(".jpg") || e.urlPath.endsWith(".png")),
  ].filter((x): x is MediaEntry => Boolean(x));

  const server = createServer((req, res) => {
    const reqPath = (req.url || "/").split("?")[0];
    const abs = join(PUBLIC_DIR, reqPath.replace(/^\/+/, ""));
    if (!abs.startsWith(PUBLIC_DIR) || !existsSync(abs)) {
      res.writeHead(404);
      res.end();
      return;
    }
    const ext = extname(abs).toLowerCase();
    const mime = MIME_MAP[ext] || "application/octet-stream";
    const total = statSync(abs).size;
    const baseHeaders: Record<string, string | number> = {
      "Content-Type": mime,
      "Accept-Ranges": "bytes",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=31536000, immutable",
    };

    if (req.method === "HEAD") {
      res.writeHead(200, { ...baseHeaders, "Content-Length": total });
      res.end();
      return;
    }

    const range = req.headers.range;
    if (range) {
      const m = /^bytes=(\d+)-(\d*)$/.exec(range);
      if (m) {
        const start = Number(m[1]);
        const end = m[2] ? Math.min(total - 1, Number(m[2])) : Math.min(total - 1, start + 1023);
        if (start <= end && start < total) {
          res.writeHead(206, {
            ...baseHeaders,
            "Content-Range": `bytes ${start}-${end}/${total}`,
            "Content-Length": end - start + 1,
          });
          createReadStream(abs, { start, end }).pipe(res);
          return;
        }
      }
      res.writeHead(416, { "Content-Range": `bytes */${total}` });
      res.end();
      return;
    }

    res.writeHead(200, { ...baseHeaders, "Content-Length": total });
    createReadStream(abs).pipe(res);
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address();
  if (!addr || typeof addr === "string") {
    server.close();
    throw new Error("Failed to bind loopback server");
  }
  const base = `http://127.0.0.1:${addr.port}`;
  const checks = [];

  try {
    for (const sample of samples) {
      const headRes = await fetch(`${base}${sample.urlPath}`, { method: "HEAD" });
      const rangeRes = await fetch(`${base}${sample.urlPath}`, {
        headers: { Range: "bytes=0-1023" },
      });
      const rangeBytes = new Uint8Array(await rangeRes.arrayBuffer());
      const expectedLen = Math.min(1024, sample.sizeBytes);
      checks.push({
        urlPath: sample.urlPath,
        headStatus: headRes.status,
        cors: headRes.headers.get("access-control-allow-origin"),
        contentType: headRes.headers.get("content-type"),
        acceptRanges: headRes.headers.get("accept-ranges"),
        rangeStatus: rangeRes.status,
        contentRange: rangeRes.headers.get("content-range"),
        rangeBytesLength: rangeBytes.byteLength,
        rangeOk: rangeRes.status === 206 && rangeBytes.byteLength === expectedLen,
      });
    }
  } finally {
    server.close();
  }

  return checks;
}

async function main() {
  const verifyLocal = process.argv.includes("--verify-local");
  const outArg = process.argv.find((a) => a.startsWith("--out="));
  const outPath = outArg ? outArg.slice("--out=".length).trim() : "";

  const entries: MediaEntry[] = [];
  for (const dir of SCAN_DIRS) {
    for (const abs of walk(join(PUBLIC_DIR, dir)).sort()) {
      const rel = relative(PUBLIC_DIR, abs).split(sep).join("/");
      const ext = extname(abs).toLowerCase();
      const raw = readFileSync(abs);
      entries.push({
        urlPath: `/${rel}`,
        sizeBytes: raw.byteLength,
        contentType: MIME_MAP[ext] || "application/octet-stream",
        sha256: createHash("sha256").update(raw).digest("hex"),
        over25MiB: raw.byteLength > MAX_CF_ASSET_BYTES,
      });
    }
  }

  const totalBytes = entries.reduce((s, e) => s + e.sizeBytes, 0);
  const byPrefix: Record<string, { files: number; sizeMB: number }> = {};
  for (const e of entries) {
    const parts = e.urlPath.split("/");
    const group = parts[1] === "audio" ? `audio/${parts[2]}` : "covers";
    if (!byPrefix[group]) byPrefix[group] = { files: 0, sizeMB: 0 };
    byPrefix[group].files += 1;
    byPrefix[group].sizeMB += e.sizeBytes / (1024 * 1024);
  }
  for (const g of Object.values(byPrefix)) {
    g.sizeMB = Number(g.sizeMB.toFixed(2));
  }

  const oversize = entries.filter((e) => e.over25MiB);
  const loopbackChecks = verifyLocal ? await verifyLoopbackHeaders(entries) : [];
  const largestCovers = entries
    .filter((e) => e.urlPath.startsWith("/covers/"))
    .sort((a, b) => b.sizeBytes - a.sizeBytes)
    .slice(0, 10)
    .map((e) => ({ urlPath: e.urlPath, sizeKB: Math.round(e.sizeBytes / 1024) }));

  const manifest = {
    generatedAt: new Date().toISOString(),
    totalFiles: entries.length,
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    cloudflarePagesCapFiles: 20000,
    cloudflarePagesMaxFileMiB: 25,
    oversizeCount: oversize.length,
    oversizeFiles: oversize.map((e) => e.urlPath),
    byPrefix,
    largestCovers,
    loopbackChecks,
    files: entries,
  };

  if (outPath) {
    writeFileSync(outPath, JSON.stringify(manifest, null, 2), "utf8");
  }

  console.log(
    JSON.stringify(
      {
        totalFiles: manifest.totalFiles,
        totalMB: manifest.totalMB,
        oversizeCount: manifest.oversizeCount,
        byPrefix: manifest.byPrefix,
        loopbackChecks: manifest.loopbackChecks,
        ...(outPath ? { savedTo: outPath } : {}),
      },
      null,
      2
    )
  );

  if (oversize.length > 0 || loopbackChecks.some((c) => !c.rangeOk || c.headStatus !== 200 || c.cors !== "*")) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("Static media preparation failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
