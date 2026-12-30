import { useState, useEffect } from "react";
import { toast } from "sonner";
import { trackEvent } from "@/lib/analytics";
import { ReadingItem } from "@/types";

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;
type ReaderFontSize = "sm" | "base" | "lg" | "xl" | "2xl";
type ReaderFontFamily = "serif" | "sans";
type ReaderLineHeight = "normal" | "relaxed" | "loose";

const FONT_SIZES: readonly ReaderFontSize[] = ["sm", "base", "lg", "xl", "2xl"];
const FONT_FAMILIES: readonly ReaderFontFamily[] = ["serif", "sans"];
const LINE_HEIGHTS: readonly ReaderLineHeight[] = ["normal", "relaxed", "loose"];

function readStoredSetting<T extends string>(
  key: string,
  allowed: readonly T[],
  fallback: T
): T {
  if (typeof window === "undefined") return fallback;
  const saved = localStorage.getItem(key);
  return saved && allowed.includes(saved as T) ? (saved as T) : fallback;
}

interface UseReaderSettingsProps {
  item: ReadingItem;
  initialProgress: {
    chapterIndex: number;
    paragraphIndex: number;
    progressPercentage: number;
    maxProgressPercentage?: number;
  } | null;
  isGuest: boolean;
  t: TranslateFn;
  isRTL: boolean;
}

export function useReaderSettings({
  item,
  initialProgress,
  isGuest,
  t,
  isRTL,
}: UseReaderSettingsProps) {
  const hasServerProgress = !isGuest && Boolean(initialProgress);
  const [activeChapterIndex, setActiveChapterIndex] = useState<number>(
    hasServerProgress ? initialProgress!.chapterIndex : 0
  );
  const [bookmarkedParagraphIndex, setBookmarkedParagraphIndex] = useState<number | null>(
    hasServerProgress ? initialProgress!.paragraphIndex : null
  );
  const [progressPercentage, setProgressPercentage] = useState<number>(
    hasServerProgress ? initialProgress!.progressPercentage : 0
  );
  const [maxProgressPercentage, setMaxProgressPercentage] = useState<number>(
    hasServerProgress
      ? Math.max(
          initialProgress!.progressPercentage,
          initialProgress!.maxProgressPercentage ?? 0
        )
      : 0
  );
  const [viewMode, setViewMode] = useState<"INFO" | "READER">(
    hasServerProgress && initialProgress!.progressPercentage > 0 ? "READER" : "INFO"
  );

  const [fontSize, setFontSize] = useState<ReaderFontSize>(() =>
    readStoredSetting("chunkmaster_reader_font_size", FONT_SIZES, "lg")
  );
  const [fontFamily, setFontFamily] = useState<ReaderFontFamily>(() =>
    readStoredSetting("chunkmaster_reader_font_family", FONT_FAMILIES, "serif")
  );
  const [lineHeight, setLineHeight] = useState<ReaderLineHeight>(() =>
    readStoredSetting("chunkmaster_reader_line_height", LINE_HEIGHTS, "relaxed")
  );
  const [showSettings, setShowSettings] = useState<boolean>(false);

  const changeFontSize = (size: ReaderFontSize) => {
    setFontSize(size);
    localStorage.setItem("chunkmaster_reader_font_size", size);
  };

  const changeFontFamily = (family: ReaderFontFamily) => {
    setFontFamily(family);
    localStorage.setItem("chunkmaster_reader_font_family", family);
  };

  const changeLineHeight = (height: ReaderLineHeight) => {
    setLineHeight(height);
    localStorage.setItem("chunkmaster_reader_line_height", height);
  };

  // Scroll to paragraph helper
  const scrollToParagraph = (index: number) => {
    const el = document.getElementById(`paragraph-${index}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  // Initialize progress from Server Component or IndexedDB
  useEffect(() => {
    if (isGuest) {
      import("@/lib/db/guest-db")
        .then(({ getGuestDb }) => getGuestDb().guestReadingProgress.get(item.id))
        .then((progress) => {
          if (progress) {
            setActiveChapterIndex(progress.chapterIndex);
            setBookmarkedParagraphIndex(progress.paragraphIndex);
            setProgressPercentage(progress.progressPercentage);
            setMaxProgressPercentage(
              Math.max(
                progress.progressPercentage,
                progress.maxProgressPercentage ?? 0
              )
            );
            if (progress.progressPercentage > 0) {
              setViewMode("READER");
            }
            // Scroll to bookmark
            setTimeout(() => {
              scrollToParagraph(progress.paragraphIndex);
            }, 300);
          }
        })
        .catch((err) => {
          console.error("Failed to load guest reading bookmark:", err);
        });
    } else if (initialProgress) {
      // Scroll to bookmark
      setTimeout(() => {
        scrollToParagraph(initialProgress.paragraphIndex);
      }, 300);
    }
  }, [item.id, initialProgress, isGuest]);

  const totalParagraphsInBook = item.chapters.reduce((sum, ch) => sum + ch.paragraphs.length, 0);

  // Helper to calculate book-wide progress
  const calculateProgress = (chapterIdx: number, paragraphIdx: number) => {
    let totalParagraphsBefore = 0;
    for (let i = 0; i < chapterIdx; i++) {
      totalParagraphsBefore += item.chapters[i].paragraphs.length;
    }
    const overallProgress = ((totalParagraphsBefore + paragraphIdx + 1) / totalParagraphsInBook) * 100;
    return Math.min(Math.max(overallProgress, 0), 100);
  };

  // Reset progress handler
  const handleResetProgress = async () => {
    if (!window.confirm(t("reading.resetConfirm"))) return;

    const prevBookmarked = bookmarkedParagraphIndex;
    const prevPct = progressPercentage;
    const prevChapter = activeChapterIndex;
    const prevView = viewMode;

    try {
      setBookmarkedParagraphIndex(null);
      setProgressPercentage(0);
      setActiveChapterIndex(0);
      setViewMode("INFO");

      if (isGuest) {
        const { getGuestDb } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        const existing = await db.guestReadingProgress.get(item.id);
        if (existing) {
          const preservedMax = Math.max(
            maxProgressPercentage,
            existing.maxProgressPercentage ?? 0,
            existing.progressPercentage ?? 0
          );
          await db.guestReadingProgress.put({
            ...existing,
            chapterIndex: 0,
            paragraphIndex: 0,
            progressPercentage: 0,
            maxProgressPercentage: preservedMax,
            updatedAt: new Date().toISOString(),
          });
          setMaxProgressPercentage(preservedMax);
        }
      } else {
        const res = await fetch("/api/reading/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemId: item.id,
            itemType: item.type,
            chapterIndex: 0,
            paragraphIndex: 0,
            progressPercentage: 0,
          }),
        });
        if (!res.ok) {
          throw new Error("Failed to reset reading progress");
        }
      }
      toast.success(isRTL ? "تم إعادة ضبط التقدم!" : "Progress reset successfully!");
    } catch (err) {
      setBookmarkedParagraphIndex(prevBookmarked);
      setProgressPercentage(prevPct);
      setActiveChapterIndex(prevChapter);
      setViewMode(prevView);
      console.error("Failed to reset progress:", err);
      toast.error("Failed to reset progress");
    }
  };

  // Bookmark paragraph handler
  const handleBookmarkParagraph = async (paragraphIdx: number) => {
    const prevBookmarked = bookmarkedParagraphIndex;
    const prevPct = progressPercentage;

    try {
      const percentage = calculateProgress(activeChapterIndex, paragraphIdx);
      setBookmarkedParagraphIndex(paragraphIdx);
      setProgressPercentage(percentage);

      if (isGuest) {
        const { getGuestDb } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        const existing = await db.guestReadingProgress.get(item.id);
        const prevMax = Math.max(
          maxProgressPercentage,
          existing?.maxProgressPercentage ?? 0,
          existing?.progressPercentage ?? 0
        );
        const nextMax = Math.max(prevMax, percentage);
        await db.guestReadingProgress.put({
          itemId: item.id,
          itemType: item.type,
          chapterIndex: activeChapterIndex,
          paragraphIndex: paragraphIdx,
          progressPercentage: percentage,
          maxProgressPercentage: nextMax,
          updatedAt: new Date().toISOString(),
        });
        setMaxProgressPercentage(nextMax);
        if (prevMax < 100 && nextMax >= 100) {
          trackEvent("lesson_completed_100", {
            contentType: "READING",
            contentId: item.id,
            level: item.difficulty,
            isGuest: true,
          });
        }
      } else {
        const prevMax = maxProgressPercentage;
        const res = await fetch("/api/reading/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itemId: item.id,
            itemType: item.type,
            chapterIndex: activeChapterIndex,
            paragraphIndex: paragraphIdx,
            progressPercentage: percentage,
          }),
        });
        if (!res.ok) {
          throw new Error("Failed to save reading progress");
        }
        const json = (await res.json().catch(() => null)) as {
          progress?: { maxProgressPercentage?: number };
        } | null;
        const serverMax = json?.progress?.maxProgressPercentage;
        const nextMax = Math.max(
          prevMax,
          percentage,
          typeof serverMax === "number" ? serverMax : 0
        );
        setMaxProgressPercentage(nextMax);
        if (prevMax < 100 && nextMax >= 100) {
          trackEvent("lesson_completed_100", {
            contentType: "READING",
            contentId: item.id,
            level: item.difficulty,
            isGuest: false,
          });
        }
      }

      toast.success(isRTL ? "تم حفظ العلامة المرجعية!" : "Bookmark Saved!", {
        description: isRTL
          ? "سيتم فتح هذا الكتاب من نفس السطر في زيارتك القادمة."
          : "We'll return you to this paragraph next time you open this book.",
      });
    } catch (err) {
      setBookmarkedParagraphIndex(prevBookmarked);
      setProgressPercentage(prevPct);
      console.error("Failed to save progress:", err);
      toast.error("Failed to save reading progress");
    }
  };

  return {
    activeChapterIndex,
    setActiveChapterIndex,
    bookmarkedParagraphIndex,
    setBookmarkedParagraphIndex,
    progressPercentage,
    maxProgressPercentage,
    setProgressPercentage,
    viewMode,
    setViewMode,
    fontSize,
    changeFontSize,
    fontFamily,
    changeFontFamily,
    lineHeight,
    changeLineHeight,
    showSettings,
    setShowSettings,
    handleResetProgress,
    handleBookmarkParagraph,
    scrollToParagraph,
  };
}
