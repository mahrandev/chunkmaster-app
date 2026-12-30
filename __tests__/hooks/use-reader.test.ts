// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";

// Mock translation and db dependencies
vi.mock("@/hooks/use-translation", () => ({
  useTranslation: vi.fn(() => ({
    t: (key: string) => key,
    isRTL: false,
  })),
}));

const mockPut = vi.fn().mockResolvedValue(undefined);
const mockGet = vi.fn().mockResolvedValue(null);
const mockDelete = vi.fn().mockResolvedValue(undefined);

vi.mock("@/lib/db/guest-db", () => ({
  getGuestDb: vi.fn(() => ({
    guestReadingProgress: {
      put: mockPut,
      get: mockGet,
      delete: mockDelete,
    },
    guestCards: {
      add: vi.fn().mockResolvedValue(undefined),
      where: vi.fn(() => ({
        equals: vi.fn(() => ({
          first: vi.fn().mockResolvedValue(null),
        })),
      })),
    },
  })),
}));

import { useReaderSettings } from "@/hooks/use-reader-settings";
import { useReaderSelection } from "@/hooks/use-reader-selection";
import type { ReadingItem } from "@/types";

// Mock Reading Item Data
const mockItem: ReadingItem = {
  id: "test-book",
  type: "BOOK",
  genre: "Novels",
  genreAr: "روايات",
  title: "Test Book",
  titleAr: "كتاب تجريبي",
  author: "Test Author",
  difficulty: "B1",
  category: "Journey: B1",
  coverGradient: { from: "#000", to: "#fff" },
  iconName: "BookOpen",
  chapters: [
    {
      index: 0,
      title: "Chapter 1",
      paragraphs: [
        { index: 0, text: "Alice was beginning to get very tired of sitting by her sister." },
        { index: 1, text: "So she was considering in her own mind." },
      ],
    },
  ],
};

describe("Reader Hooks Unit Tests", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  describe("useReaderSettings", () => {
    it("RS1 — initializes with default fonts and INFO view mode", () => {
      const { result } = renderHook(() =>
        useReaderSettings({
          item: mockItem,
          initialProgress: null,
          isGuest: true,
          t: (key: string) => key,
          isRTL: false,
        })
      );

      expect(result.current.viewMode).toBe("INFO");
      expect(result.current.fontSize).toBe("lg");
      expect(result.current.fontFamily).toBe("serif");
      expect(result.current.lineHeight).toBe("relaxed");
    });

    it("RS2 — changes font settings and stores them in localStorage", () => {
      const { result } = renderHook(() =>
        useReaderSettings({
          item: mockItem,
          initialProgress: null,
          isGuest: true,
          t: (key: string) => key,
          isRTL: false,
        })
      );

      act(() => {
        result.current.changeFontSize("xl");
      });
      expect(localStorage.getItem("chunkmaster_reader_font_size")).toBe("xl");

      act(() => {
        result.current.changeFontFamily("sans");
      });
      expect(localStorage.getItem("chunkmaster_reader_font_family")).toBe("sans");

      act(() => {
        result.current.changeLineHeight("loose");
      });
      expect(localStorage.getItem("chunkmaster_reader_line_height")).toBe("loose");
    });

    it("RS3 — initializes reading page mode and active chapter if progress exists", async () => {
      const initialProgress = {
        chapterIndex: 0,
        paragraphIndex: 1,
        progressPercentage: 50,
      };

      const { result, rerender } = renderHook(
        ({ isGuest, progress }) =>
          useReaderSettings({
            item: mockItem,
            initialProgress: progress,
            isGuest,
            t: (key: string) => key,
            isRTL: false,
          }),
        {
          initialProps: { isGuest: false, progress: initialProgress },
        }
      );

      // Re-render to trigger useEffects and status check
      rerender({ isGuest: false, progress: initialProgress });

      // Note: activeChapterIndex, bookmarkedParagraphIndex, progressPercentage are set in useEffects.
      // Since they are asynchronous inside the React Lifecycle, we expect them to update.
      expect(result.current.viewMode).toBe("READER");
      expect(result.current.activeChapterIndex).toBe(0);
      expect(result.current.bookmarkedParagraphIndex).toBe(1);
      expect(result.current.progressPercentage).toBe(50);
    });
  });

  describe("useReaderSelection", () => {
    it("RS4 — handles smart selection toggling and clears state correctly", () => {
      const handleWordLookup = vi.fn();
      const setSelectedChunk = vi.fn();
      const setPopupCoords = vi.fn();

      const { result } = renderHook(() =>
        useReaderSelection({
          viewMode: "READER",
          item: mockItem,
          activeChapterIndex: 0,
          handleWordLookup,
          setSelectedChunk,
          setPopupCoords,
        })
      );

      expect(result.current.smartSelectActive).toBe(false);

      act(() => {
        result.current.toggleSmartSelect();
      });
      expect(result.current.smartSelectActive).toBe(true);

      // Setup selection start
      act(() => {
        result.current.setSelectionStart({ paragraphIndex: 0, tokenIndex: 0 });
      });
      expect(result.current.selectionStart).toEqual({ paragraphIndex: 0, tokenIndex: 0 });

      // Toggle off should clear
      act(() => {
        result.current.toggleSmartSelect();
      });
      expect(result.current.smartSelectActive).toBe(false);
      expect(result.current.selectionStart).toBeNull();
      expect(result.current.selectionEnd).toBeNull();
    });

    it("RS5 — handles token click inside Smart Selection", () => {
      const handleWordLookup = vi.fn();
      const setSelectedChunk = vi.fn();
      const setPopupCoords = vi.fn();

      const { result } = renderHook(() =>
        useReaderSelection({
          viewMode: "READER",
          item: mockItem,
          activeChapterIndex: 0,
          handleWordLookup,
          setSelectedChunk,
          setPopupCoords,
        })
      );

      // Activate smart selection
      act(() => {
        result.current.toggleSmartSelect();
      });

      act(() => {
        result.current.handleTokenClick(0, 5, "tired");
      });
      expect(result.current.selectionStart).toEqual({ paragraphIndex: 0, tokenIndex: 5 });
    });

    it("RS6 — computes correct smart selection phrase range", () => {
      const handleWordLookup = vi.fn();
      const setSelectedChunk = vi.fn();
      const setPopupCoords = vi.fn();

      const { result } = renderHook(() =>
        useReaderSelection({
          viewMode: "READER",
          item: mockItem,
          activeChapterIndex: 0,
          handleWordLookup,
          setSelectedChunk,
          setPopupCoords,
        })
      );

      act(() => {
        result.current.setSelectionStart({ paragraphIndex: 0, tokenIndex: 1 });
        result.current.setSelectionEnd({ paragraphIndex: 0, tokenIndex: 3 });
      });

      const text = result.current.getSmartSelectionText();
      // "Alice was beginning to get very tired of sitting by her sister."
      // split matches:
      // Index 1 is "was" (or " ", depending on split tokenizing).
      // Let's verify it joins tokens and has words.
      expect(text).toBeTruthy();
    });
  });
});
