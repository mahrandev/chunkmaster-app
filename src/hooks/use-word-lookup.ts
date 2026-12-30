"use client";

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { sanitizeArabicTranslation } from "@/lib/ai-translation";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import { createNewCardFields } from "@/lib/srs";
import { speak } from "@/lib/tts";
import { getTtsAccent, type TtsAccent } from "@/lib/tts-accent";
import { normalizeWordType } from "@/lib/word-type";

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

export interface WordLookupData {
  translationAr: string;
  meaning: string;
  ipa: string;
  wordType: string;
  example: string;
}

interface TranslationResponse extends WordLookupData {
  error?: string;
}

export interface UseWordLookupOptions {
  isGuest: boolean;
  category: string;
  t: TranslateFn;
}

/**
 * Shared interactive word/phrase lookup hook for Reading and Podcasts.
 * Includes a session-scoped cache keyed by `normalizeChunkKey(chunk)` to avoid
 * duplicate `/api/ai/translate` calls when tapping the same word again.
 */
export function useWordLookup({ isGuest, category, t }: UseWordLookupOptions) {
  const [lookupWord, setLookupWord] = useState<string>("");
  const [lookupData, setLookupData] = useState<WordLookupData | null>(null);
  const [contextExample, setContextExample] = useState<string>("");
  const [loadingLookup, setLoadingLookup] = useState<boolean>(false);
  const [showTranslator, setShowTranslator] = useState<boolean>(false);
  const [savingCard, setSavingCard] = useState<boolean>(false);
  const [isSavedInLibrary, setIsSavedInLibrary] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [authRequired, setAuthRequired] = useState<boolean>(false);
  const sessionCacheRef = useRef<Map<string, WordLookupData>>(new Map());
  const requestIdRef = useRef(0);

  const checkIfSavedInLibrary = useCallback(
    async (targetChunk: string, reqId: number) => {
      const key = normalizeChunkKey(targetChunk);
      if (!key) return;
      try {
        if (isGuest) {
          const { getGuestDb } = await import("@/lib/db/guest-db");
          const db = getGuestDb();
          if (typeof db.guestCards?.toArray !== "function") return;
          const allCards = await db.guestCards.toArray();
          if (requestIdRef.current !== reqId) return;
          if (allCards.some((c) => normalizeChunkKey(c.chunk) === key)) {
            setIsSavedInLibrary(true);
          }
          return;
        }

        const res = await fetch("/api/cards/check", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chunks: [targetChunk.trim()] }),
        });
        if (!res.ok || requestIdRef.current !== reqId) return;
        const data = (await res.json().catch(() => ({}))) as {
          saved?: Record<string, unknown>;
        };
        if (requestIdRef.current !== reqId) return;
        if (data.saved && Boolean(data.saved[key])) {
          setIsSavedInLibrary(true);
        }
      } catch {
        // Non-critical lookup failure
      }
    },
    [isGuest]
  );

  const lookupChunk = useCallback(
    async (rawChunk: string, fallbackExample?: string) => {
      const cleanedChunk = rawChunk.replace(/\s+/g, " ").trim();
      if (!cleanedChunk) return;

      const reqId = requestIdRef.current + 1;
      requestIdRef.current = reqId;

      setIsSavedInLibrary(false);
      setLookupWord(cleanedChunk);
      setContextExample(fallbackExample?.trim() ?? "");
      setShowTranslator(true);
      setErrorMsg("");
      setAuthRequired(false);

      if (isGuest) {
        setLookupData(null);
        setLoadingLookup(false);
        setAuthRequired(true);
        void checkIfSavedInLibrary(cleanedChunk, reqId);
        return;
      }

      const cacheKey = normalizeChunkKey(cleanedChunk);
      const cached = cacheKey ? sessionCacheRef.current.get(cacheKey) : undefined;
      if (cached) {
        setLookupData(cached);
        setLoadingLookup(false);
        void checkIfSavedInLibrary(cleanedChunk, reqId);
        return;
      }

      setLookupData(null);
      setLoadingLookup(true);
      void checkIfSavedInLibrary(cleanedChunk, reqId);

      try {
        const res = await fetch("/api/ai/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chunk: cleanedChunk }),
        });

        if (requestIdRef.current !== reqId) return;

        if (res.status === 401) {
          setLookupData(null);
          setErrorMsg("");
          setAuthRequired(true);
          return;
        }

        if (!res.ok) {
          let errMsg = "Failed to fetch translation";
          try {
            const data = (await res.json()) as Partial<TranslationResponse>;
            if (data && data.error) {
              errMsg = data.error;
            }
          } catch {}
          throw new Error(errMsg);
        }

        const data = (await res.json()) as WordLookupData;
        if (requestIdRef.current !== reqId) return;
        const normalized: WordLookupData = {
          ...data,
          translationAr: data.translationAr
            ? sanitizeArabicTranslation(data.translationAr)
            : "",
        };
        if (cacheKey) {
          sessionCacheRef.current.set(cacheKey, normalized);
        }
        setLookupData(normalized);
      } catch (err: unknown) {
        if (requestIdRef.current !== reqId) return;
        console.error("Lookup failed:", err);
        setErrorMsg(
          err instanceof Error ? err.message : "Failed to fetch translation"
        );
        setLookupData(null);
      } finally {
        if (requestIdRef.current === reqId) {
          setLoadingLookup(false);
        }
      }
    },
    [checkIfSavedInLibrary, isGuest]
  );

  const handleAddToLibrary = useCallback(async () => {
    if (!lookupWord || !lookupData) return;
    setSavingCard(true);
    const meaningEn =
      lookupData.meaning?.trim() || lookupData.translationAr?.trim() || lookupWord;
    const meaningAr = lookupData.translationAr
      ? sanitizeArabicTranslation(lookupData.translationAr) || null
      : null;
    const finalExample = lookupData.example?.trim() || contextExample || null;

    try {
      if (isGuest) {
        const { getGuestDb, generateGuestId } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        const key = normalizeChunkKey(lookupWord);
        const allCards =
          typeof db.guestCards.toArray === "function"
            ? await db.guestCards.toArray()
            : [];
        const existing = allCards.find((c) => normalizeChunkKey(c.chunk) === key);

        if (existing) {
          toast.info(t("vocabulary.alreadyInFsrs"));
        } else {
          const fsrs = createNewCardFields();
          const nowIso = new Date().toISOString();
          await db.guestCards.add({
            id: generateGuestId(),
            chunk: lookupWord,
            meaning: meaningEn,
            meaningAr,
            example: finalExample,
            ipa: lookupData.ipa || null,
            wordType: normalizeWordType(lookupData.wordType),
            tense: "N/A",
            language: "en-US",
            category,
            fsrsState: fsrs.fsrsState,
            stability: fsrs.stability,
            difficulty: fsrs.difficulty,
            elapsedDays: fsrs.elapsedDays,
            scheduledDays: fsrs.scheduledDays,
            reps: fsrs.reps,
            lapses: fsrs.lapses,
            learningSteps: fsrs.learningSteps,
            due: fsrs.due.toISOString(),
            createdAt: nowIso,
            updatedAt: nowIso,
          });
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("chunkmaster-due-changed"));
          }
          toast.success(t("reading.savedLocally"));
        }
      } else {
        const res = await fetch("/api/cards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chunk: lookupWord,
            meaning: meaningEn,
            meaningAr,
            example: finalExample,
            ipa: lookupData.ipa || null,
            wordType: normalizeWordType(lookupData.wordType),
            tense: "N/A",
            category,
          }),
        });

        if (!res.ok) {
          throw new Error("Failed to save card");
        }

        const data = (await res.json().catch(() => ({}))) as {
          alreadyExists?: boolean;
        };
        if (res.status === 201 && !data.alreadyExists) {
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("chunkmaster-due-changed"));
          }
          toast.success(t("reading.addedSuccess"));
        } else {
          toast.info(t("vocabulary.alreadyInFsrs"));
        }
      }
      setIsSavedInLibrary(true);
    } catch (err) {
      console.error("Save card failed:", err);
      toast.error(t("cards.saveError"));
    } finally {
      setSavingCard(false);
    }
  }, [category, contextExample, isGuest, lookupData, lookupWord, t]);

  const handleTTS = useCallback(
    (accent?: TtsAccent) => {
      if (lookupWord) {
        speak(lookupWord, accent ?? getTtsAccent());
      }
    },
    [lookupWord]
  );

  const closeLookup = useCallback(() => {
    requestIdRef.current += 1;
    setShowTranslator(false);
    setLookupData(null);
    setLookupWord("");
    setContextExample("");
    setErrorMsg("");
    setLoadingLookup(false);
  }, []);

  return {
    lookupWord,
    setLookupWord,
    lookupData,
    setLookupData,
    loadingLookup,
    showTranslator,
    setShowTranslator,
    savingCard,
    isSavedInLibrary,
    errorMsg,
    authRequired,
    lookupChunk,
    handleAddToLibrary,
    handleTTS,
    closeLookup,
  };
}
