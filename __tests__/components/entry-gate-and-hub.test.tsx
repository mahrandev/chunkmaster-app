// @vitest-environment happy-dom
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CompletionsCourseRows } from "@/components/hub/completions-course-rows";
import { EntryGate } from "@/components/hub/entry-gate";
import { LevelHubClient } from "@/components/hub/level-hub-client";
import { LevelHubGuestClient } from "@/components/hub/level-hub-guest-client";
import { VocabUnitClient } from "@/app/(app)/vocabulary/[bookNum]/[unitNum]/vocab-unit-client";
import {
  FocusedCourseExam,
  type CourseExamQuestion,
} from "@/components/tests/focused-course-exam";
import {
  getLevelCourseTotals,
  type CompletedItemRecord,
  type CurriculumLevel,
} from "@/data/curriculum-levels";
import { LISTENING_TRACKS } from "@/data/listening-tracks";
import type { EssentialMainWord } from "@/types/vocabulary";

// Hub tests do not mount the root layout's login dialog.
vi.mock("@/components/shared/auth-modal-context", () => ({ useAuthModal: () => ({ openPlanLogin: vi.fn() }) }));

const mockPush = vi.fn();
const mockRefresh = vi.fn();
const mockTrackEvent = vi.fn();
const mockSetActiveLevelClient = vi.fn();
const mockGetActiveLevelClient = vi.fn((): CurriculumLevel | null => null);
const mockSetUnlockedLevelClient = vi.fn();
const mockGetUnlockedLevelClient = vi.fn((): CurriculumLevel | null => null);
const mockGuestJourneyToArray = vi.fn(
  async (): Promise<Array<{ level: string; progress: number }>> => []
);
const mockGuestCardsToArray = vi.fn(
  async (): Promise<Array<{ category?: string | null }>> => []
);
const mockFetch = vi.fn();
const mockTranslate = vi.fn(
  (key: string, vars?: Record<string, string | number>) => {
    let template = TRANSLATIONS[key] ?? key;
    if (vars) {
      for (const [varKey, varValue] of Object.entries(vars)) {
        template = template.replaceAll(`{${varKey}}`, String(varValue));
      }
    }
    return template;
  }
);

const TRANSLATIONS: Record<string, string> = {
  "hub.placementCta": "Take Placement Test",
  "hub.startA1Cta": "Start at A1",
  "hub.comingSoon": "Coming soon",
  "hub.vocabCourse": "Core Vocabulary",
  "hub.shadowingCourse": "Shadowing",
  "hub.readingCourse": "Stories & Reading",
  "hub.listeningCourse": "Listening",
  "hub.dailyReview": "Daily FSRS Review",
  "hub.weeklyAiExam": "Weekly AI Exam",
  "hub.weeklyAiCooldown": "Available in {days}d {hours}h",
  "hub.careerTracks": "Career Tracks",
  "hub.completionsStartCourse": "Start",
  "hub.completionsBookComplete": "Book {book} Complete ({completed}/{total})",
  "hub.completionsBookProgress": "Book {book} ({completed}/{total})",
  "hub.completionsShowAll": "Show all ({count})",
  "hub.completionsShowLess": "Show less",
  "exam.next": "Next",
  "exam.submit": "Submit",
  "exam.close": "Close",
};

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
    t: (key: string, vars?: Record<string, string | number>) =>
      mockTranslate(key, vars),
    isRTL: false,
    isPending: false,
  }),
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: (...args: unknown[]) => mockTrackEvent(...args),
}));

vi.mock("@/lib/active-level", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/active-level")>();
  return {
    ...actual,
    setActiveLevelClient: (...args: unknown[]) => mockSetActiveLevelClient(...args),
    getActiveLevelClient: () => mockGetActiveLevelClient(),
    setUnlockedLevelClient: (...args: unknown[]) =>
      mockSetUnlockedLevelClient(...args),
    getUnlockedLevelClient: () => mockGetUnlockedLevelClient(),
  };
});

vi.mock("@/lib/db/guest-db", () => ({
  getGuestDb: () => ({
    guestCards: {
      toArray: () => mockGuestCardsToArray(),
      count: vi.fn().mockResolvedValue(0),
      where: vi.fn(() => ({
        anyOfIgnoreCase: () => ({ toArray: vi.fn().mockResolvedValue([]) }),
        equalsIgnoreCase: () => ({ first: vi.fn().mockResolvedValue(null) }),
        belowOrEqual: () => ({ count: vi.fn().mockResolvedValue(0) }),
      })),
    },
    guestStats: { toArray: vi.fn().mockResolvedValue([]) },
    guestReadingProgress: { toArray: vi.fn().mockResolvedValue([]) },
    guestJourneyProgress: { toArray: () => mockGuestJourneyToArray() },
  }),
  generateGuestId: () => "guest_1",
}));

vi.mock("@/lib/tts", () => ({
  speak: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

function makeHubData(overrides: Record<string, unknown> = {}) {
  return {
    totalCards: 12,
    dueCards: 4,
    streak: 3,
    successRate: 85,
    stats: [],
    completions: [],
    achievements: [],
    currentUser: {
      id: "u1",
      name: "Amr",
      image: null,
      cefrLevel: "A1",
      xp: 100,
    },
    weeklyExam: {
      eligible: false,
      completedCount: 0,
      cooldown: null,
    },
    ...overrides,
  };
}

function makeFiveQuestions(): CourseExamQuestion[] {
  return Array.from({ length: 5 }, (_, index) => ({
    id: `q-${index + 1}`,
    questionEn: `Question ${index + 1}: choose the right word.`,
    questionAr: `السؤال ${index + 1}`,
    options: ["Alpha", "Beta", "Gamma", "Delta"],
    correctIndex: 0,
    explanationAr: "Alpha is correct.",
  }));
}

describe("Phase 3 EntryGate, LevelHubClient, and FocusedCourseExam", () => {
  beforeEach(() => {
    mockGetActiveLevelClient.mockReturnValue(null);
    mockGetUnlockedLevelClient.mockReturnValue(null);
    mockGuestJourneyToArray.mockResolvedValue([]);
    mockGuestCardsToArray.mockResolvedValue([]);
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({ level: "A1" }),
    });
    vi.stubGlobal("fetch", mockFetch);
    document.body.style.overflow = "";
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    document.body.style.overflow = "";
  });

  it("EntryGate renders /tests?tab=placement link and Start at A1 handles guest vs authenticated", async () => {
    const { rerender } = render(<EntryGate isGuest={true} />);

    const placementLink = document.querySelector('a[href="/tests?tab=placement"]');
    expect(placementLink).not.toBeNull();

    const startA1GuestBtn = screen.getByRole("button", { name: /A1/i });
    await act(async () => {
      fireEvent.click(startA1GuestBtn);
    });

    expect(mockSetActiveLevelClient).toHaveBeenCalledWith("A1");
    expect(mockTrackEvent).toHaveBeenCalledWith("entry_gate_selected", {
      choice: "start_a1",
    });
    expect(mockFetch).not.toHaveBeenCalled();

    vi.clearAllMocks();
    rerender(<EntryGate isGuest={false} />);

    const startA1AuthBtn = screen.getByRole("button", { name: /A1/i });
    await act(async () => {
      fireEvent.click(startA1AuthBtn);
    });

    expect(mockSetActiveLevelClient).toHaveBeenCalledWith("A1");
    expect(mockTrackEvent).toHaveBeenCalledWith("entry_gate_selected", {
      choice: "start_a1",
    });
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/user/level",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ level: "A1" }),
        })
      );
    });
  });

  it("LevelHubClient gates higher levels (A2 unlocks A1+A2 and locks B1+B2), while B2 unlocks all 4 courses cleanly without COMING_SOON/NaN", async () => {
    // 1. User at A2 sees A1 & A2 unlocked and B1 & B2 locked
    const a2Render = render(
      <LevelHubClient
        initialLevel="A2"
        maxUnlockedLevel="A2"
        data={makeHubData({
          currentUser: {
            id: "u1",
            name: "Amr",
            image: null,
            cefrLevel: "A2",
            xp: 100,
          },
        })}
        isGuest={false}
      />
    );

    const a1Btn = screen.getByRole("button", { name: /^A1$/i }) as HTMLButtonElement;
    const a2Btn = screen.getByRole("button", { name: /^A2$/i }) as HTMLButtonElement;
    const b1Btn = screen.getByRole("button", { name: /^B1$/i }) as HTMLButtonElement;
    const b2Btn = screen.getByRole("button", { name: /^B2$/i }) as HTMLButtonElement;

    expect(a1Btn.disabled).toBe(false);
    expect(a2Btn.disabled).toBe(false);
    expect(b1Btn.disabled).toBe(true);
    expect(b2Btn.disabled).toBe(true);
    expect(screen.queryByRole("button", { name: /^C1$/i })).toBeNull();

    // Clicking locked B1 does NOT switch level
    await act(async () => {
      fireEvent.click(b1Btn);
    });
    expect(mockSetActiveLevelClient).not.toHaveBeenCalledWith("B1");

    // Clicking unlocked A1 switches view cleanly
    await act(async () => {
      fireEvent.click(a1Btn);
    });
    expect(mockSetActiveLevelClient).toHaveBeenCalledWith("A1");
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/user/level",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ level: "A1" }),
        })
      );
    });
    a2Render.unmount();
    cleanup();
    vi.clearAllMocks();

    // 2. User unlocked up to B2 can browse A1..B2 freely with all 4 courses active
    const { container } = render(
      <LevelHubClient
        initialLevel="A1"
        maxUnlockedLevel="B2"
        data={makeHubData({
          currentUser: {
            id: "u1",
            name: "Amr",
            image: null,
            cefrLevel: "B2",
            xp: 100,
          },
        })}
        isGuest={false}
      />
    );

    const initialHrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      a.getAttribute("href")
    );
    expect(initialHrefs).toEqual(
      expect.arrayContaining([
        "/vocabulary?level=A1",
        "/practice/shadowing?level=A1",
        "/reading?level=A1",
        "/listening?level=A1",
        "/study",
        "/tests?tab=weekly-ai",
        "/journey",
      ])
    );
    const weeklyAiLink = screen.getByRole("link", { name: /Weekly AI Exam/i });
    expect(weeklyAiLink.getAttribute("href")).toBe("/tests?tab=weekly-ai");

    expect(container.querySelectorAll('[aria-disabled="true"]')).toHaveLength(0);
    expect(container.textContent).not.toContain("0 / 0");
    expect(container.textContent).not.toContain("NaN");

    const b1Pill = screen.getByRole("button", { name: /^B1$/i });
    await act(async () => {
      fireEvent.click(b1Pill);
    });

    expect(mockSetActiveLevelClient).toHaveBeenCalledWith("B1");
    expect(mockTrackEvent).toHaveBeenCalledWith("level_switched", {
      fromLevel: "A1",
      toLevel: "B1",
    });
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/user/level",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ level: "B1" }),
        })
      );
    });

    const updatedHrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      a.getAttribute("href")
    );
    expect(updatedHrefs).toEqual(
      expect.arrayContaining([
        "/vocabulary?level=B1",
        "/practice/shadowing?level=B1",
        "/reading?level=B1",
        "/listening?level=B1",
      ])
    );
    expect(container.querySelectorAll('[aria-disabled="true"]')).toHaveLength(0);
    expect(container.textContent).not.toContain("0 / 0");
    expect(container.textContent).not.toContain("NaN");
  });

  it("LevelHubClient passes Math.floor cooldown remainder { days: 2, hours: 2 } to hub.weeklyAiCooldown when ~50h remain (not hours: 50)", () => {
    const fixedNow = new Date("2026-11-26T12:00:00.000Z").getTime();
    vi.spyOn(Date, "now").mockReturnValue(fixedNow);

    const fiftyHoursAhead = new Date(fixedNow + 50 * 3_600_000).toISOString();
    const { container } = render(
      <LevelHubClient
        initialLevel="A1"
        isGuest={true}
        data={makeHubData({
          weeklyExam: {
            eligible: true,
            completedCount: 4,
            cooldown: {
              canTakeTest: false,
              lastAttemptAt: new Date(fixedNow - 118 * 3_600_000).toISOString(),
              nextAvailableAt: fiftyHoursAhead,
              daysRemaining: 3,
              hoursRemaining: 50,
            },
          },
        })}
      />
    );

    expect(mockTranslate).toHaveBeenCalledWith("hub.weeklyAiCooldown", {
      days: 2,
      hours: 2,
    });
    expect(container.textContent).toContain("Available in 2d 2h");
    expect(container.textContent).not.toContain("50h");
  });

  it("LevelHubClient in guest mode switches unlocked levels locally without calling PATCH /api/user/level", async () => {
    render(
      <LevelHubClient
        initialLevel="A1"
        maxUnlockedLevel="A2"
        data={makeHubData()}
        isGuest={true}
      />
    );

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /^A2$/i }));
    });

    expect(mockSetActiveLevelClient).toHaveBeenCalledWith("A2");
    expect(mockTrackEvent).toHaveBeenCalledWith("level_switched", {
      fromLevel: "A1",
      toLevel: "A2",
    });
    expect(mockFetch).not.toHaveBeenCalledWith(
      "/api/user/level",
      expect.anything()
    );
  });

  it("LevelHubGuestClient syncs active level from client storage to B2 and credits guest 4000_Book_1 (600 words) to 100%", async () => {
    mockGetActiveLevelClient.mockReturnValue("B2");
    mockGetUnlockedLevelClient.mockReturnValue("B2");
    mockGuestJourneyToArray.mockResolvedValue([{ level: "4000_Book_1", progress: 600 }]);
    const { container } = render(
      <LevelHubGuestClient initialLevel="A1" initialMaxUnlockedLevel="B2" />
    );

    await waitFor(() => {
      expect(
        container.querySelector('a[href="/vocabulary?level=B2"]')
      ).not.toBeNull();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /^A1$/i }));
    });
    await waitFor(() => {
      const vocabLink = container.querySelector('a[href="/vocabulary?level=A1"]');
      expect(vocabLink?.textContent ?? "").toContain("100%");
    });
  });

  it("FocusedCourseExam locks body overflow while open, keeps top Close button visible after submit, and reports passed=true on >=4/5 and passed=false on <4/5", () => {
    document.body.style.overflow = "scroll";
    const onCompletePass = vi.fn();
    const onClose = vi.fn();

    const { container, unmount } = render(
      <FocusedCourseExam
        title="Book 1 Unit 1 Test"
        questions={makeFiveQuestions()}
        passingScore={80}
        onComplete={onCompletePass}
        onClose={onClose}
      />
    );

    const overlay = container.firstElementChild as HTMLElement | null;
    expect(overlay).not.toBeNull();
    const classTokens = (overlay?.className ?? "").split(/\s+/);
    expect(classTokens).toEqual(
      expect.arrayContaining(["fixed", "inset-0", "z-50", "bg-background", "overflow-y-auto"])
    );
    expect(document.body.style.overflow).toBe("hidden");

    // Step through 5 questions: 4 correct ("Alpha") + 1 wrong ("Beta") -> 4/5 = 80% -> passed: true
    for (let i = 0; i < 5; i += 1) {
      const optionPattern = i < 4 ? /^Alpha$/i : /^Beta$/i;
      fireEvent.click(screen.getByRole("button", { name: optionPattern }));
      const advanceBtn = screen.getByRole("button", {
        name: /Next|Submit|Finish|التالي|إرسال|إنهاء/i,
      });
      fireEvent.click(advanceBtn);
    }

    expect(onCompletePass).toHaveBeenCalledWith(
      expect.objectContaining({
        score: 80,
        correctCount: 4,
        totalCount: 5,
        passed: true,
      })
    );

    const closeButtons = screen.getAllByRole("button", {
      name: /Close|Exit|إغلاق|خروج/i,
    });
    expect(closeButtons.length).toBeGreaterThanOrEqual(2);
    fireEvent.click(closeButtons[0]);
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
    expect(document.body.style.overflow).toBe("scroll");

    // Second run: 3/5 correct -> 60% -> passed: false
    const onCompleteFail = vi.fn();
    const { unmount: unmountSecond } = render(
      <FocusedCourseExam
        title="Book 1 Unit 1 Test"
        questions={makeFiveQuestions()}
        passingScore={80}
        onComplete={onCompleteFail}
        onClose={onClose}
      />
    );

    for (let i = 0; i < 5; i += 1) {
      const optionPattern = i < 3 ? /^Alpha$/i : /^Beta$/i;
      fireEvent.click(screen.getByRole("button", { name: optionPattern }));
      const advanceBtn = screen.getByRole("button", {
        name: /Next|Submit|Finish|التالي|إرسال|إنهاء/i,
      });
      fireEvent.click(advanceBtn);
    }

    expect(onCompleteFail).toHaveBeenCalledWith(
      expect.objectContaining({
        score: 60,
        correctCount: 3,
        totalCount: 5,
        passed: false,
      })
    );
    unmountSecond();
  });

  it("FocusedCourseExam renders a clean empty-state message when questions=[] and calls onClose when Close is clicked", () => {
    const onComplete = vi.fn();
    const onClose = vi.fn();
    const { container } = render(
      <FocusedCourseExam
        title="Empty Course Exam"
        questions={[]}
        passingScore={80}
        onComplete={onComplete}
        onClose={onClose}
      />
    );

    const overlay = container.firstElementChild as HTMLElement | null;
    expect(overlay).not.toBeNull();
    const bodyParagraphs = Array.from(overlay?.querySelectorAll("p") ?? []);
    expect(bodyParagraphs.length).toBeGreaterThan(0);
    expect(overlay?.textContent ?? "").toMatch(
      /no\s*questions|empty|unavailable|not\s*enough|لا توجد|فارغ|exam\.(empty|no|unavailable)/i
    );

    const closeBtn = screen.getByRole("button", {
      name: /Close|Exit|إغلاق|خروج/i,
    });
    fireEvent.click(closeBtn);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("FocusedCourseExam invokes onClose when Escape is pressed", () => {
    const onComplete = vi.fn();
    const onClose = vi.fn();
    render(
      <FocusedCourseExam
        title="Escape Key Exam"
        questions={makeFiveQuestions()}
        passingScore={80}
        onComplete={onComplete}
        onClose={onClose}
      />
    );

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("VocabUnitClient avoids nested buttons in word rows and opens dialog via semantic word button", () => {
    const sampleWordWithoutIpa = {
      id: "w-no-ipa",
      book: 1,
      unit: 1,
      index_in_unit: 1,
      global_index: 1,
      word: "lantern",
      ipa: null,
      type: "main",
      wordType: "noun",
      meaning_clean: "A portable lamp with a handle.",
      meaningAr: "فانوس",
      example_clean: "She carried a lantern down the path.",
    } as unknown as EssentialMainWord;

    const sampleWordWithIpa: EssentialMainWord = {
      id: "w-with-ipa",
      book: 1,
      unit: 1,
      index_in_unit: 2,
      global_index: 2,
      word: "agree",
      ipa: "əˈɡriː",
      type: "main",
      wordType: "verb",
      meaning_clean: "To have the same opinion.",
      meaningAr: "يوافق",
      example_clean: "We agree on the final plan.",
    };

    const { container } = render(
      <VocabUnitClient
        bookNum={1}
        unitNum={1}
        level="A1"
        words={[sampleWordWithoutIpa, sampleWordWithIpa]}
        initialSavedChunks={[]}
        isGuest={false}
      />
    );

    expect(container.querySelectorAll('[role="button"] button').length).toBe(0);

    const wordTextEl = screen.getByText(sampleWordWithoutIpa.word);
    const detailBtn = wordTextEl.closest("button");
    expect(detailBtn).not.toBeNull();
    expect(detailBtn?.getAttribute("type")).toBe("button");

    const listenBtn = screen.getByRole("button", {
      name: new RegExp(`listen\\s+${sampleWordWithoutIpa.word}`, "i"),
    });
    expect(detailBtn?.contains(listenBtn)).toBe(false);

    fireEvent.click(detailBtn!);
    expect(document.body.querySelector('[role="dialog"]')).not.toBeNull();
  });

  it("VocabUnitClient renders DialogDescription inside the word detail modal even when ipa is null", async () => {
    const sampleWordWithoutIpa = {
      id: "w-no-ipa",
      book: 1,
      unit: 1,
      index_in_unit: 1,
      global_index: 1,
      word: "lantern",
      ipa: null,
      type: "main",
      wordType: "noun",
      meaning_clean: "A portable lamp with a handle.",
      meaningAr: "فانوس",
      example_clean: "She carried a lantern down the path.",
    } as unknown as EssentialMainWord;

    const sampleWordWithIpa: EssentialMainWord = {
      id: "w-with-ipa",
      book: 1,
      unit: 1,
      index_in_unit: 2,
      global_index: 2,
      word: "agree",
      ipa: "əˈɡriː",
      type: "main",
      wordType: "verb",
      meaning_clean: "To have the same opinion.",
      meaningAr: "يوافق",
      example_clean: "We agree on the final plan.",
    };

    render(
      <VocabUnitClient
        bookNum={1}
        unitNum={1}
        level="A1"
        words={[sampleWordWithoutIpa, sampleWordWithIpa]}
        initialSavedChunks={[]}
        isGuest={false}
      />
    );

    const wordTextEl = screen.getByText(sampleWordWithoutIpa.word);
    const trigger = wordTextEl.closest("button, [role='button']");
    expect(trigger).not.toBeNull();

    await act(async () => {
      fireEvent.click(trigger!);
    });

    const dialog = document.body.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    const dialogDescription = dialog?.querySelector(
      '[data-slot="dialog-description"]'
    );
    expect(dialogDescription).not.toBeNull();

    const describedById = dialog?.getAttribute("aria-describedby");
    if (describedById) {
      const target = document.getElementById(describedById);
      expect(target).not.toBeNull();
      expect(dialog?.contains(target)).toBe(true);
    }
  });
});

describe("Task 6 CompletionsCourseRows", () => {
  beforeEach(() => {
    mockGetActiveLevelClient.mockReturnValue(null);
    mockGetUnlockedLevelClient.mockReturnValue(null);
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({}),
    });
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("renders 4 compact rows collapsed by default with direct Start links when count is 0", () => {
    const a1Totals = getLevelCourseTotals("A1");

    const { container } = render(
      <LevelHubClient
        initialLevel="A1"
        maxUnlockedLevel="A1"
        data={makeHubData({ completions: [] })}
        isGuest={true}
      />
    );

    const startTargets: Array<{ label: string; href: string; total: number }> = [
      {
        label: "Start Core Vocabulary",
        href: "/vocabulary?level=A1",
        total: a1Totals.vocab,
      },
      {
        label: "Start Shadowing",
        href: "/practice/shadowing?level=A1",
        total: a1Totals.shadowing,
      },
      {
        label: "Start Stories & Reading",
        href: "/reading?level=A1",
        total: a1Totals.reading,
      },
      {
        label: "Start Listening",
        href: "/listening?level=A1",
        total: a1Totals.listening,
      },
    ];

    for (const target of startTargets) {
      const startLink = screen.getByRole("link", { name: target.label });
      expect(startLink.getAttribute("href")).toBe(target.href);
      expect(container.textContent).toContain(`0 / ${target.total}`);
    }

    expect(container.querySelectorAll("[aria-expanded]")).toHaveLength(0);
  });

  it("expands and collapses Vocabulary with Book Complete banner and strict numeric U1..U30 sorting", () => {
    const shuffledUnits = [
      10, 2, 1, 20, 3, 19, 11, 30, 4, 29, 5, 12, 21, 6, 13, 22, 7, 14, 23, 8,
      15, 24, 9, 16, 25, 17, 26, 18, 27, 28,
    ];
    const vocabCompletions: CompletedItemRecord[] = shuffledUnits.map(
      (unitNum, idx) => ({
        contentType: "VOCAB_UNIT",
        contentId: `vocab:b1:u${unitNum}`,
        level: "A1",
        score: 100,
        completedAt: `2026-11-01T00:${String(idx).padStart(2, "0")}:00.000Z`,
      })
    );

    render(
      <LevelHubClient
        initialLevel="A1"
        maxUnlockedLevel="A1"
        data={makeHubData({ completions: vocabCompletions })}
        isGuest={true}
      />
    );

    const vocabToggle = screen.getByRole("button", {
      name: /Core Vocabulary/i,
    });
    expect(vocabToggle.getAttribute("aria-expanded")).toBe("false");
    expect(vocabToggle.textContent).toContain("30 / 30");
    expect(vocabToggle.textContent).toContain("100% ✓");
    expect(screen.queryByText("U1")).toBeNull();

    fireEvent.click(vocabToggle);

    expect(vocabToggle.getAttribute("aria-expanded")).toBe("true");
    const panelId = vocabToggle.getAttribute("aria-controls");
    expect(panelId).toBeTruthy();
    const region = document.getElementById(panelId!);
    expect(region).not.toBeNull();
    expect(region?.getAttribute("role")).toBe("region");
    expect(region?.textContent).toContain("Book 1 Complete (30/30)");

    const unitLinks = within(region!).getAllByRole("link");
    expect(unitLinks).toHaveLength(30);
    expect(unitLinks.map((el) => el.getAttribute("href"))).toEqual(
      Array.from({ length: 30 }, (_, idx) => `/vocabulary/1/${idx + 1}`)
    );
    expect(unitLinks.map((el) => el.textContent?.trim())).toEqual(
      Array.from({ length: 30 }, (_, idx) => `U${idx + 1}✓`)
    );

    fireEvent.click(vocabToggle);
    expect(vocabToggle.getAttribute("aria-expanded")).toBe("false");
    expect(document.getElementById(panelId!)).toBeNull();
  });

  it("groups multi-book B1 Vocabulary completions by book and sorts numerically across books", () => {
    const b1Completions: CompletedItemRecord[] = [
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b4:u2",
        level: "B1",
        score: 100,
        completedAt: "2026-11-10T10:00:00.000Z",
      },
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b3:u10",
        level: "B1",
        score: 90,
        completedAt: "2026-11-10T09:00:00.000Z",
      },
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b3:u2",
        level: "B1",
        score: 100,
        completedAt: "2026-11-10T08:00:00.000Z",
      },
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b4:u1",
        level: "B1",
        score: 85,
        completedAt: "2026-11-10T07:00:00.000Z",
      },
    ];

    render(
      <CompletionsCourseRows
        level="B1"
        completions={b1Completions}
        isRTL={false}
      />
    );

    const vocabToggle = screen.getByRole("button", {
      name: /Core Vocabulary/i,
    });
    expect(vocabToggle.textContent).toContain("4 / 60");

    fireEvent.click(vocabToggle);
    const region = document.getElementById(
      vocabToggle.getAttribute("aria-controls")!
    )!;

    const text = region.textContent ?? "";
    const book3Idx = text.indexOf("Book 3 (2/30)");
    const book4Idx = text.indexOf("Book 4 (2/30)");
    expect(book3Idx).toBeGreaterThanOrEqual(0);
    expect(book4Idx).toBeGreaterThan(book3Idx);

    const hrefs = within(region)
      .getAllByRole("link")
      .map((el) => el.getAttribute("href"));
    expect(hrefs).toEqual([
      "/vocabulary/3/2",
      "/vocabulary/3/10",
      "/vocabulary/4/1",
      "/vocabulary/4/2",
    ]);
  });

  it("caps non-vocab items at 6 initially with score pill and toggles Show all / Show less", () => {
    const a1Tracks = LISTENING_TRACKS.filter((t) => t.level === "A1").slice(
      0,
      8
    );
    expect(a1Tracks).toHaveLength(8);
    const a1Totals = getLevelCourseTotals("A1");

    const scores = [95, 90, 88, 86, 84, 82, 80, 100];
    const listeningCompletions: CompletedItemRecord[] = a1Tracks.map(
      (track, idx) => ({
        contentType: "LISTENING",
        contentId: track.id,
        level: "A1",
        score: scores[idx],
        completedAt: `2026-11-20T${String(20 - idx).padStart(2, "0")}:00:00.000Z`,
      })
    );

    render(
      <CompletionsCourseRows
        level="A1"
        completions={listeningCompletions}
        isRTL={false}
      />
    );

    const listeningToggle = screen.getByRole("button", {
      name: /Listening/i,
    });
    expect(listeningToggle.getAttribute("aria-expanded")).toBe("false");
    expect(listeningToggle.textContent).toContain(`8 / ${a1Totals.listening}`);

    fireEvent.click(listeningToggle);
    const region = document.getElementById(
      listeningToggle.getAttribute("aria-controls")!
    )!;

    expect(within(region).getAllByRole("link")).toHaveLength(6);
    expect(region.textContent).toContain("95%");

    const showAllBtn = within(region).getByRole("button", {
      name: "Show all (8)",
    });
    fireEvent.click(showAllBtn);

    expect(within(region).getAllByRole("link")).toHaveLength(8);
    const showLessBtn = within(region).getByRole("button", {
      name: "Show less",
    });

    fireEvent.click(showLessBtn);
    expect(within(region).getAllByRole("link")).toHaveLength(6);
    expect(
      within(region).getByRole("button", { name: "Show all (8)" })
    ).toBeDefined();
  });

  it("supports RTL layout without .text-left and resets expanded state when level changes", () => {
    const mixedCompletions: CompletedItemRecord[] = [
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b1:u1",
        level: "A1",
        score: 100,
        completedAt: "2026-11-20T10:00:00.000Z",
      },
      {
        contentType: "LISTENING",
        contentId: LISTENING_TRACKS.find((t) => t.level === "A1")!.id,
        level: "A1",
        score: 95,
        completedAt: "2026-11-20T09:00:00.000Z",
      },
      {
        contentType: "VOCAB_UNIT",
        contentId: "vocab:b2:u3",
        level: "A2",
        score: 100,
        completedAt: "2026-11-21T10:00:00.000Z",
      },
    ];

    const { container, rerender } = render(
      <div dir="rtl">
        <CompletionsCourseRows
          level="A1"
          completions={mixedCompletions}
          isRTL={true}
        />
      </div>
    );

    const vocabToggleA1 = screen.getByRole("button", {
      name: /Core Vocabulary/i,
    });
    const listeningToggleA1 = screen.getByRole("button", {
      name: /Listening/i,
    });

    fireEvent.click(vocabToggleA1);
    fireEvent.click(listeningToggleA1);

    expect(vocabToggleA1.getAttribute("aria-expanded")).toBe("true");
    expect(listeningToggleA1.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelectorAll(".text-left")).toHaveLength(0);
    expect(container.querySelectorAll('[dir="ltr"]').length).toBeGreaterThan(0);

    rerender(
      <div dir="rtl">
        <CompletionsCourseRows
          level="A2"
          completions={mixedCompletions}
          isRTL={true}
        />
      </div>
    );

    const vocabToggleA2 = screen.getByRole("button", {
      name: /Core Vocabulary/i,
    });
    expect(vocabToggleA2.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelectorAll('[role="region"]')).toHaveLength(0);
  });
});
