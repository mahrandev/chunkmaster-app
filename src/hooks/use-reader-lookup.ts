import { useState } from "react";
import { toast } from "sonner";
import { ReadingItem } from "@/types";
import { speak } from "@/lib/tts";
import { getTtsAccent, type TtsAccent } from "@/lib/tts-accent";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import { normalizeWordType } from "@/lib/word-type";

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

interface TranslationData {
  translationAr: string;
  meaning: string;
  ipa: string;
  wordType: string;
  example: string;
}

interface TranslationResponse extends TranslationData {
  error?: string;
}

interface UseReaderLookupProps {
  isGuest: boolean;
  item: ReadingItem;
  t: TranslateFn;
  selectedChunk: string;
  setSelectedChunk: (chunk: string) => void;
}

export function useReaderLookup({
  isGuest,
  item,
  t,
  selectedChunk,
  setSelectedChunk,
}: UseReaderLookupProps) {
  const [lookupWord, setLookupWord] = useState<string>("");
  const [lookupData, setLookupData] = useState<TranslationData | null>(null);
  const [loadingLookup, setLoadingLookup] = useState<boolean>(false);
  const [showTranslator, setShowTranslator] = useState<boolean>(false);
  const [savingCard, setSavingCard] = useState<boolean>(false);
  const [isSavedInLibrary, setIsSavedInLibrary] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [authRequired, setAuthRequired] = useState<boolean>(false);

  const checkIfSavedInLibrary = async (targetChunk: string) => {
    const key = normalizeChunkKey(targetChunk);
    if (!key) return;
    try {
      if (isGuest) {
        const { getGuestDb } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        if (typeof db.guestCards?.toArray !== "function") return;
        const allCards = await db.guestCards.toArray();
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
      if (!res.ok) return;
      const data = (await res.json().catch(() => ({}))) as {
        saved?: Record<string, unknown>;
      };
      if (data.saved && Boolean(data.saved[key])) {
        setIsSavedInLibrary(true);
      }
    } catch {
      // Non-critical lookup failure
    }
  };

  // Handle word tap lookup
  const handleWordLookup = async (word: string) => {
    // Check if there is an active text selection (to prevent overlap with range selection)
    if (typeof window !== "undefined" && window.getSelection) {
      const activeSelection = window.getSelection()?.toString().trim();
      if (activeSelection && activeSelection.length > 0) {
        return;
      }
    }

    // Reset state
    setSelectedChunk("");
    setIsSavedInLibrary(false);
    setLookupWord(word);
    setShowTranslator(true);
    setErrorMsg("");
    setAuthRequired(false);

    if (isGuest) {
      setLookupData(null);
      setLoadingLookup(false);
      setAuthRequired(true);
      void checkIfSavedInLibrary(word);
      return;
    }

    setLoadingLookup(true);
    void checkIfSavedInLibrary(word);

    try {
      const res = await fetch("/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chunk: word }),
      });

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

      const data = (await res.json()) as TranslationData;
      setLookupData(data);
    } catch (err: unknown) {
      console.error("Lookup failed:", err);
      setErrorMsg(err instanceof Error ? err.message : "Failed to fetch translation");
      setLookupData(null);
    } finally {
      setLoadingLookup(false);
    }
  };

  // Handle custom selection highlight lookup
  const handleSelectionLookup = async () => {
    if (!selectedChunk) return;
    const chunkText = selectedChunk;
    setSelectedChunk(""); // hide floating popup
    setIsSavedInLibrary(false);
    setLookupWord(chunkText);
    setShowTranslator(true);
    setErrorMsg("");
    setAuthRequired(false);

    if (isGuest) {
      setLookupData(null);
      setLoadingLookup(false);
      setAuthRequired(true);
      void checkIfSavedInLibrary(chunkText);
      return;
    }

    setLoadingLookup(true);
    void checkIfSavedInLibrary(chunkText);

    try {
      const res = await fetch("/api/ai/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chunk: chunkText }),
      });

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

      const data = (await res.json()) as TranslationData;
      setLookupData(data);
    } catch (err: unknown) {
      console.error("Custom selection lookup failed:", err);
      setErrorMsg(err instanceof Error ? err.message : "Failed to fetch translation");
      setLookupData(null);
    } finally {
      setLoadingLookup(false);
    }
  };

  // Add Card to User Library (IndexedDB for guests, Server API for auth)
  const handleAddToLibrary = async () => {
    if (!lookupWord || !lookupData) return;
    setSavingCard(true);
    const meaningEn = lookupData.meaning?.trim() || lookupData.translationAr?.trim() || lookupWord;
    const meaningAr = lookupData.translationAr?.trim() || null;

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
          await db.guestCards.add({
            id: generateGuestId(),
            chunk: lookupWord,
            meaning: meaningEn,
            meaningAr,
            example: lookupData.example || null,
            ipa: lookupData.ipa || null,
            wordType: normalizeWordType(lookupData.wordType),
            tense: "N/A",
            language: "en-US",
            fsrsState: 0,
            stability: 0,
            difficulty: 0,
            elapsedDays: 0,
            scheduledDays: 0,
            reps: 0,
            lapses: 0,
            learningSteps: 0,
            due: new Date().toISOString(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          toast.success(t("reading.savedLocally"));
        }
      } else {
        // Authenticated user API request
        const res = await fetch("/api/cards", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            chunk: lookupWord,
            meaning: meaningEn,
            meaningAr,
            example: lookupData.example || null,
            ipa: lookupData.ipa || null,
            wordType: normalizeWordType(lookupData.wordType),
            tense: "N/A",
            category: item.category,
          }),
        });

        if (!res.ok) {
          throw new Error("Failed to save card");
        }

        const data = (await res.json().catch(() => ({}))) as {
          alreadyExists?: boolean;
        };
        if (res.status === 201 && !data.alreadyExists) {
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
  };

  // TTS Reader trigger
  const handleTTS = (accent?: TtsAccent) => {
    if (lookupWord) {
      speak(lookupWord, accent ?? getTtsAccent());
    }
  };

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
    handleWordLookup,
    handleSelectionLookup,
    handleAddToLibrary,
    handleTTS,
  };
}
