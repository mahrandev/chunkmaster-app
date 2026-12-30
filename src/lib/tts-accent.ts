export type TtsAccent = "en-US" | "en-GB";

export const DEFAULT_TTS_ACCENT: TtsAccent = "en-US";
export const TTS_ACCENT_STORAGE_KEY = "chunkmaster_tts_accent";

export interface TtsAccentOption {
  code: TtsAccent;
  shortLabel: "US" | "UK";
  labelEn: string;
  labelAr: string;
}

export const TTS_ACCENT_OPTIONS: ReadonlyArray<TtsAccentOption> = [
  {
    code: "en-US",
    shortLabel: "US",
    labelEn: "American (US)",
    labelAr: "أمريكي (US)",
  },
  {
    code: "en-GB",
    shortLabel: "UK",
    labelEn: "British (UK)",
    labelAr: "بريطاني (UK)",
  },
];

export function normalizeTtsAccent(lang?: string | null): TtsAccent {
  if (!lang) return DEFAULT_TTS_ACCENT;
  const normalized = lang.trim().toLowerCase();
  if (
    normalized.startsWith("en-gb") ||
    normalized.startsWith("en_gb") ||
    normalized === "uk" ||
    normalized === "gb" ||
    normalized === "british"
  ) {
    return "en-GB";
  }
  return "en-US";
}

export function getTtsAccent(): TtsAccent {
  if (typeof window === "undefined") return DEFAULT_TTS_ACCENT;
  try {
    const saved = window.localStorage.getItem(TTS_ACCENT_STORAGE_KEY);
    return saved === "en-GB" ? "en-GB" : DEFAULT_TTS_ACCENT;
  } catch {
    return DEFAULT_TTS_ACCENT;
  }
}

export function setTtsAccent(accent: TtsAccent): void {
  if (typeof window === "undefined") return;
  const normalized = normalizeTtsAccent(accent);
  try {
    window.localStorage.setItem(TTS_ACCENT_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage quota or private-browsing errors
  }
  window.dispatchEvent(new CustomEvent("chunkmaster-tts-settings-changed"));
}
