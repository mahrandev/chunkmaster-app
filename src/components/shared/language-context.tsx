"use client";

import React, { createContext, useContext, useState, useEffect, useTransition } from "react";
import { useSession } from "next-auth/react";
import en from "@/locales/en.json";
import ar from "@/locales/ar.json";
import {
  fetchUserSettingsCached,
  patchUserSettingsCache,
} from "@/lib/settings-client-cache";

type Locale = "en" | "ar";

// Locale dictionary bundle (updated for podcast script controls)
const locales = { en, ar };

const updateDocumentAttributes = (loc: Locale) => {
  if (typeof document !== "undefined") {
    document.documentElement.lang = loc;
    document.documentElement.dir = loc === "ar" ? "rtl" : "ltr";
  }
};

interface LanguageContextType {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  showArabicAlways: boolean;
  setShowArabicAlways: (value: boolean) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  isRTL: boolean;
  isPending: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

interface LanguageProviderProps {
  children: React.ReactNode;
  defaultLocale?: Locale;
}

export function LanguageProvider({ children, defaultLocale = "en" }: LanguageProviderProps) {
  const [locale, setLocaleState] = useState<Locale>(defaultLocale);
  const [showArabicAlways, setShowArabicAlwaysState] = useState<boolean>(false);
  const [isPending, startTransition] = useTransition();
  const { status } = useSession();

  // 1. Initial load from localStorage / Cookie
  useEffect(() => {
    let savedLocale = localStorage.getItem("chunkmaster_language") as Locale;
    if (!savedLocale) {
      const match = document.cookie.match(/(?:^|;\s*)chunkmaster_language=(en|ar)(?:;|$)/);
      if (match) {
        savedLocale = match[1] as Locale;
      }
    }

    const activeLocale: Locale =
      savedLocale === "en" || savedLocale === "ar" ? savedLocale : defaultLocale;

    updateDocumentAttributes(activeLocale);
    if (activeLocale !== defaultLocale) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocaleState(activeLocale);
    }

    const savedShowAr = localStorage.getItem("chunkmaster_show_arabic_always") === "true";
    if (savedShowAr) {
      setShowArabicAlwaysState(true);
    }

    document.cookie = `chunkmaster_language=${activeLocale}; path=/; max-age=31536000; SameSite=Lax`;

    // 2. Fetch from DB only when Auth.js confirms a live session (deduplicated via cache).
    if (status !== "authenticated") return;

    fetchUserSettingsCached()
      .then((data) => {
        if (!data?.preferences) return;
        const dbLang = data.preferences.language as Locale;
        if (dbLang === "en" || dbLang === "ar") {
          if (dbLang !== activeLocale) {
            setLocaleState(dbLang);
            localStorage.setItem("chunkmaster_language", dbLang);
            document.cookie = `chunkmaster_language=${dbLang}; path=/; max-age=31536000; SameSite=Lax`;
            updateDocumentAttributes(dbLang);
          }
        }
        if (typeof data.preferences.showArabicAlways === "boolean") {
          const dbShowAr = data.preferences.showArabicAlways;
          setShowArabicAlwaysState(dbShowAr);
          localStorage.setItem("chunkmaster_show_arabic_always", String(dbShowAr));
        }
      })
      .catch(() => {
        // Silently ignore — session may be expired or revoked
      });
  }, [defaultLocale, status]);


  const setLocale = (newLocale: Locale) => {
    startTransition(async () => {
      setLocaleState(newLocale);
      localStorage.setItem("chunkmaster_language", newLocale);
      document.cookie = `chunkmaster_language=${newLocale}; path=/; max-age=31536000; SameSite=Lax`;
      updateDocumentAttributes(newLocale);

      // Save to database only when user is authenticated
      if (status !== "authenticated") return;

      try {
        const res = await fetch("/api/settings", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ language: newLocale }),
        });
        if (res.ok) {
          patchUserSettingsCache({ language: newLocale });
        } else {
          console.warn("Failed to sync language to server");
        }
      } catch (err) {
        console.warn("Failed to sync language to server:", err);
      }
    });
  };

  const setShowArabicAlways = (nextValue: boolean) => {
    setShowArabicAlwaysState(nextValue);
    if (typeof window !== "undefined") {
      localStorage.setItem("chunkmaster_show_arabic_always", String(nextValue));
    }

    if (status !== "authenticated") return;

    void fetch("/api/settings", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ showArabicAlways: nextValue }),
    })
      .then((res) => {
        if (res.ok) patchUserSettingsCache({ showArabicAlways: nextValue });
      })
      .catch(() => {});
  };

  // Shared key-resolution helper — avoids duplicating traversal + param logic
  function resolveKey(
    dict: Record<string, unknown>,
    key: string,
    params?: Record<string, string | number>
  ): string | null {
    const keys = key.split(".");
    let value: unknown = dict;
    for (const k of keys) {
      if (value && typeof value === "object" && k in (value as object)) {
        value = (value as Record<string, unknown>)[k];
      } else {
        return null;
      }
    }
    if (typeof value !== "string") return null;
    if (params) {
      let result = value;
      for (const [pKey, pVal] of Object.entries(params)) {
        // Use replaceAll to avoid RegExp injection if pKey contains special chars
        result = result.replaceAll(`{${pKey}}`, String(pVal));
      }
      return result;
    }
    return value;
  }

  const t = (key: string, params?: Record<string, string | number>): string => {
    const dict = locales[locale] as Record<string, unknown>;
    return (
      resolveKey(dict, key, params) ??
      resolveKey(locales.en as Record<string, unknown>, key, params) ??
      key
    );
  };

  const isRTL = locale === "ar";

  return (
    <LanguageContext.Provider
      value={{
        locale,
        setLocale,
        showArabicAlways,
        setShowArabicAlways,
        t,
        isRTL,
        isPending,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
}
