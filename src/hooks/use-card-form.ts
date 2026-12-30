import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTranslation } from "@/hooks/use-translation";
import { normalizeChunkKey } from "@/lib/chunk-normalizer";
import { normalizeWordType } from "@/lib/word-type";
import type { CardData } from "@/types";

const PREDEFINED_CATEGORIES = [
  "General",
  "Daily Conversation",
  "Business English",
  "Customer Service",
  "Travel & Tourism",
  "Idioms & Phrasal Verbs",
  "Grammar & Structure",
  "Academic English",
  "Technology & IT",
  "Medicine & Healthcare",
  "Slang & Informal",
];

interface UseCardFormOptions {
  initialData?: CardFormInitialData;
  categories: string[];
  isGuest?: boolean;
  onCardSaved?: (cardId: string) => void;
  onRequireAuth?: (reason: string) => void;
}

export type CardFormInitialData = Partial<
  Pick<
    CardData,
    | "id"
    | "chunk"
    | "ipa"
    | "language"
    | "meaning"
    | "meaningAr"
    | "example"
    | "category"
    | "wordType"
    | "tense"
    | "conclusions"
    | "audioUrl"
  >
>;

interface GenerateCardResponse {
  meaning?: string;
  meaningAr?: string | null;
  ipa?: string;
  example?: string;
  wordType?: string;
  conclusions?: string;
  error?: string;
}

interface SaveCardResponse {
  id?: string;
  alreadyExists?: boolean;
  card?: {
    id?: string;
  };
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export function useCardForm({
  initialData,
  categories,
  isGuest = false,
  onCardSaved,
  onRequireAuth,
}: UseCardFormOptions) {
  const router = useRouter();
  const { t, isRTL } = useTranslation();
  const [loading, setLoading] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const language = initialData?.language || "en-US";

  const handleAiFill = async () => {
    if (isGuest) {
      const reason = t("auth.aiGenerateGuestDesc");
      toast.info(reason);
      onRequireAuth?.(reason);
      return;
    }
    if (!chunk.trim()) {
      toast.error(isRTL ? "يرجى إدخال كلمة أو عبارة أولاً." : "Please enter a word or phrase first.");
      return;
    }
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chunk: chunk.trim() }),
      });

      if (res.status === 401) {
        const reason = t("auth.aiGenerateGuestDesc");
        toast.info(reason);
        onRequireAuth?.(reason);
        return;
      }

      if (res.status === 429) {
        toast.error(isRTL ? "لقد تجاوزت حد التوليد اليومي، يمكنك كتابة البيانات يدوياً" : "You have exceeded the daily generation limit. You can write the details manually.");
        return;
      }

      if (!res.ok) {
        const errorData = (await res.json()) as GenerateCardResponse;
        throw new Error(errorData.error || (isRTL ? "فشل توليد التفاصيل" : "Failed to generate details"));
      }

      const data = (await res.json()) as GenerateCardResponse;

      if (data.meaning) setMeaning(data.meaning);
      if (data.meaningAr) setMeaningAr(data.meaningAr);
      if (data.ipa) setIpa(data.ipa);
      if (data.example) setExample(data.example);
      if (data.wordType) setWordType(data.wordType);
      if (data.conclusions) setConclusions(data.conclusions);

      if (data.ipa || data.example || data.conclusions) {
        setShowOptionalDetails(true);
      }

      toast.success(isRTL ? "تم توليد تفاصيل الكارت بالذكاء الاصطناعي بنجاح! ✨" : "Card details generated successfully with AI! ✨");
    } catch (err: unknown) {
      toast.error(errorMessage(err, isRTL ? "حدث خطأ أثناء التوليد، يرجى كتابة البيانات يدوياً" : "An error occurred during generation. Please enter details manually."));
    } finally {
      setAiLoading(false);
    }
  };

  // Form states
  const [chunk, setChunk] = useState(initialData?.chunk || "");
  const [ipa, setIpa] = useState(initialData?.ipa || "");
  const [meaning, setMeaning] = useState(initialData?.meaning || "");
  const [meaningAr, setMeaningAr] = useState(initialData?.meaningAr || "");
  const [example, setExample] = useState(initialData?.example || "");
  const [category, setCategory] = useState(initialData?.category || "");
  const [wordType, setWordType] = useState(initialData?.wordType || "N/A");
  const [conclusions, setConclusions] = useState(initialData?.conclusions || "");

  // Optional details expand/collapse state
  const [showOptionalDetails, setShowOptionalDetails] = useState(
    Boolean(
      initialData &&
        (initialData.example ||
          initialData.ipa ||
          initialData.category ||
          initialData.conclusions ||
          (initialData.wordType && initialData.wordType !== "N/A"))
    )
  );

  // Category custom dropdown states
  const [showCategorySuggestions, setShowCategorySuggestions] = useState(false);
  const catContainerRef = useRef<HTMLDivElement>(null);

  // Handle clicking outside the category suggestion menu
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (catContainerRef.current && !catContainerRef.current.contains(event.target as Node)) {
        setShowCategorySuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Filter out category names containing Arabic characters
  const allCategories = Array.from(
    new Set([...PREDEFINED_CATEGORIES, ...categories])
  )
    .filter((c) => c && !/[\u0600-\u06FF]/.test(c))
    .sort();

  // Search-as-you-type list filtering
  const filteredSuggestedCategories = allCategories.filter((c) =>
    c.toLowerCase().includes(category.toLowerCase())
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chunk.trim() || !meaning.trim()) {
      toast.error(t("cards.requiredFields"));
      return;
    }

    setLoading(true);

    const payload = {
      chunk: chunk.trim(),
      ipa: ipa.trim() || null,
      language,
      meaning: meaning.trim(),
      meaningAr: meaningAr.trim() || null,
      example: example.trim() || null,
      category: category.trim() || null,
      wordType: normalizeWordType(wordType),
      tense: initialData?.tense || "N/A", // Preserve database field if editing, default to N/A
      conclusions: conclusions.trim() || null,
      audioUrl: initialData?.audioUrl || null, // Preserve database field if editing, default to null
    };

    try {
      // ── Guest mode: save to Dexie ────────────────────────────────
      if (isGuest) {
        const { getGuestDb, generateGuestId } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        const now = new Date().toISOString();
        const cardId = initialData?.id || generateGuestId();
        if (initialData?.id) {
          await db.guestCards.update(initialData.id, { ...payload, updatedAt: now });
          toast.success(t("cards.cardUpdated"));
        } else {
          if (typeof db.guestCards.toArray === "function") {
            const targetKey = normalizeChunkKey(payload.chunk);
            const existing = (await db.guestCards.toArray()).find(
              (c) => normalizeChunkKey(c.chunk) === targetKey
            );
            if (existing) {
              toast.info(t("cards.alreadyInLibrary"));
              if (onCardSaved) {
                onCardSaved(existing.id);
              } else {
                router.push("/cards");
              }
              return;
            }
          }

          await db.guestCards.add({
            id: cardId,
            ...payload,
            ipa: payload.ipa ?? undefined,
            example: payload.example ?? undefined,
            category: payload.category ?? undefined,
            conclusions: payload.conclusions ?? undefined,
            audioUrl: payload.audioUrl ?? undefined,
            fsrsState: 0,
            stability: 0,
            difficulty: 0,
            elapsedDays: 0,
            scheduledDays: 0,
            reps: 0,
            lapses: 0,
            learningSteps: 0,
            due: now,
            lastReview: null,
            createdAt: now,
            updatedAt: now,
          });
          toast.success(t("cards.cardAdded"));
          if (typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("chunkmaster-due-changed", { detail: { delta: 1 } }));
          }
        }
        if (onCardSaved) {
          onCardSaved(cardId);
        } else {
          router.push("/cards");
        }
        return;
      }

      // ── Authenticated: save to API ───────────────────────────────
      const url = initialData ? `/api/cards/${initialData.id}` : "/api/cards";
      const method = initialData ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error("Failed to save flashcard");

      const resJson = (await res.json()) as SaveCardResponse;
      const cardId = initialData?.id || resJson?.card?.id || resJson?.id || "";

      if (!initialData && (resJson.alreadyExists === true || res.status === 200)) {
        toast.info(t("cards.alreadyInLibrary"));
      } else {
        toast.success(initialData ? t("cards.cardUpdated") : t("cards.cardAdded"));
        if (!initialData?.id && res.status === 201 && typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("chunkmaster-due-changed", { detail: { delta: 1 } }));
        }
      }

      if (onCardSaved && cardId) {
        onCardSaved(cardId);
      } else {
        router.push("/cards");
        router.refresh();
      }
    } catch (error: unknown) {
      toast.error(errorMessage(error, t("cards.saveError")));
    } finally {
      setLoading(false);
    }
  };

  return {
    chunk,
    setChunk,
    ipa,
    setIpa,
    language,
    meaning,
    setMeaning,
    meaningAr,
    setMeaningAr,
    example,
    setExample,
    category,
    setCategory,
    wordType,
    setWordType,
    conclusions,
    setConclusions,
    showOptionalDetails,
    setShowOptionalDetails,
    showCategorySuggestions,
    setShowCategorySuggestions,
    catContainerRef,
    filteredSuggestedCategories,
    handleSubmit,
    loading,
    aiLoading,
    handleAiFill,
  };
}
