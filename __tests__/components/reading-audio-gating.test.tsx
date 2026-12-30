// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import enJson from "@/locales/en.json";
import type { ReadingItem } from "@/types";
import type { UseReaderTtsReturn } from "@/hooks/use-reader-tts";
import { ReaderInfo } from "@/components/reading/ReaderInfo";
import { ReaderToolbar } from "@/components/reading/ReaderToolbar";

function lookupNestedKey(obj: unknown, key: string): string | null {
  const parts = key.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (
      current &&
      typeof current === "object" &&
      part in (current as Record<string, unknown>)
    ) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return null;
    }
  }
  return typeof current === "string" ? current : null;
}

vi.mock("next/image", () => ({
  default: ({ alt, src }: { alt: string; src: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt} src={src} />
  ),
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: "en",
    isRTL: false,
    setLocale: vi.fn(),
    isPending: false,
    t: (key: string) => lookupNestedKey(enJson, key) ?? key,
  }),
}));

function makeReadingItem(hasAudio: boolean): ReadingItem {
  return {
    id: hasAudio ? "ali_baba" : "great_gatsby",
    title: hasAudio ? "Ali Baba" : "The Great Gatsby",
    titleAr: hasAudio ? "علي بابا" : "غاتسبي العظيم",
    author: hasAudio ? "Folk Tale" : "F. Scott Fitzgerald",
    type: hasAudio ? "STORY" : "BOOK",
    genre: hasAudio ? "Short Stories" : "Novels",
    genreAr: hasAudio ? "قصص قصيرة" : "روايات",
    category: "Reading Library",
    difficulty: hasAudio ? "A2" : "B2",
    narratorAccent: hasAudio ? "UK" : "US",
    hasAudio,
    pagesCount: 10,
    iconName: "book-open",
    coverGradient: { from: "#111827", to: "#374151" },
    description: "Test reading item description.",
    descriptionAr: "وصف اختباري.",
    chapters: [
      {
        index: 0,
        title: "Chapter 1",
        paragraphs: [{ index: 0, text: "Sample opening sentence." }],
      },
    ],
  };
}

function makeReaderTts(isStaticAudio: boolean): UseReaderTtsReturn {
  return {
    status: "idle",
    isStaticAudio,
    segmentIndex: 0,
    totalSegments: isStaticAudio ? 1 : 0,
    activeParagraphIndex: null,
    isSpeakingParagraph: () => false,
    togglePlayPause: vi.fn(),
    playParagraph: vi.fn(),
    prevSegment: vi.fn(),
    nextSegment: vi.fn(),
    rewind5s: vi.fn(),
    stop: vi.fn(),
    pauseForLookup: vi.fn(),
    resumeAfterLookup: vi.fn(),
  } as unknown as UseReaderTtsReturn;
}

describe("reading text-only vs recorded audio UI gating", () => {
  afterEach(() => {
    cleanup();
  });

  it("hides the narrator badge in ReaderInfo for text-only books and shows it for recorded books", () => {
    const { rerender } = render(
      <ReaderInfo
        item={makeReadingItem(false)}
        progressPercentage={0}
        bookmarkedParagraphIndex={null}
        setViewMode={vi.fn()}
        handleResetProgress={vi.fn(async () => undefined)}
        scrollToParagraph={vi.fn()}
      />
    );

    expect(screen.queryByTestId("reader-info-accent-badge")).toBeNull();

    rerender(
      <ReaderInfo
        item={makeReadingItem(true)}
        progressPercentage={0}
        bookmarkedParagraphIndex={null}
        setViewMode={vi.fn()}
        handleResetProgress={vi.fn(async () => undefined)}
        scrollToParagraph={vi.fn()}
      />
    );

    expect(screen.getByTestId("reader-info-accent-badge")).toBeTruthy();
  });

  it("hides Listen controls and narrator badge in ReaderToolbar when isStaticAudio is false", () => {
    const { rerender } = render(
      <ReaderToolbar
        item={makeReadingItem(false)}
        activeChapterIndex={0}
        setActiveChapterIndex={vi.fn()}
        readerTts={makeReaderTts(false)}
        smartSelectActive={false}
        toggleSmartSelect={vi.fn()}
        fontSize="base"
        fontFamily="serif"
        lineHeight="relaxed"
        showSettings={false}
        setShowSettings={vi.fn()}
        changeFontSize={vi.fn()}
        changeFontFamily={vi.fn()}
        changeLineHeight={vi.fn()}
        clearSmartSelection={vi.fn()}
      />
    );

    expect(screen.queryByRole("button", { name: /Listen/i })).toBeNull();
    expect(screen.queryByTestId("reader-toolbar-accent-badge")).toBeNull();

    rerender(
      <ReaderToolbar
        item={makeReadingItem(true)}
        activeChapterIndex={0}
        setActiveChapterIndex={vi.fn()}
        readerTts={makeReaderTts(true)}
        smartSelectActive={false}
        toggleSmartSelect={vi.fn()}
        fontSize="base"
        fontFamily="serif"
        lineHeight="relaxed"
        showSettings={false}
        setShowSettings={vi.fn()}
        changeFontSize={vi.fn()}
        changeFontFamily={vi.fn()}
        changeLineHeight={vi.fn()}
        clearSmartSelection={vi.fn()}
      />
    );

    expect(screen.getByRole("button", { name: /Listen/i })).toBeTruthy();
    expect(screen.getByTestId("reader-toolbar-accent-badge")).toBeTruthy();
  });
});
