import { useState } from "react";
import { ReadingItem } from "@/types";
import { useReaderSettings } from "./use-reader-settings";
import { useReaderLookup } from "./use-reader-lookup";
import { useReaderSelection } from "./use-reader-selection";

type TranslateFn = (key: string, params?: Record<string, string | number>) => string;

interface UseReaderProps {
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

export function useReader({
  item,
  initialProgress,
  isGuest,
  t,
  isRTL,
}: UseReaderProps) {
  // Shared state between selection and lookup hooks to avoid loops
  const [selectedChunk, setSelectedChunk] = useState<string>("");
  const [popupCoords, setPopupCoords] = useState<{ top: number; left: number } | null>(null);

  // 1. Settings Hook
  const settings = useReaderSettings({
    item,
    initialProgress,
    isGuest,
    t,
    isRTL,
  });

  // 2. Lookup Hook
  const lookup = useReaderLookup({
    isGuest,
    item,
    t,
    selectedChunk,
    setSelectedChunk,
  });

  // 3. Selection Hook
  const selection = useReaderSelection({
    viewMode: settings.viewMode,
    item,
    activeChapterIndex: settings.activeChapterIndex,
    handleWordLookup: lookup.handleWordLookup,
    setSelectedChunk,
    setPopupCoords,
  });

  const handleSmartSelectionLookup = () => {
    const text = selection.getSmartSelectionText();
    if (text) {
      lookup.handleWordLookup(text);
    }
  };

  return {
    // Shared states
    selectedChunk,
    setSelectedChunk,
    popupCoords,
    setPopupCoords,
    handleSmartSelectionLookup,

    // Settings
    activeChapterIndex: settings.activeChapterIndex,
    setActiveChapterIndex: settings.setActiveChapterIndex,
    bookmarkedParagraphIndex: settings.bookmarkedParagraphIndex,
    setBookmarkedParagraphIndex: settings.setBookmarkedParagraphIndex,
    progressPercentage: settings.progressPercentage,
    setProgressPercentage: settings.setProgressPercentage,
    viewMode: settings.viewMode,
    setViewMode: settings.setViewMode,
    fontSize: settings.fontSize,
    changeFontSize: settings.changeFontSize,
    fontFamily: settings.fontFamily,
    changeFontFamily: settings.changeFontFamily,
    lineHeight: settings.lineHeight,
    changeLineHeight: settings.changeLineHeight,
    showSettings: settings.showSettings,
    setShowSettings: settings.setShowSettings,
    handleResetProgress: settings.handleResetProgress,
    handleBookmarkParagraph: settings.handleBookmarkParagraph,
    scrollToParagraph: settings.scrollToParagraph,

    // Lookup
    lookupWord: lookup.lookupWord,
    setLookupWord: lookup.setLookupWord,
    lookupData: lookup.lookupData,
    setLookupData: lookup.setLookupData,
    loadingLookup: lookup.loadingLookup,
    showTranslator: lookup.showTranslator,
    setShowTranslator: lookup.setShowTranslator,
    savingCard: lookup.savingCard,
    isSavedInLibrary: lookup.isSavedInLibrary,
    errorMsg: lookup.errorMsg,
    authRequired: lookup.authRequired,
    handleWordLookup: lookup.handleWordLookup,
    handleSelectionLookup: lookup.handleSelectionLookup,
    handleAddToLibrary: lookup.handleAddToLibrary,
    handleTTS: lookup.handleTTS,

    // Selection
    canvasRef: selection.canvasRef,
    smartSelectActive: selection.smartSelectActive,
    setSmartSelectActive: selection.setSmartSelectActive,
    selectionStart: selection.selectionStart,
    setSelectionStart: selection.setSelectionStart,
    selectionEnd: selection.selectionEnd,
    setSelectionEnd: selection.setSelectionEnd,
    handleTokenClick: selection.handleTokenClick,
    getSmartSelectionText: selection.getSmartSelectionText,
    clearSmartSelection: selection.clearSmartSelection,
    toggleSmartSelect: selection.toggleSmartSelect,
  };
}
