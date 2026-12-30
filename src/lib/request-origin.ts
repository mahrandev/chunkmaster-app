export interface AllowedOriginOptions {
  requireOriginInProd?: boolean;
}

/** Match the public host exactly. Never extend trust to a list of forwarded hosts. */
export function isAllowedOrigin(req: Request, options?: AllowedOriginOptions): boolean {
  if (process.env.NODE_ENV !== "production") return true;
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return false;
  const origin = req.headers.get("origin");
  const source = origin ?? req.headers.get("referer");
  if (!source) {
    return !options?.requireOriginInProd && !req.headers.has("cookie") &&
      (process.env.VERCEL !== "1" || site === "same-origin");
  }
  try {
    const target = new URL(req.url);
    const host = req.headers.get("host")?.trim().toLowerCase() ?? target.host;
    const protocol = process.env.VERCEL === "1" ? "https:" : target.protocol;
    const sender = new URL(source);
    return sender.protocol === protocol && sender.host === host &&
      !sender.username && !sender.password && (origin === null || origin === sender.origin);
  } catch {
    return false;
  }
}
