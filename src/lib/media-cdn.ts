// Reversible static media CDN resolver (defaults to OFF so local behavior stays unchanged).
// Flip NEXT_PUBLIC_STATIC_MEDIA_CDN_ENABLED="true" with a verified HTTPS base URL
// to serve /audio/* and /covers/* directly from Cloudflare Pages / static CDN.

const ALLOWED_MEDIA_PREFIXES = ["/audio/", "/covers/"] as const;

function normalizeBaseUrl(raw?: string | null): string | null {
  const trimmed = (raw ?? "").trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) {
      return null;
    }
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, "");
  } catch {
    return null;
  }
}

// Next inlines public browser settings only when accessed by literal name.
function publicMediaEnv() {
  return {
    NEXT_PUBLIC_STATIC_MEDIA_CDN_ENABLED: process.env.NEXT_PUBLIC_STATIC_MEDIA_CDN_ENABLED,
    NEXT_PUBLIC_STATIC_MEDIA_CDN_URL: process.env.NEXT_PUBLIC_STATIC_MEDIA_CDN_URL,
    NEXT_PUBLIC_AUDIO_CDN_URL: process.env.NEXT_PUBLIC_AUDIO_CDN_URL,
  };
}

export function isStaticMediaCdnEnabled(
  env: Record<string, string | undefined> = publicMediaEnv()
): boolean {
  return getStaticMediaCdnBaseUrl(env) !== null;
}

export function getStaticMediaCdnBaseUrl(
  env: Record<string, string | undefined> = publicMediaEnv()
): string | null {
  if (env.NEXT_PUBLIC_STATIC_MEDIA_CDN_ENABLED !== "true") {
    return null;
  }
  return (
    normalizeBaseUrl(env.NEXT_PUBLIC_STATIC_MEDIA_CDN_URL) ??
    normalizeBaseUrl(env.NEXT_PUBLIC_AUDIO_CDN_URL)
  );
}

export function resolveStaticMediaUrl(
  rawPath: string,
  override?: { enabled?: boolean; baseUrl?: string | null }
): string {
  if (!rawPath || /^https?:\/\//i.test(rawPath) || rawPath.startsWith("blob:") || rawPath.startsWith("data:")) {
    return rawPath;
  }
  const normalizedPath = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  if (normalizedPath.startsWith("/audio/placement/")) return rawPath;
  if (!ALLOWED_MEDIA_PREFIXES.some((prefix) => normalizedPath.startsWith(prefix))) {
    return rawPath;
  }
  const baseUrl =
    override !== undefined
      ? override.enabled
        ? normalizeBaseUrl(override.baseUrl)
        : null
      : getStaticMediaCdnBaseUrl();
  if (!baseUrl) {
    return normalizedPath;
  }
  return `${baseUrl}${normalizedPath}`;
}
