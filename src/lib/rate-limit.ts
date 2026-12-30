import type { NextRequest } from "next/server";

export interface SlidingWindowRateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  maxEntries?: number;
}

export interface SlidingWindowRateLimiter {
  isRateLimited: (key: string, now?: number) => boolean;
  reset: () => void;
}

/**
 * Prefer Vercel's client address on Vercel. Other deployments need trusted proxy headers.
 */
export function getClientIp(req: NextRequest): string {
  if (process.env.VERCEL === "1") {
    const address = req.headers.get("x-vercel-forwarded-for")?.split(",", 1)[0].trim();
    if (address) return address;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }

  return "local";
}

/**
 * Creates a bounded in-memory sliding-window rate limiter.
 * Prunes expired entries and evicts oldest keys when `maxEntries` is exceeded
 * so high-cardinality floods cannot grow memory unboundedly.
 */
export function createSlidingWindowRateLimiter(
  options: SlidingWindowRateLimiterOptions
): SlidingWindowRateLimiter {
  const { windowMs, maxRequests, maxEntries = 2000 } = options;
  const timestampsByKey = new Map<string, number[]>();

  function pruneExpired(windowStart: number) {
    for (const [entryKey, timestamps] of timestampsByKey.entries()) {
      if (timestamps.every((ts) => ts <= windowStart)) {
        timestampsByKey.delete(entryKey);
      }
    }
  }

  function evictOldestIfNeeded() {
    while (timestampsByKey.size > maxEntries) {
      const oldestKey = timestampsByKey.keys().next().value;
      if (oldestKey === undefined) break;
      timestampsByKey.delete(oldestKey);
    }
  }

  return {
    isRateLimited(key: string, now = Date.now()): boolean {
      const windowStart = now - windowMs;
      const existing = timestampsByKey.get(key) ?? [];
      const recent = existing.filter((ts) => ts > windowStart);

      if (recent.length >= maxRequests) {
        timestampsByKey.delete(key);
        timestampsByKey.set(key, recent);
        return true;
      }

      recent.push(now);
      timestampsByKey.delete(key);
      timestampsByKey.set(key, recent);

      if (timestampsByKey.size > maxEntries) {
        pruneExpired(windowStart);
        evictOldestIfNeeded();
      }

      return false;
    },
    reset(): void {
      timestampsByKey.clear();
    },
  };
}
