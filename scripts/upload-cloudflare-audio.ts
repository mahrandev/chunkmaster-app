import { createHash } from "node:crypto";
import {
  existsSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { extname, join, relative, sep } from "node:path";

const DEFAULT_AUDIO_DIR = join(process.cwd(), "cloudflare-audio");
const MAX_BATCH_BYTES = 15 * 1024 * 1024;
const MAX_BATCH_FILES = 50;
const SKIP_BASENAMES = new Set(["_headers", "_redirects", "_routes.json"]);

interface AssetRecord {
  urlPath: string;
  absPath: string;
  ext: string;
  contentType: string;
  hash: string;
  base64: string;
  byteLength: number;
}

function getContentType(ext: string): string {
  switch (ext.toLowerCase()) {
    case ".m4a":
      return "audio/mp4";
    case ".mp3":
      return "audio/mpeg";
    case ".wav":
      return "audio/wav";
    case ".ogg":
      return "audio/ogg";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".png":
      return "image/png";
    case ".webp":
      return "image/webp";
    case ".svg":
      return "image/svg+xml";
    case ".txt":
      return "text/plain; charset=utf-8";
    case ".json":
      return "application/json; charset=utf-8";
    default:
      return "application/octet-stream";
  }
}

function collectFiles(rootDir: string, currentDir = rootDir): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(currentDir)) {
    if (entry.startsWith(".")) continue;
    const absPath = join(currentDir, entry);
    if (entry === "placement") continue;
    const st = statSync(absPath);
    if (st.isDirectory()) {
      out.push(...collectFiles(rootDir, absPath));
    } else if (st.isFile()) {
      if (currentDir === rootDir && SKIP_BASENAMES.has(entry)) continue;
      out.push(absPath);
    }
  }
  return out;
}

async function cfAssetRequest<T>(
  path: string,
  jwt: string,
  body: unknown
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const res = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${jwt}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      const text = await res.text();
      let parsed: {
        success?: boolean;
        result?: T;
        errors?: Array<{ code?: number; message?: string }>;
      } = {};
      try {
        parsed = JSON.parse(text);
      } catch {
        // leave empty
      }

      if (res.ok && parsed.success !== false) {
        return parsed.result as T;
      }

      const errSummary =
        parsed.errors?.map((e) => `${e.code ?? ""}:${e.message ?? ""}`).join("; ") ||
        text.slice(0, 300);
      lastError = new Error(`Cloudflare API ${path} HTTP ${res.status}: ${errSummary}`);
      if ((res.status === 429 || res.status >= 500) && attempt < 3) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
        continue;
      }
      break;
    } catch (err) {
      lastError = err;
      if (attempt < 3) {
        await new Promise((r) => setTimeout(r, 1500 * attempt));
        continue;
      }
      break;
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function main() {
  const jwt = (process.env.CF_PAGES_UPLOAD_TOKEN || "").trim();
  if (!jwt) {
    throw new Error("Missing CF_PAGES_UPLOAD_TOKEN environment variable.");
  }

  const dirArg = process.argv.find((a) => a.startsWith("--dir="));
  const audioDir = dirArg ? dirArg.slice("--dir=".length).trim() : DEFAULT_AUDIO_DIR;
  if (!existsSync(audioDir)) {
    throw new Error(`Audio directory not found: ${audioDir}`);
  }

  const filePaths = collectFiles(audioDir).sort();
  if (filePaths.length === 0) {
    throw new Error(`No uploadable files found in ${audioDir}`);
  }

  const assets: AssetRecord[] = filePaths.map((absPath) => {
    const rel = relative(audioDir, absPath).split(sep).join("/");
    const urlPath = `/${rel.replace(/^\/+/, "")}`;
    const ext = extname(absPath).toLowerCase();
    const raw = readFileSync(absPath);
    const base64 = raw.toString("base64");
    const hash = createHash("sha256")
      .update(base64 + ext)
      .digest("hex")
      .slice(0, 32);

    return {
      urlPath,
      absPath,
      ext,
      contentType: getContentType(ext),
      hash,
      base64,
      byteLength: raw.byteLength,
    };
  });

  const allHashes = Array.from(new Set(assets.map((a) => a.hash)));
  console.log(
    `Prepared ${assets.length} file(s) (${(assets.reduce((s, a) => s + a.byteLength, 0) / (1024 * 1024)).toFixed(2)} MB raw). Checking missing assets...`
  );

  const missingHashes = await cfAssetRequest<string[]>(
    "/pages/assets/check-missing",
    jwt,
    { hashes: allHashes }
  );
  const missingSet = new Set(missingHashes || []);
  const toUpload: AssetRecord[] = [];
  const seenUpload = new Set<string>();
  for (const asset of assets) {
    if (missingSet.has(asset.hash) && !seenUpload.has(asset.hash)) {
      seenUpload.add(asset.hash);
      toUpload.push(asset);
    }
  }

  console.log(`Missing assets to upload: ${toUpload.length}`);

  let uploadedBytes = 0;
  let batch: AssetRecord[] = [];
  let batchBase64Bytes = 0;

  const flushBatch = async () => {
    if (batch.length === 0) return;
    const payload = batch.map((a) => ({
      key: a.hash,
      value: a.base64,
      metadata: { contentType: a.contentType },
      base64: true,
    }));
    await cfAssetRequest("/pages/assets/upload", jwt, payload);
    const rawMb = batch.reduce((s, a) => s + a.byteLength, 0) / (1024 * 1024);
    uploadedBytes += batch.reduce((s, a) => s + a.byteLength, 0);
    console.log(`  ✓ Uploaded batch of ${batch.length} file(s) (${rawMb.toFixed(2)} MB)`);
    batch = [];
    batchBase64Bytes = 0;
  };

  for (const asset of toUpload) {
    if (
      batch.length > 0 &&
      (batch.length >= MAX_BATCH_FILES ||
        batchBase64Bytes + asset.base64.length > MAX_BATCH_BYTES)
    ) {
      await flushBatch();
    }
    batch.push(asset);
    batchBase64Bytes += asset.base64.length;
  }
  await flushBatch();

  await cfAssetRequest("/pages/assets/upsert-hashes", jwt, {
    hashes: allHashes,
  });

  const manifest: Record<string, string> = {};
  for (const asset of assets) {
    manifest[asset.urlPath] = asset.hash;
  }
  const manifestOut = join(audioDir, ".manifest.json");
  writeFileSync(manifestOut, JSON.stringify(manifest, null, 2), "utf8");

  console.log(
    `✓ Done! Manifest written (${Object.keys(manifest).length} entries). Uploaded: ${(uploadedBytes / (1024 * 1024)).toFixed(2)} MB.`
  );
}

main().catch((err) => {
  console.error("Failed to upload Cloudflare audio assets:", err);
  process.exit(1);
});
