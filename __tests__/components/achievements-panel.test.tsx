// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AchievementsPanel } from "@/components/hub/achievements-panel";
import type { LevelHubAchievement } from "@/components/hub/level-hub-client";
import type { WeeklyChallengesSnapshot } from "@/lib/weekly-challenges";

let mockIsRTL = false;
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();

const EN_LABELS: Record<string, string> = {
  "filters.filter": "Filter",
  "filters.title": "Filters",
  "filters.description": "Choose filters to narrow the list.",
  "filters.reset": "Reset",
  "filters.resetAll": "Reset all",
  "filters.showResults": "Show results",
  "filters.showResultsCount": "Show {count} results",
  "filters.removeFilter": "Remove {label}",
  "exam.close": "Close",
};

const AR_LABELS: Record<string, string> = {
  "filters.filter": "تصفية",
  "filters.title": "الفلاتر",
  "filters.description": "اختر الفلاتر لتضييق القائمة.",
  "filters.reset": "إعادة ضبط",
  "filters.resetAll": "مسح الكل",
  "filters.showResults": "عرض النتائج",
  "filters.showResultsCount": "عرض {count} نتيجة",
  "filters.removeFilter": "إزالة {label}",
  "exam.close": "إغلاق",
};

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: mockIsRTL ? ("ar" as const) : ("en" as const),
    setLocale: vi.fn(),
    isRTL: mockIsRTL,
    isPending: false,
    t: (key: string, vars?: Record<string, string | number>) => {
      const table = mockIsRTL ? AR_LABELS : EN_LABELS;
      let template = table[key] ?? key;
      if (vars) {
        for (const [k, v] of Object.entries(vars)) {
          template = template.replaceAll(`{${k}}`, String(v));
        }
      }
      return template;
    },
  }),
}));

function makeAchievement(
  key: string,
  overrides: Partial<LevelHubAchievement> = {}
): LevelHubAchievement {
  return {
    id: `id-${key}`,
    key,
    nameEn: `Name ${key}`,
    nameAr: `اسم ${key}`,
    descriptionEn: `Desc ${key}`,
    descriptionAr: `وصف ${key}`,
    icon: "Flame",
    type: "STREAK",
    targetValue: 1,
    isUnlocked: false,
    unlockedAt: null,
    ...overrides,
  };
}

const SAMPLE_LIST: LevelHubAchievement[] = [
  makeAchievement("streak_100", { targetValue: 100, isUnlocked: false }),
  makeAchievement("streak_7", { targetValue: 7, isUnlocked: true }),
  makeAchievement("streak_30", { targetValue: 30, isUnlocked: false }),
  makeAchievement("vocab_500", { type: "VOCAB", targetValue: 500, isUnlocked: true }),
  makeAchievement("vocab_100", { type: "VOCAB", targetValue: 100, isUnlocked: false }),
  makeAchievement("vocab_25", { type: "VOCAB", targetValue: 25, isUnlocked: false }),
  makeAchievement("listen_1", { type: "LISTENING", targetValue: 1, isUnlocked: false }),
  makeAchievement("listen_10", { type: "LISTENING", targetValue: 10, isUnlocked: false }),
  makeAchievement("shadow_1", { type: "SHADOWING", targetValue: 1, isUnlocked: false }),
  makeAchievement("read_1", { type: "READING", targetValue: 1, isUnlocked: false }),
  makeAchievement("hard_50", { type: "DIFFICULT", targetValue: 50, isUnlocked: true }),
];

beforeEach(() => {
  mockIsRTL = false;
  mockToastSuccess.mockClear();
  mockToastError.mockClear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("AchievementsPanel", () => {
  it("renders empty state when achievements list is empty", () => {
    render(
      <AchievementsPanel
        achievements={[]}
        isRTL={false}
        emptyLabel="No achievements yet"
      />
    );
    expect(screen.getByText("No achievements yet")).toBeTruthy();
  });

  it("sorts unlocked achievements first, avoids horizontal scroll containers, and caps initial items at 9", () => {
    const { container } = render(
      <AchievementsPanel
        achievements={SAMPLE_LIST}
        isRTL={false}
        emptyLabel="Empty"
      />
    );

    expect(container.querySelector(".overflow-x-auto")).toBeNull();
    expect(screen.getByText("3 / 11")).toBeTruthy();
    expect(screen.getByText("27%")).toBeTruthy();

    const titles = Array.from(document.querySelectorAll("span.font-bold.truncate")).map(
      (el) => el.textContent
    );
    expect(titles.slice(0, 3)).toEqual([
      "Name streak_7",
      "Name hard_50",
      "Name vocab_500",
    ]);
    expect(titles.length).toBe(9);

    fireEvent.click(screen.getByRole("button", { name: "Show all (11)" }));
    expect(document.querySelectorAll("span.font-bold.truncate").length).toBe(11);

    fireEvent.click(screen.getByRole("button", { name: "Show less" }));
    expect(document.querySelectorAll("span.font-bold.truncate").length).toBe(9);
  });

  it("filters via FilterBar dialog by category and status and resets cleanly", () => {
    render(
      <AchievementsPanel
        achievements={SAMPLE_LIST}
        isRTL={false}
        emptyLabel="Empty"
      />
    );

    fireEvent.click(screen.getByRole("button", { name: "Show all (11)" }));
    fireEvent.click(screen.getByTestId("filter-bar-trigger"));

    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: /Vocabulary/i }));
    fireEvent.click(within(dialog).getByRole("button", { name: /Show 3 results/i }));

    expect(screen.getByText("Name vocab_500")).toBeTruthy();
    expect(screen.getByText("Name vocab_100")).toBeTruthy();
    expect(screen.getByText("Name vocab_25")).toBeTruthy();
    expect(screen.queryByText("Name streak_7")).toBeNull();
    expect(screen.getByRole("button", { name: "Remove Vocabulary" })).toBeTruthy();

    fireEvent.click(screen.getByTestId("filter-bar-trigger"));
    const dialog2 = screen.getByRole("dialog");
    fireEvent.click(within(dialog2).getByRole("button", { name: /Unlocked/i }));
    fireEvent.click(within(dialog2).getByRole("button", { name: /Show 1 results/i }));
    expect(screen.getByText("Name vocab_500")).toBeTruthy();
    expect(screen.queryByText("Name vocab_100")).toBeNull();

    fireEvent.click(screen.getByTestId("filter-bar-trigger"));
    const dialog3 = screen.getByRole("dialog");
    fireEvent.click(within(dialog3).getByRole("button", { name: /^Locked/i }));
    fireEvent.click(within(dialog3).getByRole("button", { name: /Mastery & Challenges/i }));
    fireEvent.click(within(dialog3).getByRole("button", { name: /Show 0 results/i }));
    expect(
      screen.getByText("No achievements match this filter yet.")
    ).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByText("Name streak_7")).toBeTruthy();
  });

  it("renders progress bars on locked standard badges and hides details on locked secret badges", () => {
    const list: LevelHubAchievement[] = [
      makeAchievement("vocab_100", {
        type: "VOCAB",
        targetValue: 100,
        currentValue: 37,
        isUnlocked: false,
      }),
      makeAchievement("secret_inbox_zero", {
        type: "INBOX_ZERO",
        targetValue: 1,
        currentValue: 0,
        isUnlocked: false,
      }),
      makeAchievement("secret_perfect_100", {
        type: "PERFECT_SCORE",
        nameEn: "Flawless 100%",
        descriptionEn: "Score a perfect 100% on any lesson, quiz, or test",
        targetValue: 1,
        currentValue: 1,
        isUnlocked: true,
      }),
    ];

    render(
      <AchievementsPanel
        achievements={list}
        isRTL={false}
        emptyLabel="Empty"
      />
    );

    expect(screen.getByText("37/100")).toBeTruthy();
    expect(screen.getByText("???")).toBeTruthy();
    expect(screen.getByText("Leave nothing due for today...")).toBeTruthy();
    expect(screen.queryByText("0/1")).toBeNull();
    expect(screen.getByText("Flawless 100%")).toBeTruthy();
    expect(
      screen.getByText("Score a perfect 100% on any lesson, quiz, or test")
    ).toBeTruthy();
  });

  it("renders Weekly Challenges and claims completed rewards via POST /api/challenges/claim", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
        challengeId: "weekly_listening_2",
        weekId: "2026-W52",
        xpAwarded: 50,
        alreadyClaimed: false,
      }),
    });
    vi.stubGlobal("fetch", mockFetch);

    const weeklyChallenges: WeeklyChallengesSnapshot = {
      weekId: "2026-W52",
      daysRemaining: 3,
      items: [
        {
          id: "weekly_reviews_60",
          titleEn: "Review 60 cards",
          titleAr: "راجع 60 بطاقة",
          target: 60,
          current: 24,
          xpReward: 50,
          completed: false,
          claimed: false,
        },
        {
          id: "weekly_listening_2",
          titleEn: "Complete 2 listening tracks",
          titleAr: "أكمل مسارَين استماع",
          target: 2,
          current: 2,
          xpReward: 50,
          completed: true,
          claimed: false,
        },
        {
          id: "weekly_high_score_2",
          titleEn: "Score 85%+ twice",
          titleAr: "احصل على 85%+ مرتين",
          target: 2,
          current: 2,
          xpReward: 75,
          completed: true,
          claimed: true,
        },
      ],
    };

    render(
      <AchievementsPanel
        achievements={[makeAchievement("streak_7", { targetValue: 7, isUnlocked: true })]}
        weeklyChallenges={weeklyChallenges}
        isRTL={false}
        emptyLabel="Empty"
      />
    );

    expect(screen.getByText("Weekly Challenges")).toBeTruthy();
    expect(screen.getByText("3d left")).toBeTruthy();
    expect(screen.getByText("2/3")).toBeTruthy();
    expect(screen.getByText("24/60")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Claim +50 XP" }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith("/api/challenges/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId: "weekly_listening_2" }),
      });
    });

    await waitFor(() => {
      expect(screen.getAllByText("Claimed")).toHaveLength(2);
    });
    expect(mockToastSuccess).toHaveBeenCalledWith("Claimed +50 XP!");
  });

  it("renders Arabic RTL FilterBar labels when isRTL is true", () => {
    mockIsRTL = true;
    render(
      <AchievementsPanel
        achievements={SAMPLE_LIST}
        isRTL={true}
        emptyLabel="لا توجد إنجازات"
      />
    );

    expect(screen.getByText("مفتوح")).toBeTruthy();
    expect(screen.getByTestId("filter-bar-trigger").textContent).toContain("تصفية");
    expect(screen.getByRole("button", { name: "عرض الكل (11)" })).toBeTruthy();
    expect(screen.getByText("اسم streak_7")).toBeTruthy();

    fireEvent.click(screen.getByTestId("filter-bar-trigger"));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: /المفتوحة/ })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: /المقفولة/ })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: /الالتزام/ })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: /الكلمات/ })).toBeTruthy();
  });
});
