// @vitest-environment happy-dom
import type { AnchorHTMLAttributes, ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enJson from "@/locales/en.json";
import arJson from "@/locales/ar.json";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import { READING_LIBRARY_METADATA } from "@/data/reading-library";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { isHiddenReadingItemId } from "@/features/reading/library-visibility";
import { FilterBar, type FilterGroup } from "@/components/shared/filter-bar";
import { CourseLevelHeader } from "@/components/courses/course-level-header";
import { ShadowingGalleryClient } from "@/app/(app)/practice/shadowing/shadowing-gallery-client";
import { ReadingClient } from "@/app/(app)/reading/reading-client";
import { CardsClient } from "@/app/(app)/cards/cards-client";
import type { CardData } from "@/types";

interface MockGuestCompletionRow {
  id: string;
  contentType: "VOCAB_UNIT" | "SHADOWING" | "LISTENING";
  contentId: string;
  level: CurriculumLevel;
  score?: number | null;
  completedAt: string;
  updatedAt: string;
}

const mockPush = vi.fn();
const mockTrackEvent = vi.fn();
let mockLocale: "en" | "ar" = "en";
let mockIsRTL = false;
let mockSearchParams = new URLSearchParams();
let guestCompletionRows: MockGuestCompletionRow[] = [];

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

function translateActive(
  key: string,
  params?: Record<string, string | number>
): string {
  const dict = mockLocale === "ar" ? arJson : enJson;
  let template = lookupNestedKey(dict, key) ?? key;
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
    loading?: string;
    onError?: () => void;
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
    refresh: vi.fn(),
  }),
  usePathname: () => "/cards",
  useSearchParams: () => mockSearchParams,
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: mockLocale,
    setLocale: vi.fn(),
    t: translateActive,
    isRTL: mockIsRTL,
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

vi.mock("@/components/shared/share-button", () => ({
  ShareButton: () => null,
}));

vi.mock("@/components/shared/context-modal", () => ({
  ContextModal: () => null,
}));

vi.mock("@/lib/db/guest-db", () => ({
  getGuestDb: () => ({
    guestReadingProgress: {
      toArray: vi.fn().mockResolvedValue([]),
    },
    guestLessonCompletions: {
      toArray: vi.fn(async () => [...guestCompletionRows]),
      where: vi.fn((field: keyof MockGuestCompletionRow) => ({
        equals: vi.fn((value: string) => ({
          toArray: vi.fn(async () =>
            guestCompletionRows.filter((row) => row[field] === value)
          ),
        })),
      })),
    },
  }),
}));

function makeCard(overrides: Partial<CardData> = {}): CardData {
  return {
    id: "card-1",
    userId: "user-1",
    chunk: "break the ice",
    ipa: "breɪk ði aɪs",
    meaning: "يكسر الجليد",
    example: "She told a joke to break the ice.",
    category: "Daily Conversation",
    wordType: "Idiom",
    language: "en",
    imageRef: null,
    imageUrl: null,
    due: new Date(Date.now() - 60_000).toISOString(),
    reps: 1,
    tense: "N/A",
    conclusions: null,
    fsrsState: 1,
    stability: 1,
    difficulty: 5,
    elapsedDays: 0,
    scheduledDays: 1,
    lapses: 0,
    learningSteps: 0,
    lastReview: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

describe("Task 7 Unified FilterBar & 5-Page Integration", () => {
  beforeEach(() => {
    mockLocale = "en";
    mockIsRTL = false;
    mockSearchParams = new URLSearchParams();
    guestCompletionRows = [];
    vi.clearAllMocks();
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("FilterBar tracks active count, removable chips, locked options, RTL Dialog, trailing slot, and onResetAll", () => {
    mockLocale = "ar";
    mockIsRTL = true;

    const onLevelChange = vi.fn();
    const onStatusChange = vi.fn();
    const onResetAll = vi.fn();

    const groups: FilterGroup[] = [
      {
        id: "level",
        label: "المستوى",
        value: "A2",
        defaultValue: "ALL",
        onChange: onLevelChange,
        options: [
          { value: "ALL", label: "كل المستويات", count: 20 },
          { value: "A1", label: "A1", count: 8 },
          { value: "A2", label: "A2", count: 12 },
          {
            value: "B1",
            label: "B1",
            count: 6,
            locked: true,
            lockedTitle: "مقفل",
          },
        ],
      },
      {
        id: "status",
        label: "الحالة",
        value: "ALL",
        defaultValue: "ALL",
        onChange: onStatusChange,
        options: [
          { value: "ALL", label: "الكل" },
          { value: "COMPLETED", label: "مكتمل 100% ✓" },
        ],
      },
    ];

    render(
      <FilterBar
        groups={groups}
        resultsCount={12}
        onResetAll={onResetAll}
        trailing={<div data-testid="trailing-slot">Search Slot</div>}
      />
    );

    const trigger = screen.getByTestId("filter-bar-trigger");
    expect(trigger.textContent).toContain("تصفية");
    expect(trigger.textContent).toContain("·");
    expect(trigger.textContent).toContain("1");
    expect(screen.getByTestId("trailing-slot")).toBeDefined();

    // Remove active chip calls onChange(defaultValue)
    const removeChipBtn = screen.getByRole("button", {
      name: "إزالة فلتر A2",
    });
    fireEvent.click(removeChipBtn);
    expect(onLevelChange).toHaveBeenCalledWith("ALL");

    // Inline reset invokes custom onResetAll
    fireEvent.click(screen.getByRole("button", { name: "إعادة ضبط" }));
    expect(onResetAll).toHaveBeenCalledTimes(1);

    // Open Dialog in RTL
    fireEvent.click(trigger);
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute("dir")).toBe("rtl");

    const a2Option = within(dialog).getByRole("button", { name: /^A2/i });
    expect(a2Option.getAttribute("aria-pressed")).toBe("true");

    const lockedB1 = within(dialog).getByRole("button", {
      name: /^B1/i,
    }) as HTMLButtonElement;
    expect(lockedB1.disabled).toBe(true);
    expect(lockedB1.getAttribute("aria-disabled")).toBe("true");
    fireEvent.click(lockedB1);
    expect(onLevelChange).not.toHaveBeenCalledWith("B1");

    const showResultsBtn = within(dialog).getByRole("button", {
      name: "عرض النتائج (12)",
    });
    fireEvent.click(showResultsBtn);
    expect(document.body.querySelector('[role="dialog"]')).toBeNull();
  });

  it("CourseLevelHeader shows a visible A1-B2 level switcher, locks higher levels, keeps hub back link, and keeps Level out of FilterBar dialog", () => {
    const onLevelChange = vi.fn();
    const onStatusFilterChange = vi.fn();

    const { rerender } = render(
      <CourseLevelHeader
        activeLevel="A2"
        onLevelChange={onLevelChange}
        hubLevel="A2"
        maxUnlockedLevel="A2"
        counts={{ A1: 10, A2: 8, B1: 8, B2: 8 }}
        statusFilter="ALL"
        onStatusFilterChange={onStatusFilterChange}
        showStatusFilter
        resultsCount={8}
      />
    );

    const backLink = screen.getByRole("link", { name: /Back to Level A2/i });
    expect(backLink.getAttribute("href")).toBe("/");

    // Level switcher is always visible instead of hidden inside the Filter dialog
    const levelGroup = screen.getByRole("group", { name: "Choose Level" });
    const a2Button = within(levelGroup).getByRole("button", { name: /A2/i });
    expect(a2Button.getAttribute("aria-pressed")).toBe("true");
    const a1Button = within(levelGroup).getByRole("button", { name: /A1/i });
    expect(a1Button.getAttribute("aria-pressed")).toBe("false");

    const lockedB1 = within(levelGroup).getByRole("button", {
      name: /B1/i,
    }) as HTMLButtonElement;
    const lockedB2 = within(levelGroup).getByRole("button", {
      name: /B2/i,
    }) as HTMLButtonElement;
    expect(lockedB1.disabled).toBe(true);
    expect(lockedB2.disabled).toBe(true);
    fireEvent.click(lockedB1);
    expect(onLevelChange).not.toHaveBeenCalledWith("B1");

    fireEvent.click(a1Button);
    expect(onLevelChange).toHaveBeenCalledWith("A1");

    // Filter dialog now only holds non-level filters such as Status
    fireEvent.click(screen.getByTestId("filter-bar-trigger"));
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(within(dialog).queryByRole("group", { name: "Level" })).toBeNull();
    expect(within(dialog).getByRole("group", { name: "Status" })).toBeDefined();
    fireEvent.click(
      within(dialog).getByRole("button", { name: /100% Completed/i })
    );
    expect(onStatusFilterChange).toHaveBeenCalledWith("COMPLETED");
    fireEvent.click(
      within(dialog).getByRole("button", { name: /Show results \(8\)/i })
    );

    rerender(
      <CourseLevelHeader
        activeLevel="A1"
        onLevelChange={onLevelChange}
        hubLevel="A2"
        maxUnlockedLevel="A2"
        counts={{ A1: 10, A2: 8, B1: 8, B2: 8 }}
        statusFilter="ALL"
        onStatusFilterChange={onStatusFilterChange}
        showStatusFilter
        resultsCount={10}
      />
    );

    const updatedGroup = screen.getByRole("group", { name: "Choose Level" });
    expect(
      within(updatedGroup).getByRole("button", { name: /A1/i }).getAttribute(
        "aria-pressed"
      )
    ).toBe("true");
  });

  it("ShadowingGalleryClient shows visible level tabs, filters by level & status for both auth and guest, and resets pagination to page 1", async () => {
    const a1Clips = SHADOWING_CLIPS.filter((c) => c.difficulty === "A1");
    const a2Clips = SHADOWING_CLIPS.filter((c) => c.difficulty === "A2");
    expect(a1Clips.length).toBeGreaterThanOrEqual(2);
    expect(a2Clips.length).toBeGreaterThanOrEqual(10);

    const completedClip = a2Clips[0];
    const notCompletedClip = a2Clips[1];

    // 1. Authenticated mode opens on a single level (no mixed A1-B2 page)
    const authRender = render(
      <ShadowingGalleryClient
        isGuest={false}
        initialLevel="A2"
        initialCompletedIds={[completedClip.id]}
      />
    );

    expect(authRender.container.textContent).toContain(completedClip.titleEn);
    expect(authRender.container.textContent).not.toContain(a1Clips[0].titleEn);

    // Navigate to Page 2 first, then switch level -> pagination resets to Page 1 and only A1 clips render
    const page2Btn = screen.getByRole("button", { name: "2" });
    fireEvent.click(page2Btn);
    expect(page2Btn.getAttribute("aria-current")).toBe("page");

    const levelGroup = screen.getByRole("group", { name: "Choose Level" });
    fireEvent.click(within(levelGroup).getByRole("button", { name: /A1/i }));
    expect(authRender.container.textContent).toContain(a1Clips[0].titleEn);
    expect(authRender.container.textContent).not.toContain(completedClip.titleEn);
    expect(
      screen.getByRole("button", { name: "1" }).getAttribute("aria-current")
    ).toBe("page");
    if (a1Clips.length > 9) {
      expect(screen.getByRole("button", { name: "2" })).toBeDefined();
    } else {
      expect(screen.queryByRole("button", { name: "2" })).toBeNull();
    }

    // Return to A2 and combine level tab + Status filter
    fireEvent.click(within(levelGroup).getByRole("button", { name: /A2/i }));
    expect(
      screen.getByRole("button", { name: "1" }).getAttribute("aria-current")
    ).toBe("page");

    fireEvent.click(screen.getByTestId("filter-bar-trigger"));
    const authDialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    expect(
      within(authDialog).queryByRole("group", { name: "Level" })
    ).toBeNull();
    expect(
      within(authDialog).getByRole("button", { name: "Not Completed" })
    ).toBeDefined();

    fireEvent.click(
      within(authDialog).getByRole("button", { name: /100% Completed/i })
    );
    fireEvent.click(
      within(authDialog).getByRole("button", { name: /Show results \(1\)/i })
    );

    expect(authRender.container.textContent).toContain(completedClip.titleEn);
    expect(authRender.container.textContent).not.toContain(
      notCompletedClip.titleEn
    );

    // Switch to Not Completed -> hides completedClip and resets pagination cleanly
    fireEvent.click(screen.getByTestId("filter-bar-trigger"));
    const authDialog2 = document.body.querySelector('[role="dialog"]') as HTMLElement;
    fireEvent.click(
      within(authDialog2).getByRole("button", { name: "Not Completed" })
    );
    fireEvent.click(
      within(authDialog2).getByRole("button", { name: /Show results/i })
    );

    expect(authRender.container.textContent).not.toContain(completedClip.titleEn);
    expect(authRender.container.textContent).toContain(notCompletedClip.titleEn);

    authRender.unmount();
    cleanup();

    // 2. Guest mode with Dexie guestLessonCompletions
    const guestDoneClip = a1Clips[1];
    guestCompletionRows = [
      {
        id: `SHADOWING:${guestDoneClip.id}`,
        contentType: "SHADOWING",
        contentId: guestDoneClip.id,
        level: guestDoneClip.difficulty,
        score: 100,
        completedAt: "2026-12-01T10:00:00.000Z",
        updatedAt: "2026-12-01T10:00:00.000Z",
      },
    ];

    const guestRender = render(
      <ShadowingGalleryClient isGuest={true} initialLevel="A1" />
    );

    await waitFor(() => {
      expect(screen.getByText("100%")).toBeDefined();
    });

    fireEvent.click(screen.getByTestId("filter-bar-trigger"));
    const guestDialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    fireEvent.click(
      within(guestDialog).getByRole("button", { name: /100% Completed/i })
    );
    fireEvent.click(
      within(guestDialog).getByRole("button", { name: /Show results \(1\)/i })
    );

    expect(guestRender.container.textContent).toContain(guestDoneClip.titleEn);
    expect(guestRender.container.textContent).not.toContain(a1Clips[0].titleEn);
  });

  it("ReadingClient separates Level tabs from FilterBar (Status, Type, Genre) and resets incompatible genre when Type changes", () => {
    const visibleBooks = READING_LIBRARY_METADATA.filter(
      (item) => !isHiddenReadingItemId(item.id)
    );
    const firstArticle = visibleBooks.find(
      (item) => item.type === "ARTICLE" && item.difficulty === "B1"
    );
    expect(firstArticle).toBeDefined();
    expect(firstArticle!.difficulty).toBe("B1");

    const { container } = render(
      <ReadingClient
        books={visibleBooks}
        initialProgress={[]}
        isGuest={false}
        initialLevel="B1"
        maxUnlockedLevel="B2"
      />
    );

    // Level tabs are always visible at the top, independent of FilterBar
    const levelGroup = screen.getByRole("group", { name: "Choose Level" });
    expect(
      within(levelGroup).getByRole("button", { name: /B1/i }).getAttribute(
        "aria-pressed"
      )
    ).toBe("true");
    expect(container.textContent).toContain(firstArticle!.title);

    fireEvent.click(screen.getByTestId("filter-bar-trigger"));
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;

    // Filter dialog holds Status, Type, and Genre — never Level
    expect(within(dialog).queryByRole("group", { name: "Level" })).toBeNull();
    expect(within(dialog).getByRole("group", { name: "Status" })).toBeDefined();
    expect(within(dialog).getByRole("group", { name: "Type" })).toBeDefined();
    expect(within(dialog).getByRole("group", { name: "Genre" })).toBeDefined();

    // Select "Novels" (valid for B2), then switch Type to "Articles" -> genre resets to ALL
    fireEvent.click(within(dialog).getByRole("button", { name: "Novels" }));
    fireEvent.click(within(dialog).getByRole("button", { name: /^Articles/i }));

    fireEvent.click(
      within(dialog).getByRole("button", { name: /Show results/i })
    );

    expect(screen.queryByRole("button", { name: "Remove Novels filter" })).toBeNull();
    expect(container.textContent).toContain(firstArticle!.title);
  });

  it("CardsClient renders 3-group FilterBar from URL params and clears all 3 filters atomically on Reset", async () => {
    mockSearchParams = new URLSearchParams(
      "cat=Legal+English&type=Verb&due=Due"
    );

    render(
      <CardsClient
        initialCards={[
          makeCard({
            id: "card-legal-1",
            chunk: "enter into a contract",
            category: "Legal English",
            wordType: "Verb",
          }),
        ]}
        categories={["Daily Conversation", "Legal English"]}
        isGuest={false}
        currentPage={1}
        totalPages={1}
        totalCount={1}
      />
    );

    const trigger = screen.getByTestId("filter-bar-trigger");
    expect(trigger.textContent).toContain("3");
    expect(
      screen.getByRole("button", { name: "Remove Legal English filter" })
    ).toBeDefined();
    expect(screen.getByRole("button", { name: "Remove Verb filter" })).toBeDefined();
    expect(
      screen.getByRole("button", { name: "Remove Due for Review filter" })
    ).toBeDefined();

    // Reset clears cat, type, and due in one atomic router.push("/cards")
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledTimes(1);
      expect(mockPush).toHaveBeenCalledWith("/cards", { scroll: false });
    });

    // Opening modal and choosing a new Category pushes updated URL query param
    mockPush.mockClear();
    fireEvent.click(trigger);
    const dialog = document.body.querySelector('[role="dialog"]') as HTMLElement;
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Daily Conversation" })
    );

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith(
        expect.stringContaining("cat=Daily+Conversation"),
        { scroll: false }
      );
    });
  });
});
