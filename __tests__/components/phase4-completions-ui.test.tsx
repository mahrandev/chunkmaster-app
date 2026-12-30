// @vitest-environment happy-dom
import type { AnchorHTMLAttributes, ReactNode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CEFR_ORDER,
  LEVEL_TO_ESSENTIAL_BOOKS,
  type CurriculumLevel,
} from "@/data/curriculum-levels";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";
import { ESSENTIAL_BOOKS } from "@/lib/journey-tracks";
import { buildVocabUnitQuiz } from "@/lib/vocabulary-quiz";
import {
  getBookUnitsSummary,
  getEssentialUnitWords,
  type BookUnitSummary,
} from "@/lib/vocabulary-server";

interface MockGuestCompletionRow {
  id: string;
  contentType: "VOCAB_UNIT" | "SHADOWING" | "LISTENING";
  contentId: string;
  level: CurriculumLevel;
  score?: number | null;
  completedAt: string;
  updatedAt: string;
}

interface MockGuestReadingRow {
  itemId: string;
  itemType: "BOOK" | "STORY" | "ARTICLE";
  chapterIndex: number;
  paragraphIndex: number;
  progressPercentage: number;
  maxProgressPercentage?: number;
  updatedAt: string;
}

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockTrackEvent = vi.fn();
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
const mockSetActiveLevelClient = vi.fn();
const mockFetch = vi.fn();

let guestReadingRows: MockGuestReadingRow[] = [];
let guestCompletionRows: MockGuestCompletionRow[] = [];

const mockCompletionsGet = vi.fn(async (id: string) => {
  return guestCompletionRows.find((row) => row.id === id);
});

const mockCompletionsPut = vi.fn(async (row: MockGuestCompletionRow) => {
  const index = guestCompletionRows.findIndex((item) => item.id === row.id);
  if (index >= 0) {
    guestCompletionRows[index] = row;
  } else {
    guestCompletionRows.push(row);
  }
  return row.id;
});

const mockCompletionsToArray = vi.fn(async () => [...guestCompletionRows]);
const mockReadingToArray = vi.fn(async () => [...guestReadingRows]);

const TRANSLATIONS: Record<string, string> = {
  "courses.allLevels": "All Levels",
  "courses.chooseLevel": "Choose Level",
  "courses.chooseLevelHint": "Pick a level to see only its lessons and materials.",
  "courses.levelA1": "Beginner",
  "courses.levelA2": "Elementary",
  "courses.levelB1": "Intermediate",
  "courses.levelB2": "Upper-Intermediate",
  "courses.backToLevel": "Back to Level {level}",
  "courses.statusAll": "All",
  "courses.statusInProgress": "In Progress",
  "courses.statusNotCompleted": "Not Completed",
  "courses.statusCompleted": "100% Completed ✓",
  "filters.filter": "Filter",
  "filters.title": "Filters",
  "filters.description": "Choose filters to narrow the list.",
  "filters.level": "Level",
  "filters.status": "Status",
  "filters.contentType": "Type",
  "filters.genre": "Genre",
  "filters.reset": "Reset",
  "filters.resetAll": "Reset all",
  "filters.showResults": "Show results",
  "filters.showResultsCount": "Show results ({count})",
  "filters.removeFilter": "Remove {label} filter",
  "vocabulary.badge": "3,600 Essential Words · 180 Units",
  "vocabulary.title": "Core Vocabulary Course",
  "vocabulary.subtitle": "Study high-frequency English words.",
  "vocabulary.searchPlaceholder": "Search core words...",
  "vocabulary.unitLabel": "Unit {unit}",
  "vocabulary.wordsBadge": "{count} words",
  "vocabulary.bookMetaSummary": "{units} units · {words} words",
  "vocabulary.unitTitle": "Book {book} · Unit {unit}",
  "vocabulary.bookLabel": "Book {book}",
  "vocabulary.startUnitTest": "Start Test",
  "vocabulary.unitTestOverlayTitle": "Book {book} · Unit {unit} Test",
  "vocabulary.unitCompletedToast": "Vocabulary unit recorded at 100%!",
  "vocabulary.backToUnits": "Back to Core Vocabulary",
  "vocabulary.prevUnit": "Prev Unit",
  "vocabulary.nextUnit": "Next Unit",
  "vocabulary.tapWordHint": "Tap any word.",
  "vocabulary.unitTestTitle": "Unit Mastery Quiz (5 Questions)",
  "vocabulary.unitTestDesc": "Score 80% or higher.",
  "exam.next": "Next",
  "exam.submit": "Submit",
  "exam.close": "Close",
  "exam.questionOf": "Question {current} of {total}",
  "exam.passedTitle": "Passed! 100% Complete",
  "exam.retryTitle": "Keep practicing",
  "exam.passingRule": "Passing score: {score}%",
  "exam.retake": "Retake Test",
  "hub.tabCompletions": "100% Completions",
  "hub.noCompletionsTitle": "No 100% completions in {level} yet",
  "hub.noCompletionsDesc": "Finish a lesson at 100%.",
  "hub.vocabCourse": "Core Vocabulary",
  "hub.shadowingCourse": "Shadowing",
  "hub.readingCourse": "Stories & Reading",
  "hub.listeningCourse": "Listening",
  "hub.completionsStartCourse": "Start",
  "hub.completionsBookComplete": "Book {book} Complete ({completed}/{total})",
  "hub.completionsBookProgress": "Book {book} ({completed}/{total})",
  "hub.completionsShowAll": "Show all ({count})",
  "hub.completionsShowLess": "Show less",
  "study.listen": "Listen",
  "cards.saveError": "Failed to save card",
};

function translateEn(
  key: string,
  params?: Record<string, string | number>
): string {
  let template = TRANSLATIONS[key] ?? key;
  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      template = template.replace(
        new RegExp(`\\{${paramKey}\\}`, "g"),
        String(paramValue)
      );
    }
  }
  return template;
}

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: string | { pathname?: string };
    children?: ReactNode;
  }) => (
    <a href={typeof href === "string" ? href : (href?.pathname ?? "#")} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    className,
    width,
    height,
  }: {
    src: string | { src?: string };
    alt?: string;
    className?: string;
    width?: number;
    height?: number;
    fill?: boolean;
    sizes?: string;
    priority?: boolean;
  }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={typeof src === "string" ? src : (src?.src ?? "")}
      alt={alt ?? ""}
      className={className}
      width={width}
      height={height}
    />
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: mockRefresh,
  }),
  usePathname: () => "/",
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: "en" as const,
    setLocale: vi.fn(),
    t: translateEn,
    isRTL: false,
    isPending: false,
  }),
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}));

vi.mock("@/lib/tts", () => ({
  speak: vi.fn(),
  prefetchTts: vi.fn(),
  stopSpeaking: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

vi.mock("@/lib/active-level", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/active-level")>();
  return {
    ...actual,
    getActiveLevelClient: () => "A1" as const,
    setActiveLevelClient: (...args: unknown[]) => mockSetActiveLevelClient(...args),
    getUnlockedLevelClient: () => "B2" as const,
  };
});

vi.mock("@/hooks/use-dashboard-data", () => ({
  useDashboardData: () => ({
    loading: false,
    data: {
      totalCards: 0,
      dueCards: 0,
      streak: 0,
      successRate: 0,
      stats: [],
      categories: [],
    },
  }),
}));

vi.mock("@/components/shared/auth-modal-context", () => ({
  AuthModalProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
  useAuthModal: () => ({
    isOpen: false,
    promptReason: null,
    openModal: vi.fn(),
    closeModal: vi.fn(),
  }),
}));

vi.mock("@/lib/db/guest-db", () => ({
  getGuestDb: () => ({
    guestCards: {
      toArray: vi.fn().mockResolvedValue([]),
      count: vi.fn().mockResolvedValue(0),
      where: vi.fn(() => ({
        anyOfIgnoreCase: () => ({ toArray: vi.fn().mockResolvedValue([]) }),
        equalsIgnoreCase: () => ({ first: vi.fn().mockResolvedValue(null) }),
        belowOrEqual: () => ({ count: vi.fn().mockResolvedValue(0) }),
      })),
    },
    guestStats: {
      toArray: vi.fn().mockResolvedValue([]),
    },
    guestReadingProgress: {
      toArray: () => mockReadingToArray(),
    },
    guestLessonCompletions: {
      get: (id: string) => mockCompletionsGet(id),
      put: (row: MockGuestCompletionRow) => mockCompletionsPut(row),
      toArray: () => mockCompletionsToArray(),
      where: vi.fn((field: keyof MockGuestCompletionRow) => ({
        equals: vi.fn((value: string) => ({
          toArray: vi.fn(async () =>
            guestCompletionRows.filter((row) => row[field] === value)
          ),
        })),
      })),
    },
  }),
  generateGuestId: () => "guest_test_1",
}));

import { ShadowingGalleryClient } from "@/app/(app)/practice/shadowing/shadowing-gallery-client";
import { VocabularyClient } from "@/app/(app)/vocabulary/vocabulary-client";
import { VocabUnitClient } from "@/app/(app)/vocabulary/[bookNum]/[unitNum]/vocab-unit-client";
import { LevelHubGuestClient } from "@/components/hub/level-hub-guest-client";

function buildVocabularyFixtures() {
  const booksMeta = ESSENTIAL_BOOKS.map((book) => ({
    num: book.num,
    levelCode: book.levelCode,
    titleEn: book.titleEn,
    titleAr: book.titleAr,
    subtitleEn: book.subtitleEn,
    subtitleAr: book.subtitleAr,
    totalWords: book.totalWords,
  }));

  const unitsByBook: Record<number, BookUnitSummary[]> = {};
  for (const level of CEFR_ORDER) {
    for (const bookNum of LEVEL_TO_ESSENTIAL_BOOKS[level]) {
      unitsByBook[bookNum] = getBookUnitsSummary(bookNum);
    }
  }

  return { booksMeta, unitsByBook };
}

describe("Phase 4 Completions UI & Guest Persistence", () => {
  beforeEach(() => {
    guestReadingRows = [];
    guestCompletionRows = [];
    vi.clearAllMocks();
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });
    vi.stubGlobal("fetch", mockFetch);
    document.body.style.overflow = "";
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.body.style.overflow = "";
  });

  it("Finding #1a: ShadowingGalleryClient stays stable when initialCompletedIds is omitted and preserves guest Dexie badge across rerenders", async () => {
    const firstClip = SHADOWING_CLIPS[0];
    guestCompletionRows.push({
      id: `SHADOWING:${firstClip.id}`,
      contentType: "SHADOWING",
      contentId: firstClip.id,
      level: firstClip.difficulty,
      score: null,
      completedAt: "2026-11-26T10:00:00.000Z",
      updatedAt: "2026-11-26T10:00:00.000Z",
    });

    const { rerender } = render(<ShadowingGalleryClient isGuest={true} />);

    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    rerender(
      <ShadowingGalleryClient isGuest={true} initialLevel="A1" hubLevel={null} />
    );

    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    rerender(
      <ShadowingGalleryClient
        isGuest={true}
        initialLevel="A1"
        hubLevel={null}
        initialCompletedIds={[]}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });
  });

  it("Finding #1b: VocabularyClient stays stable when initialCompletedUnitIds is omitted and preserves guest Dexie badge across level switches and rerenders", async () => {
    const { booksMeta, unitsByBook } = buildVocabularyFixtures();
    guestCompletionRows.push({
      id: "VOCAB_UNIT:vocab:b1:u1",
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u1",
      level: "A1",
      score: 100,
      completedAt: "2026-11-26T10:00:00.000Z",
      updatedAt: "2026-11-26T10:00:00.000Z",
    });

    const { rerender } = render(
      <VocabularyClient
        booksMeta={booksMeta}
        unitsByBook={unitsByBook}
        initialLevel="A1"
        hubLevel={null}
        isGuest={true}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    const levelGroup = screen.getByRole("group", { name: "Choose Level" });

    await act(async () => {
      fireEvent.click(within(levelGroup).getByRole("button", { name: /B1/i }));
    });
    expect(screen.queryByText("100%")).toBeNull();

    await act(async () => {
      fireEvent.click(within(levelGroup).getByRole("button", { name: /A1/i }));
    });
    expect(screen.getByText("100%")).toBeDefined();

    rerender(
      <VocabularyClient
        booksMeta={booksMeta}
        unitsByBook={unitsByBook}
        initialLevel="A1"
        hubLevel={null}
        initialCompletedUnitIds={[]}
        isGuest={true}
      />
    );

    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });
  });

  it("Finding #3a: VocabUnitClient calls toast.error and does NOT show 100% badge when POST /api/completions fails in auth mode", async () => {
    const words = getEssentialUnitWords(1, 1);
    const quiz = buildVocabUnitQuiz(words);
    expect(quiz).toHaveLength(5);

    mockFetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => ({ error: "DB error" }),
    });

    render(
      <VocabUnitClient
        bookNum={1}
        unitNum={1}
        level="A1"
        words={words}
        initialSavedChunks={[]}
        isGuest={false}
      />
    );

    fireEvent.click(screen.getByRole("button", { name: /Start Test/i }));

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog).not.toBeNull();

    for (let i = 0; i < quiz.length; i += 1) {
      const correctOption = quiz[i].options[quiz[i].correctIndex];
      const optionButton = within(dialog!)
        .getAllByRole("button")
        .find((btn) => btn.textContent?.trim() === correctOption);
      expect(optionButton).toBeDefined();
      fireEvent.click(optionButton!);

      const advanceBtn = within(dialog!).getByRole("button", {
        name: /^(Next|Submit)$/i,
      });
      fireEvent.click(advanceBtn);
    }

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/completions",
        expect.objectContaining({ method: "POST" })
      );
      expect(mockToastError).toHaveBeenCalled();
    });

    expect(screen.queryByText("100% ✓")).toBeNull();
  });

  it("Finding #3b: VocabUnitClient in guest mode preserves existing score: 100 and original completedAt when retaken at 80%", async () => {
    const words = getEssentialUnitWords(1, 1);
    const quiz = buildVocabUnitQuiz(words);
    expect(quiz).toHaveLength(5);

    const originalCompletedAt = "2026-11-20T10:00:00.000Z";
    guestCompletionRows.push({
      id: "VOCAB_UNIT:vocab:b1:u1",
      contentType: "VOCAB_UNIT",
      contentId: "vocab:b1:u1",
      level: "A1",
      score: 100,
      completedAt: originalCompletedAt,
      updatedAt: originalCompletedAt,
    });

    render(
      <VocabUnitClient
        bookNum={1}
        unitNum={1}
        level="A1"
        words={words}
        initialSavedChunks={[]}
        isGuest={true}
      />
    );

    await act(async () => {});

    fireEvent.click(screen.getByRole("button", { name: /Start Test/i }));

    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement | null;
    expect(dialog).not.toBeNull();

    for (let i = 0; i < quiz.length; i += 1) {
      const chosenIndex = i < 4 ? quiz[i].correctIndex : (quiz[i].correctIndex + 1) % 4;
      const optionText = quiz[i].options[chosenIndex];
      const optionButton = within(dialog!)
        .getAllByRole("button")
        .find((btn) => btn.textContent?.trim() === optionText);
      expect(optionButton).toBeDefined();
      fireEvent.click(optionButton!);

      const advanceBtn = within(dialog!).getByRole("button", {
        name: /^(Next|Submit)$/i,
      });
      fireEvent.click(advanceBtn);
    }

    await waitFor(() => {
      expect(mockCompletionsPut).toHaveBeenCalledWith(
        expect.objectContaining({
          id: "VOCAB_UNIT:vocab:b1:u1",
          contentType: "VOCAB_UNIT",
          contentId: "vocab:b1:u1",
          score: 100,
          completedAt: originalCompletedAt,
        })
      );
    });
  });

  it("Finding #4: LevelHubGuestClient filters invalid/<80 guest completions via SSOT and sorts descending by completedAt", async () => {
    const secondA1Reading = READING_LIBRARY_METADATA.find(
      (item) =>
        item.difficulty === "A1" &&
        item.id !== "ali_baba" &&
        !isHiddenReadingItemId(item.id)
    );
    expect(secondA1Reading).toBeDefined();

    guestReadingRows.push(
      {
        itemId: secondA1Reading!.id,
        itemType: secondA1Reading!.type,
        chapterIndex: 0,
        paragraphIndex: 2,
        progressPercentage: 100,
        maxProgressPercentage: 100,
        updatedAt: "2026-11-15T10:00:00.000Z",
      },
      {
        itemId: "ali_baba",
        itemType: "STORY",
        chapterIndex: 0,
        paragraphIndex: 3,
        progressPercentage: 100,
        maxProgressPercentage: 100,
        updatedAt: "2026-11-18T10:00:00.000Z",
      }
    );

    guestCompletionRows.push(
      {
        id: "VOCAB_UNIT:vocab:b1:u1",
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b1:u1",
        level: "A1",
        score: 90,
        completedAt: "2026-11-25T10:00:00.000Z",
        updatedAt: "2026-11-25T10:00:00.000Z",
      },
      {
        id: "VOCAB_UNIT:vocab:b1:u2",
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b1:u2",
        level: "A1",
        score: 60,
        completedAt: "2026-11-24T10:00:00.000Z",
        updatedAt: "2026-11-24T10:00:00.000Z",
      },
      {
        id: "VOCAB_UNIT:vocab:b9:u99",
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b9:u99",
        level: "A1",
        score: 100,
        completedAt: "2026-11-24T10:00:00.000Z",
        updatedAt: "2026-11-24T10:00:00.000Z",
      }
    );

    const { container } = render(<LevelHubGuestClient initialLevel="A1" />);

    const vocabToggle = await waitFor(() =>
      screen.getByRole("button", { name: /Core Vocabulary/i })
    );
    const readingToggle = screen.getByRole("button", {
      name: /Stories & Reading/i,
    });

    expect(vocabToggle.getAttribute("aria-expanded")).toBe("false");
    expect(readingToggle.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(vocabToggle);
    fireEvent.click(readingToggle);

    const vocabUnit1Link = container.querySelector('a[href="/vocabulary/1/1"]');
    expect(vocabUnit1Link).not.toBeNull();
    expect(vocabUnit1Link?.textContent).toContain("U1");
    expect(vocabUnit1Link?.textContent).toContain("✓");

    expect(container.querySelector('a[href="/vocabulary/1/2"]')).toBeNull();
    expect(screen.queryByText("vocab:b9:u99")).toBeNull();
    expect(screen.getByText("Ali Baba and the Forty Thieves")).toBeDefined();
    expect(screen.getByText(secondA1Reading!.title)).toBeDefined();

    const readingHrefs = Array.from(container.querySelectorAll("a"))
      .map((anchor) => anchor.getAttribute("href"))
      .filter(
        (href): href is string =>
          href === "/reading/ali_baba" ||
          href === `/reading/${secondA1Reading!.id}`
      );

    expect(readingHrefs).toEqual([
      "/reading/ali_baba",
      `/reading/${secondA1Reading!.id}`,
    ]);
  });
});
