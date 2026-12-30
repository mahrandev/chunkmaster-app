// Non-sensitive client/server session hint helpers.
// SECURITY: `cm_has_session=1` is NEVER used for server-side authorization;
// every protected API route still verifies the real HttpOnly Auth.js session via `auth()`.
// It only prevents brand-new campaign guests from firing needless `/api/auth/session` or `/api/tts` calls.

export const SESSION_HINT_COOKIE = "cm_has_session";
export const EVER_AUTHED_STORAGE_KEY = "cm_ever_authed";
const SESSION_HINT_MAX_AGE_SEC = 60 * 60 * 24 * 30; // 30 days

export function hasSessionHintCookie(): boolean {
  if (typeof document === "undefined") return true;
  try {
    return document.cookie
      .split(";")
      .some((part) => part.trim() === `${SESSION_HINT_COOKIE}=1`);
  } catch {
    return false;
  }
}

export function setSessionHintCookie(): void {
  if (typeof document === "undefined") return;
  try {
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${SESSION_HINT_COOKIE}=1; Path=/; Max-Age=${SESSION_HINT_MAX_AGE_SEC}; SameSite=Lax${secure}`;
    window.localStorage.setItem(EVER_AUTHED_STORAGE_KEY, "1");
  } catch {
    // Ignore storage/cookie errors
  }
}

export function clearSessionHintCookie(): void {
  if (typeof document === "undefined") return;
  try {
    document.cookie = `${SESSION_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
    window.localStorage.removeItem(EVER_AUTHED_STORAGE_KEY);
  } catch {
    // Ignore storage/cookie errors
  }
}

export function hasEverAuthenticated(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(EVER_AUTHED_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function isCampaignGuestEntry(): boolean {
  if (typeof window === "undefined") return false;
  if (hasSessionHintCookie() || hasEverAuthenticated()) return false;
  const pathname = window.location.pathname;
  if (pathname === "/login") return false;
  const search = window.location.search;
  if (
    search.includes("code=") ||
    search.includes("state=") ||
    search.includes("auth=")
  ) {
    return false;
  }
  return search.includes("utm_source=") || search.includes("ref=campaign");
}

export function buildSessionHintSetCookieHeader(isSecure = true): string {
  const secure = isSecure ? "; Secure" : "";
  return `${SESSION_HINT_COOKIE}=1; Path=/; Max-Age=${SESSION_HINT_MAX_AGE_SEC}; SameSite=Lax${secure}`;
}

export function buildSessionHintClearCookieHeader(): string {
  return `${SESSION_HINT_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}
