// @vitest-environment happy-dom
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";

let currentLocale: "ar" | "en" = "ar";
let currentTheme: "light" | "dark" = "light";

const mockUsePathname = vi.fn(() => "/");
const mockSetTheme = vi.fn((next: string) => {
  if (next === "light" || next === "dark") {
    currentTheme = next;
  }
});
const mockSetLocale = vi.fn((next: "ar" | "en") => {
  currentLocale = next;
});
const mockOpenFeedbackModal = vi.fn();
const mockGuestDueCount = vi.fn<() => Promise<number>>().mockResolvedValue(0);
const mockBelowOrEqual = vi.fn(() => ({ count: mockGuestDueCount }));
const mockWhere = vi.fn(() => ({ belowOrEqual: mockBelowOrEqual }));
const mockGetGuestDb = vi.fn(() => ({
  guestCards: {
    where: mockWhere,
  },
}));

const TRANSLATIONS: Record<"ar" | "en", Record<string, string>> = {
  ar: {
    "nav.home": "الرئيسية",
    "nav.study": "المراجعة",
    "nav.cards": "بطاقاتي",
    "nav.tests": "الاختبارات",
    "nav.more": "المزيد",
    "nav.shadowing": "محاكاة النطق",
    "nav.listening": "الاستماع",
    "nav.reading": "القراءة",
    "nav.vocabulary": "المفردات",
    "nav.journey": "الرحلة",
    "nav.podcasts": "بودكاست",
    "nav.speakingClub": "نادي المحادثة",
    "nav.myPlan": "خطتي",
    "nav.groupExplore": "مسارات واستكشاف",
    "nav.dictionary": "القاموس",
    "nav.whatsNew": "ما الجديد",
    "nav.settings": "الإعدادات",
    "feedback.sidebarBtn": "أرسل ملاحظة",
    "settings.theme": "المظهر",
    "settings.language": "اللغة",
    "settings.themeLight": "فاتح",
    "settings.themeDark": "داكن",
    "settings.langEn": "English 🇬🇧",
    "settings.langAr": "العربية 🇸🇦",
  },
  en: {
    "nav.home": "Home",
    "nav.study": "Review",
    "nav.cards": "My Cards",
    "nav.tests": "Tests",
    "nav.more": "More",
    "nav.shadowing": "Shadowing",
    "nav.listening": "Listening",
    "nav.reading": "Reading",
    "nav.vocabulary": "Vocabulary",
    "nav.journey": "Journey",
    "nav.podcasts": "Podcasts",
    "nav.speakingClub": "Speaking Club",
    "nav.myPlan": "My Plan",
    "nav.groupExplore": "Explore & Tracks",
    "nav.dictionary": "Dictionary",
    "nav.whatsNew": "What's New",
    "nav.settings": "Settings",
    "feedback.sidebarBtn": "Send Feedback",
    "settings.theme": "Theme",
    "settings.language": "Language",
    "settings.themeLight": "Light",
    "settings.themeDark": "Dark",
    "settings.langEn": "English 🇬🇧",
    "settings.langAr": "العربية 🇸🇦",
  },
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
  usePathname: () => mockUsePathname(),
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({
    theme: currentTheme,
    resolvedTheme: currentTheme,
    setTheme: mockSetTheme,
  }),
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: currentLocale,
    setLocale: mockSetLocale,
    t: (key: string) => TRANSLATIONS[currentLocale][key] ?? key,
    isRTL: currentLocale === "ar",
    isPending: false,
  }),
}));

vi.mock("@/components/shared/feedback-modal-context", () => ({
  useFeedbackModal: () => ({
    isOpen: false,
    defaultCategory: "general" as const,
    openFeedbackModal: mockOpenFeedbackModal,
    closeFeedbackModal: vi.fn(),
  }),
}));

vi.mock("@/lib/db/guest-db", () => ({
  getGuestDb: () => mockGetGuestDb(),
}));

describe("MobileBottomNav", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    currentLocale = "ar";
    currentTheme = "light";
    mockUsePathname.mockReturnValue("/");
    mockGuestDueCount.mockResolvedValue(0);
  });

  it("renders 5 balanced tabs in Arabic default and English when toggled", () => {
    const { container } = render(<MobileBottomNav initialDueCount={0} />);
    const nav = container.querySelector("nav");
    expect(nav).not.toBeNull();
    expect(nav?.className).toContain("pb-[env(safe-area-inset-bottom)]");

    const links = Array.from(nav?.querySelectorAll("a") ?? []);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/", "/study", "/cards", "/tests"]);
    expect(links[0]?.textContent).toContain("الرئيسية");
    expect(links[1]?.textContent).toContain("المراجعة");
    expect(links[2]?.textContent).toContain("بطاقاتي");
    expect(links[3]?.textContent).toContain("الاختبارات");

    const moreButton = screen.getByRole("button", { name: /المزيد/i });
    expect(moreButton).toBeTruthy();

    cleanup();
    currentLocale = "en";

    const enRender = render(<MobileBottomNav initialDueCount={0} />);
    const enNav = enRender.container.querySelector("nav");
    expect(enNav?.className).toContain("pb-[env(safe-area-inset-bottom)]");
    const enLinks = Array.from(enNav?.querySelectorAll("a") ?? []);
    expect(enLinks.map((a) => a.getAttribute("href"))).toEqual(["/", "/study", "/cards", "/tests"]);
    expect(enLinks[0]?.textContent).toContain("Home");
    expect(enLinks[1]?.textContent).toContain("Review");
    expect(enLinks[2]?.textContent).toContain("My Cards");
    expect(enLinks[3]?.textContent).toContain("Tests");
    expect(screen.getByRole("button", { name: /More/i })).toBeTruthy();
  });

  it("renders red dueCount badge on /study for 7, caps at 99+ for 120, and hides for 0", () => {
    const first = render(<MobileBottomNav initialDueCount={7} />);
    const studySeven = first.container.querySelector('a[href="/study"]');
    expect(studySeven?.textContent).toContain("7");
    cleanup();

    const second = render(<MobileBottomNav initialDueCount={120} />);
    const studyCapped = second.container.querySelector('a[href="/study"]');
    expect(studyCapped?.textContent).toContain("99+");
    cleanup();

    const third = render(<MobileBottomNav initialDueCount={0} />);
    const studyZero = third.container.querySelector('a[href="/study"]');
    expect(studyZero?.textContent).not.toMatch(/\d/);
  });

  it("shows quiet sky dot on /tests only when hasWeeklyExamReady is true", () => {
    const readyRender = render(<MobileBottomNav hasWeeklyExamReady={true} />);
    const readyTestsLink = readyRender.container.querySelector('a[href="/tests"]');
    expect(readyTestsLink?.querySelector(".bg-sky-500")).not.toBeNull();
    cleanup();

    const falseRender = render(<MobileBottomNav hasWeeklyExamReady={false} />);
    const falseTestsLink = falseRender.container.querySelector('a[href="/tests"]');
    expect(falseTestsLink?.querySelector(".bg-sky-500")).toBeNull();
    cleanup();

    const omittedRender = render(<MobileBottomNav />);
    const omittedTestsLink = omittedRender.container.querySelector('a[href="/tests"]');
    expect(omittedTestsLink?.querySelector(".bg-sky-500")).toBeNull();
  });

  it("updates dueCount via chunkmaster-due-changed event and clamps at 0", () => {
    const { container } = render(<MobileBottomNav initialDueCount={7} />);
    const studyLink = container.querySelector('a[href="/study"]');
    expect(studyLink?.textContent).toContain("7");

    act(() => {
      window.dispatchEvent(
        new CustomEvent("chunkmaster-due-changed", { detail: { delta: -1 } })
      );
    });
    expect(studyLink?.textContent).toContain("6");

    act(() => {
      window.dispatchEvent(
        new CustomEvent("chunkmaster-due-changed", { detail: { delta: -99 } })
      );
    });
    expect(studyLink?.textContent).not.toMatch(/\d/);
  });

  it("opens More bottom sheet with all 7 routes, language toggle, theme toggle, and feedback button", async () => {
    render(<MobileBottomNav />);

    const moreButton = screen.getByRole("button", { name: /المزيد|More/i });
    expect(moreButton.getAttribute("aria-haspopup")).toBe("dialog");
    expect(moreButton.getAttribute("aria-expanded")).toBe("false");

    const openMoreSheet = async () => {
      const existing = screen.queryByRole("dialog");
      if (existing) return existing;
      const trigger = screen.getByRole("button", { name: /المزيد|More/i });
      fireEvent.click(trigger);
      return await screen.findByRole("dialog");
    };

    const dialog = await openMoreSheet();
    expect(moreButton.getAttribute("aria-expanded")).toBe("true");
    expect(dialog.getAttribute("dir")).toBe("rtl");

    const sheetTitle = dialog.querySelector('[data-slot="sheet-title"]');
    const sheetDescription = dialog.querySelector('[data-slot="sheet-description"]');
    expect(sheetTitle).not.toBeNull();
    expect(sheetTitle?.textContent?.trim().length).toBeGreaterThan(0);
    expect(sheetDescription).not.toBeNull();
    expect(sheetDescription?.textContent?.trim().length).toBeGreaterThan(0);
    expect(dialog.getAttribute("aria-labelledby")).toBeTruthy();
    expect(dialog.getAttribute("aria-describedby")).toBeTruthy();

    const sheetLinks = Array.from(dialog.querySelectorAll("a"));
    const portalLinks = sheetLinks.map((a) => a.getAttribute("href"));

    expect(portalLinks).toEqual(
      expect.arrayContaining([
        "/practice/shadowing",
        "/listening",
        "/reading",
        "/vocabulary",
        "/journey",
        "/podcasts",
        "/speaking",
        "/whats-new",
        "/settings",
      ])
    );
    expect(portalLinks).not.toContain("/my-plan");
    expect(dialog.querySelector('a[href="/dictionary"]')).toBeNull();
    expect(portalLinks).not.toContain("/dictionary");
    expect(portalLinks).not.toContain("/practice");
    expect(portalLinks).not.toContain("/cards/new");

    expect(sheetLinks).toHaveLength(9);
    for (const link of sheetLinks) {
      expect(link.className.split(/\s+/)).toContain("min-w-0");
    }

    const findDialogButton = (dlg: HTMLElement, pattern: RegExp) =>
      Array.from(dlg.querySelectorAll("button")).find((btn) =>
        pattern.test(`${btn.textContent ?? ""} ${btn.getAttribute("aria-label") ?? ""}`)
      );

    const langButton = findDialogButton(dialog, /اللغة|Language|English|العربية/i);
    expect(langButton).toBeDefined();
    fireEvent.click(langButton!);
    expect(mockSetLocale).toHaveBeenCalledWith("en");

    const dialogForTheme = await openMoreSheet();
    const themeButton = findDialogButton(
      dialogForTheme,
      /المظهر|Theme|داكن|Dark|فاتح|Light/i
    );
    expect(themeButton).toBeDefined();
    fireEvent.click(themeButton!);
    expect(mockSetTheme).toHaveBeenCalledWith("dark");

    const dialogForFeedback = await openMoreSheet();
    const feedbackButton = findDialogButton(
      dialogForFeedback,
      /أرسل ملاحظة|Send Feedback/i
    );
    expect(feedbackButton).toBeDefined();
    fireEvent.click(feedbackButton!);
    expect(mockOpenFeedbackModal).toHaveBeenCalledTimes(1);

    cleanup();
    currentLocale = "en";
    render(<MobileBottomNav />);
    const enMoreButton = screen.getByRole("button", { name: /More/i });
    expect(enMoreButton.getAttribute("aria-haspopup")).toBe("dialog");
    expect(enMoreButton.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(enMoreButton);
    const enDialog = await screen.findByRole("dialog");
    expect(enMoreButton.getAttribute("aria-expanded")).toBe("true");
    expect(enDialog.getAttribute("dir")).toBe("ltr");
  });

  it("hydrates dueCount asynchronously from getGuestDb when isGuest is true", async () => {
    mockGuestDueCount.mockResolvedValue(5);

    const { container } = render(<MobileBottomNav isGuest={true} initialDueCount={0} />);

    await waitFor(() => {
      const studyLink = container.querySelector('a[href="/study"]');
      expect(studyLink?.textContent).toContain("5");
    });

    expect(mockGetGuestDb).toHaveBeenCalled();
    expect(mockGuestDueCount).toHaveBeenCalled();
  });

  it("preserves chunkmaster-due-changed deltas dispatched while guest due count is still hydrating", async () => {
    let resolveCount!: (value: number) => void;
    mockGuestDueCount.mockImplementationOnce(
      () =>
        new Promise<number>((resolve) => {
          resolveCount = resolve;
        })
    );

    const { container } = render(<MobileBottomNav isGuest={true} initialDueCount={0} />);

    await waitFor(() => {
      expect(mockGuestDueCount).toHaveBeenCalledTimes(1);
    });

    act(() => {
      window.dispatchEvent(
        new CustomEvent("chunkmaster-due-changed", { detail: { delta: -1 } })
      );
    });

    await act(async () => {
      resolveCount(5);
      await Promise.resolve();
    });

    const studyLink = container.querySelector('a[href="/study"]');
    expect(studyLink?.textContent).toContain("4");
    expect(studyLink?.textContent).not.toContain("5");
  });
});
