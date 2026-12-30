import { track } from "@vercel/analytics";

export type AnalyticsEventName =
  | "placement_test_started"
  | "placement_test_completed"
  | "track_exam_started"
  | "track_exam_completed"
  | "certificate_shared"
  | "shadowing_played"
  | "card_created"
  | "study_session_completed"
  | "guest_migrated"
  | "guest_cta_clicked"
  | "pwa_installed"
  | "utm_captured"
  | "entry_gate_selected"
  | "level_switched"
  | "lesson_completed_100"
  | "listening_played"
  | "vocab_unit_completed"
  | "weekly_ai_exam_generated"
  | "weekly_ai_exam_completed"
  | "landing_start_view";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const UTM_KEYS = [
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_content",
  "utm_term",
  "ref",
] as const;

const UTM_SESSION_LOGGED_KEY = "chunkmaster_utm_logged";
const UTM_FIRST_STORAGE_KEY = "chunkmaster_utm_first";
const UTM_LAST_STORAGE_KEY = "chunkmaster_utm_last";

export function isValidGaId(id?: string): id is string {
  return typeof id === "string" && /^(G|GT)-[A-Z0-9]{4,20}$/i.test(id);
}

export function trackEvent(
  name: AnalyticsEventName,
  props?: Record<string, string | number | boolean>
): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    track(name, props);
  } catch {
    // Analytics must never interrupt UX.
  }

  try {
    if (typeof window.gtag === "function") {
      window.gtag("event", name, props ?? {});
    }
  } catch {
    // Ignore third-party script errors.
  }
}

export function captureUtmAttribution(): Record<string, string> | null {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const params = new URLSearchParams(window.location.search);
    const captured: Record<string, string> = {};

    for (const key of UTM_KEYS) {
      const value = params.get(key)?.trim();
      if (value) {
        captured[key] = value.slice(0, 120);
      }
    }

    if (Object.keys(captured).length === 0) {
      return null;
    }

    const payload = JSON.stringify({
      ...captured,
      landingPath: window.location.pathname,
      capturedAt: new Date().toISOString(),
    });

    window.localStorage.setItem(UTM_LAST_STORAGE_KEY, payload);
    if (!window.localStorage.getItem(UTM_FIRST_STORAGE_KEY)) {
      window.localStorage.setItem(UTM_FIRST_STORAGE_KEY, payload);
    }

    if (!window.sessionStorage.getItem(UTM_SESSION_LOGGED_KEY)) {
      window.sessionStorage.setItem(UTM_SESSION_LOGGED_KEY, "1");
      trackEvent("utm_captured", captured);
    }

    return captured;
  } catch {
    return null;
  }
}
