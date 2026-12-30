import { useState, useEffect, useRef } from "react";
import { ReadingItem } from "@/types";

interface UseReaderSelectionProps {
  viewMode: "INFO" | "READER";
  item: ReadingItem;
  activeChapterIndex: number;
  handleWordLookup: (word: string) => void;
  setSelectedChunk: (chunk: string) => void;
  setPopupCoords: (coords: { top: number; left: number } | null) => void;
}

export function useReaderSelection({
  viewMode,
  item,
  activeChapterIndex,
  handleWordLookup,
  setSelectedChunk,
  setPopupCoords,
}: UseReaderSelectionProps) {
  const canvasRef = useRef<HTMLDivElement>(null);

  const [smartSelectActive, setSmartSelectActive] = useState<boolean>(false);
  const [selectionStart, setSelectionStart] = useState<{ paragraphIndex: number; tokenIndex: number } | null>(null);
  const [selectionEnd, setSelectionEnd] = useState<{ paragraphIndex: number; tokenIndex: number } | null>(null);

  // Listen to text selection change (displays floating popup)
  useEffect(() => {
    if (viewMode !== "READER") {
      setSelectedChunk("");
      return;
    }

    const handleTextSelection = () => {
      const selection = window.getSelection();
      if (!selection) return;
      const text = selection.toString().trim();

      // Word count limit to avoid selecting full pages (limit to 10 words)
      if (
        text.length > 1 &&
        text.split(/\s+/).length <= 10 &&
        canvasRef.current &&
        selection.anchorNode &&
        canvasRef.current.contains(selection.anchorNode)
      ) {
        setSelectedChunk(text);
        try {
          const range = selection.getRangeAt(0);
          const rect = range.getBoundingClientRect();
          setPopupCoords({
            top: rect.top + window.scrollY - 50,
            left: rect.left + window.scrollX + rect.width / 2,
          });
        } catch {
          setPopupCoords(null);
        }
      } else {
        setSelectedChunk("");
      }
    };

    document.addEventListener("selectionchange", handleTextSelection);
    return () => {
      document.removeEventListener("selectionchange", handleTextSelection);
    };
  }, [viewMode, setSelectedChunk, setPopupCoords]);

  // Handle token click in Smart Selection mode vs Standard Word tap
  const handleTokenClick = (paragraphIndex: number, tokenIndex: number, token: string) => {
    if (smartSelectActive) {
      if (!selectionStart || selectionStart.paragraphIndex !== paragraphIndex) {
        setSelectionStart({ paragraphIndex, tokenIndex });
        setSelectionEnd(null);
      } else if (!selectionEnd) {
        if (tokenIndex < selectionStart.tokenIndex) {
          setSelectionEnd({ paragraphIndex, tokenIndex: selectionStart.tokenIndex });
          setSelectionStart({ paragraphIndex, tokenIndex });
        } else {
          setSelectionEnd({ paragraphIndex, tokenIndex });
        }
      } else {
        setSelectionStart({ paragraphIndex, tokenIndex });
        setSelectionEnd(null);
      }
    } else {
      handleWordLookup(token);
    }
  };

  // Get text of smart selection
  const getSmartSelectionText = () => {
    if (!selectionStart) return "";
    const activeChapter = item.chapters[activeChapterIndex] || item.chapters[0];
    const paragraph = activeChapter?.paragraphs.find((p) => p.index === selectionStart.paragraphIndex);
    if (!paragraph) return "";
    const tokens = paragraph.text.split(/([a-zA-Z0-9]+(?:'[a-zA-Z0-9]+)*|[^a-zA-Z0-9\s]+)/g);

    const startIdx = selectionStart.tokenIndex;
    const endIdx = selectionEnd ? selectionEnd.tokenIndex : startIdx;

    const minIdx = Math.min(startIdx, endIdx);
    const maxIdx = Math.max(startIdx, endIdx);

    return tokens.slice(minIdx, maxIdx + 1).join("");
  };

  const clearSmartSelection = () => {
    setSelectionStart(null);
    setSelectionEnd(null);
  };

  const toggleSmartSelect = () => {
    if (smartSelectActive) {
      clearSmartSelection();
    }
    setSmartSelectActive(!smartSelectActive);
  };

  return {
    canvasRef,
    smartSelectActive,
    setSmartSelectActive,
    selectionStart,
    setSelectionStart,
    selectionEnd,
    setSelectionEnd,
    handleTokenClick,
    getSmartSelectionText,
    clearSmartSelection,
    toggleSmartSelect,
  };
}
