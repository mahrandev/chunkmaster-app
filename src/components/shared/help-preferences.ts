import {
  fetchUserSettingsCached,
  patchUserSettingsCache,
} from "@/lib/settings-client-cache";

export interface CachedPreferences {
  isGuest: boolean;
  seenHelpKeys: string[];
}

let cachedPrefsPromise: Promise<CachedPreferences> | null = null;
let cachedPrefs: CachedPreferences | null = null;

/**
 * Retrieves preferences with promise-based single-flight deduplication backed
 * by the shared `/api/settings` client cache.
 * Pass `isAuthenticated` from session state so NextAuth v5 HttpOnly cookies
 * never trigger unnecessary guest requests.
 */
export async function getCachedPreferences(
  isAuthenticated?: boolean
): Promise<CachedPreferences> {
  if (isAuthenticated === false) {
    return { isGuest: true, seenHelpKeys: [] };
  }

  if (cachedPrefs) {
    if (cachedPrefs.isGuest && isAuthenticated === true) {
      cachedPrefs = null;
      cachedPrefsPromise = null;
    } else {
      return cachedPrefs;
    }
  }
  if (cachedPrefsPromise) return cachedPrefsPromise;

  if (isAuthenticated === undefined) {
    const hasLegacyCookie =
      typeof document !== "undefined" &&
      (document.cookie.includes("next-auth.session-token") ||
        document.cookie.includes("__Secure-next-auth.session-token"));
    if (!hasLegacyCookie) {
      cachedPrefs = { isGuest: true, seenHelpKeys: [] };
      return cachedPrefs;
    }
  }

  cachedPrefsPromise = fetchUserSettingsCached()
    .then((data) => {
      if (!data?.preferences) {
        return { isGuest: true, seenHelpKeys: [] };
      }
      let seenHelpKeys: string[] = [];
      try {
        const parsed = JSON.parse(data.preferences.seenHelpKeys || "[]");
        if (Array.isArray(parsed)) {
          seenHelpKeys = parsed.filter((key): key is string => typeof key === "string");
        }
      } catch (err) {
        console.error("Error parsing seenHelpKeys, resetting to empty array:", err);
      }
      cachedPrefs = {
        isGuest: false,
        seenHelpKeys,
      };
      return cachedPrefs;
    })
    .catch(() => {
      cachedPrefs = { isGuest: true, seenHelpKeys: [] };
      return cachedPrefs;
    })
    .finally(() => {
      cachedPrefsPromise = null;
    });

  return cachedPrefsPromise;
}

export async function markHelpKeyAsSeen(pageKey: string, version: number) {
  const versionedKey = `${pageKey}_v${version}`;
  const prefs = await getCachedPreferences();

  if (prefs.isGuest) {
    const storageKey = `chunkmaster_helpSeen_${pageKey}_v${version}`;
    localStorage.setItem(storageKey, "true");
    return;
  }

  if (prefs.seenHelpKeys.includes(versionedKey)) return;

  const updatedKeys = [...prefs.seenHelpKeys, versionedKey];
  prefs.seenHelpKeys = updatedKeys;
  const serialized = JSON.stringify(updatedKeys);
  patchUserSettingsCache({ seenHelpKeys: serialized });

  try {
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seenHelpKeys: serialized }),
    });
  } catch (err) {
    console.error("Failed to sync seen help key to the cloud:", err);
  }
}

export async function markUpdateAsSeen(version: string) {
  const versionedKey = `whats_new_v${version}`;
  const prefs = await getCachedPreferences();

  localStorage.setItem("chunkmaster_last_seen_update", version);

  if (prefs.isGuest) return;
  if (prefs.seenHelpKeys.includes(versionedKey)) return;

  const updatedKeys = [...prefs.seenHelpKeys, versionedKey];
  prefs.seenHelpKeys = updatedKeys;
  const serialized = JSON.stringify(updatedKeys);
  patchUserSettingsCache({ seenHelpKeys: serialized });

  try {
    await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ seenHelpKeys: serialized }),
    });
  } catch (err) {
    console.error("Failed to sync seen update to the cloud:", err);
  }
}
