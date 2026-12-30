"use client";

export interface CachedUserSettingsResponse {
  cardCount: number;
  preferences: {
    userId?: string;
    theme: string;
    language: string;
    showArabicAlways: boolean;
    reminderEnabled: boolean;
    reminderTime: string;
    seenHelpKeys: string;
  };
}

const STORAGE_KEY = "cm_user_settings_v1";
const CACHE_TTL_MS = 5 * 60 * 1000;

let memoryCache: { data: CachedUserSettingsResponse; expiresAt: number } | null = null;
let inflightRequest: Promise<CachedUserSettingsResponse | null> | null = null;

function readSessionStorage(): {
  data: CachedUserSettingsResponse;
  expiresAt: number;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      data?: CachedUserSettingsResponse;
      expiresAt?: number;
    } | null;
    if (
      !parsed ||
      !parsed.data ||
      typeof parsed.expiresAt !== "number" ||
      Date.now() >= parsed.expiresAt
    ) {
      window.sessionStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return { data: parsed.data, expiresAt: parsed.expiresAt };
  } catch {
    return null;
  }
}

function writeCache(data: CachedUserSettingsResponse): void {
  const entry = { data, expiresAt: Date.now() + CACHE_TTL_MS };
  memoryCache = entry;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

/**
 * Fetches `/api/settings` with single-flight deduplication plus memory and
 * `sessionStorage` caching (5-minute TTL) so LanguageProvider, help preferences,
 * and Settings share one request per session.
 */
export async function fetchUserSettingsCached(
  options: { forceRefresh?: boolean } = {}
): Promise<CachedUserSettingsResponse | null> {
  if (!options.forceRefresh) {
    if (memoryCache && Date.now() < memoryCache.expiresAt) {
      return memoryCache.data;
    }
    const stored = readSessionStorage();
    if (stored) {
      memoryCache = stored;
      return stored.data;
    }
    if (inflightRequest) {
      return inflightRequest;
    }
  }

  const request = fetch("/api/settings")
    .then(async (res) => {
      if (!res.ok) return null;
      const json = (await res.json()) as CachedUserSettingsResponse;
      if (!json || typeof json !== "object" || !json.preferences) {
        return null;
      }
      writeCache(json);
      return json;
    })
    .catch(() => null)
    .finally(() => {
      if (inflightRequest === request) {
        inflightRequest = null;
      }
    });

  inflightRequest = request;
  return request;
}

export function patchUserSettingsCache(
  partial: Partial<CachedUserSettingsResponse["preferences"]>
): void {
  const current =
    (memoryCache && Date.now() < memoryCache.expiresAt ? memoryCache.data : null) ??
    readSessionStorage()?.data;
  if (!current) return;
  writeCache({
    ...current,
    preferences: {
      ...current.preferences,
      ...partial,
    },
  });
}

export function invalidateUserSettingsCache(): void {
  memoryCache = null;
  inflightRequest = null;
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
