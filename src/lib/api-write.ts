import { isAllowedOrigin } from "./request-origin";

const KiB = 1024;
const normalLimit = 128 * KiB;

function bodyLimit(request: Request) {
  const path = new URL(request.url).pathname.replace(/\/$/, "");
  switch (path) {
    case "/api/migrate": return 4_500_000;
    case "/api/cards/bulk": return 3 * 1024 * KiB;
    case "/api/user/profile": return 2 * 1024 * KiB;
    case "/api/tts":
    case "/api/study-plan":
    case "/api/ai/generate":
    case "/api/ai/translate":
    case "/api/ai/explain": return 32 * KiB;
    default: return normalLimit;
  }
}

// Run before session resolution. OAuth, Discord and cron use separate protocols.
export function rejectUnsafeWrite(request: Request, requireOriginInProd = false) {
  if (!isAllowedOrigin(request, { requireOriginInProd })) {
    return Response.json({ error: "Forbidden origin" }, { status: 403 });
  }
  const length = request.headers.get("content-length");
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > bodyLimit(request))) {
    return Response.json({ error: "Request body too large" }, { status: 413 });
  }
  return null;
}

// Count bytes even for streamed bodies without Content-Length. Never parse a prefix.
export async function readApiText(request: Request): Promise<string> {
  const reader = request.body?.getReader();
  if (!reader) return "";
  const decoder = new TextDecoder();
  let remaining = bodyLimit(request);
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      remaining -= value.byteLength;
      if (remaining < 0) {
        await reader.cancel();
        throw new RangeError("Request body too large");
      }
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export async function readApiJson(request: Request): Promise<unknown> {
  return JSON.parse(await readApiText(request));
}
