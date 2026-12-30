/** Only rewrite standard Neon endpoint hosts. Never change local or custom PostgreSQL URLs. */
export function runtimeDatabaseUrl(connection: string): string {
  if (!connection) return connection;
  const url = new URL(connection);
  const [endpoint, ...domain] = url.hostname.split(".");
  if (!/^ep-[a-z0-9-]+$/.test(endpoint) || endpoint.endsWith("-pooler") ||
      !url.hostname.endsWith(".neon.tech") || (url.port && url.port !== "5432")) {
    return connection;
  }
  url.hostname = [endpoint + "-pooler", ...domain].join(".");
  return url.toString();
}

export function migrationDatabaseUrl(connection?: string, direct?: string): string | undefined {
  if (!connection) return connection;
  const runtime = new URL(connection);
  // A local test or preview must never inherit a different branch's DIRECT_URL.
  if (!runtime.hostname.endsWith(".neon.tech") || !runtime.hostname.startsWith("ep-")) return connection;
  runtime.hostname = runtime.hostname.replace(/-pooler\./, ".");
  if (direct) {
    const candidate = new URL(direct);
    if (candidate.host === runtime.host && candidate.pathname === runtime.pathname) return direct;
  }
  return runtime.toString();
}
