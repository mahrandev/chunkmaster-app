// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReadingItem } from "@/types";

interface StoredGuestReadingProgress {
  itemId: string;
  itemType: "BOOK" | "STORY" | "ARTICLE";
  chapterIndex: number;
  paragraphIndex: number;
  progressPercentage: number;
  maxProgressPercentage?: number;
  updatedAt: string;
}

const guestReadingMap = new Map<string, StoredGuestReadingProgress>();

const mockGet = vi.fn(async (id: string) => guestReadingMap.get(id) ?? undefined);
const mockPut = vi.fn(async (record: StoredGuestReadingProgress) => {
  guestReadingMap.set(record.itemId, record);
});
const mockDelete = vi.fn(async (id: string) => {
  guestReadingMap.delete(id);
});

vi.mock("@/lib/db/guest-db", () => ({
  getGuestDb: vi.fn(() => ({
    guestReadingProgress: {
      get: (id: string) => mockGet(id),
      put: (record: StoredGuestReadingProgress) => mockPut(record),
      delete: (id: string) => mockDelete(id),
    },
  })),
}));

const trackEventMock = vi.fn();
vi.mock("@/lib/analytics", () => ({
  trackEvent: (...args: unknown[]) => trackEventMock(...args),
}));

const toastErrorMock = vi.fn();
const toastSuccessMock = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccessMock(...args),
    error: (...args: unknown[]) => toastErrorMock(...args),
  },
}));

import { useReaderSettings } from "@/hooks/use-reader-settings";

const twoChapterItem: ReadingItem = {
  id: "test-a1-two-chapters",
  type: "BOOK",
  genre: "Short Stories",
  genreAr: "قصص قصيرة",
  title: "Two Chapter Test Book",
  titleAr: "كتاب تجريبي من فصلين",
  author: "ChunkMaster",
  difficulty: "A1",
  category: "Daily Life",
  coverGradient: { from: "#000", to: "#fff" },
  iconName: "BookOpen",
  chapters: [
    {
      index: 0,
      title: "Chapter 1",
      paragraphs: [
        { index: 0, text: "Chapter one paragraph one." },
        { index: 1, text: "Chapter one paragraph two." },
      ],
    },
    {
      index: 1,
      title: "Chapter 2",
      paragraphs: [
        { index: 0, text: "Chapter two paragraph one." },
        { index: 1, text: "Chapter two paragraph two." },
      ],
    },
  ],
};

describe("useReaderSettings (guest maxProgressPercentage SSOT)", () => {
  beforeEach(() => {
    guestReadingMap.clear();
    localStorage.clear();
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("persists maxProgressPercentage: 100, fires lesson_completed_100, and preserves 100% across earlier bookmarks and reset", async () => {
    const { result } = renderHook(() =>
      useReaderSettings({
        item: twoChapterItem,
        initialProgress: null,
        isGuest: true,
        t: (k: string) => k,
        isRTL: false,
      })
    );

    // Flush mount guestReadingProgress.get effect
    await act(async () => {});

    // Move to chapter 1 (last chapter) and bookmark last paragraph (index 1 => 100%)
    act(() => {
      result.current.setActiveChapterIndex(1);
    });

    await act(async () => {
      await result.current.handleBookmarkParagraph(1);
    });

    expect(result.current.progressPercentage).toBe(100);
    const afterComplete = guestReadingMap.get(twoChapterItem.id);
    expect(afterComplete).toBeDefined();
    expect(afterComplete?.progressPercentage).toBe(100);
    expect(afterComplete?.maxProgressPercentage).toBe(100);
    expect(trackEventMock).toHaveBeenCalledWith(
      "lesson_completed_100",
      expect.any(Object)
    );

    // Bookmark an earlier paragraph (< 100%): progressPercentage drops, maxProgressPercentage stays 100
    act(() => {
      result.current.setActiveChapterIndex(0);
    });

    await act(async () => {
      await result.current.handleBookmarkParagraph(0);
    });

    expect(result.current.progressPercentage).toBeLessThan(100);
    const afterBacktrack = guestReadingMap.get(twoChapterItem.id);
    expect(afterBacktrack?.progressPercentage).toBeLessThan(100);
    expect(afterBacktrack?.maxProgressPercentage).toBe(100);

    // Reset progress: delete must NOT be called, progressPercentage resets to 0, maxProgressPercentage stays 100
    vi.stubGlobal("confirm", vi.fn(() => true));

    await act(async () => {
      await result.current.handleResetProgress();
    });

    expect(mockDelete).not.toHaveBeenCalled();
    expect(result.current.progressPercentage).toBe(0);
    const afterReset = guestReadingMap.get(twoChapterItem.id);
    expect(afterReset?.progressPercentage).toBe(0);
    expect(afterReset?.maxProgressPercentage).toBe(100);
  });

  it("auth mode skips duplicate lesson_completed_100 when initialProgress already has maxProgressPercentage=100 and aborts 100% state + analytics on API failure", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ progress: { maxProgressPercentage: 100 } }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const { result: alreadyCompletedResult, unmount: unmountFirst } = renderHook(() =>
      useReaderSettings({
        item: twoChapterItem,
        initialProgress: {
          chapterIndex: 0,
          paragraphIndex: 0,
          progressPercentage: 0,
          maxProgressPercentage: 100,
        },
        isGuest: false,
        t: (k: string) => k,
        isRTL: false,
      })
    );

    act(() => {
      alreadyCompletedResult.current.setActiveChapterIndex(1);
    });

    await act(async () => {
      await alreadyCompletedResult.current.handleBookmarkParagraph(1);
    });

    expect(trackEventMock).not.toHaveBeenCalledWith(
      "lesson_completed_100",
      expect.anything()
    );
    unmountFirst();

    vi.clearAllMocks();
    const failingFetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: "Server error" }),
    });
    vi.stubGlobal("fetch", failingFetchMock);

    const { result: failingResult } = renderHook(() =>
      useReaderSettings({
        item: twoChapterItem,
        initialProgress: null,
        isGuest: false,
        t: (k: string) => k,
        isRTL: false,
      })
    );

    act(() => {
      failingResult.current.setActiveChapterIndex(1);
    });

    await act(async () => {
      await failingResult.current.handleBookmarkParagraph(1);
    });

    expect(failingResult.current.maxProgressPercentage).toBeLessThan(100);
    expect(trackEventMock).not.toHaveBeenCalledWith(
      "lesson_completed_100",
      expect.anything()
    );
    expect(toastErrorMock).toHaveBeenCalled();
  });
});
