// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AnchorHTMLAttributes, ImgHTMLAttributes, ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CardsClient } from "@/app/(app)/cards/cards-client";
import { StudyDoneScreen } from "@/app/(app)/study/components/study-done-screen";
import { PwaExperience } from "@/components/shared/pwa-experience";
import type { CardData } from "@/types";

let currentLocale: "en" | "ar" = "en";
let mockPathname = "/";

const mockPush = vi.fn();
const mockOpenFeedbackModal = vi.fn();
const mockOpenAuthModal = vi.fn();
const mockGuestToArray = vi.fn().mockResolvedValue([]);
const mockGuestGet = vi.fn().mockResolvedValue(undefined);
const mockGuestUpdate = vi.fn().mockResolvedValue(1);
const mockGuestDelete = vi.fn().mockResolvedValue(undefined);
const mockGuestStatsGet = vi.fn().mockResolvedValue(undefined);
const mockGuestStatsUpdate = vi.fn().mockResolvedValue(1);
const mockGuestStatsPut = vi.fn().mockResolvedValue(undefined);

const TRANSLATIONS: Record<"en" | "ar", Record<string, string>> = {
  en: {
    "common.signIn": "Sign In",
    "common.signOut": "Sign out",
    "common.saved": "Saved successfully",
    "common.cancel": "Cancel",
    "common.loading": "Loading...",
    "common.actionFailed": "Action failed",
    "common.openSidebar": "Open sidebar",
    "common.closeSidebar": "Close sidebar",
    "nav.home": "Home",
    "nav.myPlan": "My Plan",
    "nav.speakingClub": "Speaking Club",
    "nav.study": "Study",
    "nav.cards": "Cards",
    "nav.journey": "Journey",
    "nav.podcasts": "Podcasts",
    "nav.groupExplore": "Explore & Tracks",
    "nav.reading": "Books & Articles",
    "nav.tests": "Tests & Level Check",
    "nav.whatsNew": "What's New",
    "nav.settings": "Settings",
    "nav.more": "More",
    "nav.shadowing": "Shadowing",
    "nav.listening": "Listening",
    "nav.vocabulary": "Vocabulary",
    "nav.dictionary": "Dictionary",
    "nav.groupDaily": "Main",
    "nav.dailyLearning": "Main",
    "nav.groupDailyLearning": "Main",
    "nav.groups.daily": "Main",
    "nav.groupLibrary": "Courses & Library",
    "nav.groupCourses": "Courses & Library",
    "nav.coursesLibrary": "Courses & Library",
    "nav.coursesAndLibrary": "Courses & Library",
    "nav.groups.library": "Courses & Library",
    "nav.groups.courses": "Courses & Library",
    "nav.groupMore": "Assessments & More",
    "nav.groupAssessments": "Assessments & More",
    "nav.assessmentsMore": "Assessments & More",
    "nav.assessmentsAndMore": "Assessments & More",
    "nav.groups.more": "Assessments & More",
    "nav.groups.assessments": "Assessments & More",
    "feedback.sidebarBtn": "Send Feedback",
    "settings.title": "Settings",
    "cards.title": "Card Library",
    "cards.addCard": "Add Card",
    "cards.category": "Category",
    "cards.type": "Word Type",
    "cards.status": "Status",
    "cards.noCardsDesc": "Try adjusting your filters or add a new card.",
    "cards.deleteConfirm": "Are you sure you want to delete this card?",
    "cards.edit": "Edit",
    "cards.deleteBtn": "Delete",
    "study.allCategories": "All Categories",
    "study.allTypes": "All Types",
    "study.title": "Study",
    "study.category": "Category",
    "study.practiceMode": "Practice Mode",
    "study.flashcardMode": "Flashcard",
    "study.spellingMode": "Spelling",
    "study.wordType": "Word Type",
    "study.studyMode": "Study Mode",
    "study.dueOnly": "Due Only",
    "study.rescueMode": "Rescue",
    "study.cramming": "Cramming",
    "study.directionLabel": "Direction",
    "study.directionNormal": "Normal",
    "study.directionReverse": "Reverse",
    "study.sessionSizeLabel": "Session Size",
    "study.limitAll": "All",
    "study.startSession": "Start Session",
    "study.again": "Again",
    "study.hard": "Hard",
    "study.good": "Good",
    "study.easy": "Easy",
    "study.cardOf": "Card",
    "study.undo": "Undo",
    "study.complete": "Session Complete!",
    "study.cardsReviewedLabel": "Cards Reviewed",
    "study.accuracy": "Accuracy",
    "study.timeSpent": "Time Spent",
    "study.xpEarned": "XP Earned",
    "study.missedWordsTitle": "Hard & Missed Words",
    "study.noMissedWords": "Zero missed words!",
    "study.studyAgain": "Study Again",
    "study.goToPracticeBtn": "Practice Shadowing",
    "study.goToShadowingBtn": "Practice Shadowing",
    "study.backDashboard": "Back to Dashboard",
    "study.listen": "Listen",
    "study.newWord": "New",
    "study.reviewWord": "Review",
    "study.tapOrSpace": "Tap or press Space",
    "study.meaning": "Meaning",
    "study.example": "Example",
    "study.watchContext": "Watch in Context",
    "study.askAi": "Ask AI",
    "journey.wordField": "Word / Chunk",
    "dashboard.dueReview": "Due for Review",
  },
  ar: {
    "common.signIn": "تسجيل الدخول",
    "common.signOut": "تسجيل الخروج",
    "common.saved": "تم الحفظ بنجاح",
    "common.actionFailed": "فشلت العملية",
    "common.openSidebar": "افتح الشريط الجانبي",
    "common.closeSidebar": "أغلق الشريط الجانبي",
    "nav.home": "الرئيسية",
    "nav.myPlan": "خطتي",
    "nav.speakingClub": "نادي المحادثة",
    "nav.study": "المراجعة",
    "nav.cards": "بطاقاتي",
    "nav.journey": "الرحلة",
    "nav.podcasts": "بودكاست",
    "nav.groupExplore": "مسارات واستكشاف",
    "nav.reading": "القراءة",
    "nav.tests": "الاختبارات",
    "nav.whatsNew": "ما الجديد",
    "nav.settings": "الإعدادات",
    "nav.more": "المزيد",
    "nav.shadowing": "محاكاة النطق",
    "nav.listening": "الاستماع",
    "nav.vocabulary": "المفردات",
    "nav.dictionary": "القاموس",
    "nav.groupDaily": "الأساسي",
    "nav.dailyLearning": "الأساسي",
    "nav.groupDailyLearning": "الأساسي",
    "nav.groups.daily": "الأساسي",
    "nav.groupLibrary": "المكتبة والمسارات",
    "nav.groupCourses": "المكتبة والمسارات",
    "nav.coursesLibrary": "المكتبة والمسارات",
    "nav.coursesAndLibrary": "المكتبة والمسارات",
    "nav.groups.library": "المكتبة والمسارات",
    "nav.groups.courses": "المكتبة والمسارات",
    "nav.groupMore": "التقييمات والمزيد",
    "nav.groupAssessments": "التقييمات والمزيد",
    "nav.assessmentsMore": "التقييمات والمزيد",
    "nav.assessmentsAndMore": "التقييمات والمزيد",
    "nav.groups.more": "التقييمات والمزيد",
    "nav.groups.assessments": "التقييمات والمزيد",
    "feedback.sidebarBtn": "أرسل ملاحظة",
    "settings.title": "الإعدادات",
    "cards.title": "مكتبة البطاقات",
    "cards.addCard": "إضافة بطاقة",
    "cards.category": "التصنيف",
    "cards.type": "نوع الكلمة",
    "cards.status": "الحالة",
    "cards.noCardsDesc": "لا توجد بطاقات بعد.",
    "cards.deleteConfirm": "هل أنت متأكد؟",
    "cards.edit": "تعديل",
    "cards.deleteBtn": "حذف",
    "study.allCategories": "جميع التصنيفات",
    "study.allTypes": "جميع الأنواع",
    "study.complete": "اكتملت الجلسة!",
    "study.cardsReviewedLabel": "البطاقات المراجعة",
    "study.accuracy": "الدقة",
    "study.timeSpent": "الوقت المستغرق",
    "study.xpEarned": "نقاط الخبرة",
    "study.missedWordsTitle": "الكلمات الصعبة",
    "study.noMissedWords": "لا توجد أخطاء!",
    "study.studyAgain": "ادرس مجدداً",
    "study.goToPracticeBtn": "محاكاة النطق",
    "study.goToShadowingBtn": "محاكاة النطق",
    "study.backDashboard": "العودة للرئيسية",
    "study.listen": "استمع",
    "study.newWord": "جديد",
    "study.meaning": "المعنى",
    "study.watchContext": "شاهد في السياق",
    "journey.wordField": "الكلمة / التعبير",
    "dashboard.dueReview": "مستحق للمراجعة",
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
  useRouter: () => ({
    push: mockPush,
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => mockPathname,
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next-auth/react", () => ({
  signOut: vi.fn(),
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));

const stableTEn = (key: string) => TRANSLATIONS.en[key] ?? key;
const stableTAr = (key: string) => TRANSLATIONS.ar[key] ?? key;

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: currentLocale,
    setLocale: vi.fn(),
    t: currentLocale === "ar" ? stableTAr : stableTEn,
    isRTL: currentLocale === "ar",
    isPending: false,
  }),
}));

vi.mock("@/components/shared/auth-modal-context", () => ({
  useAuthModal: () => ({
    isOpen: false,
    promptReason: null,
    openModal: mockOpenAuthModal,
    closeModal: vi.fn(),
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

vi.mock("@/components/shared/help-preferences", () => ({
  getCachedPreferences: vi.fn().mockResolvedValue({ isGuest: true, seenHelpKeys: [] }),
  markHelpKeyAsSeen: vi.fn().mockResolvedValue(undefined),
  markUpdateAsSeen: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/tts", () => ({
  speak: vi.fn(),
  prefetchTts: vi.fn(),
  stopSpeaking: vi.fn(),
  unlockTtsAudio: vi.fn(),
  getTtsVoiceGender: () => "male" as const,
  setTtsVoiceGender: vi.fn(),
  getTtsSpeed: () => "normal" as const,
  setTtsSpeed: vi.fn(),
}));

vi.mock("canvas-confetti", () => ({
  default: vi.fn(),
}));

vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    unoptimized: _unoptimized,
    ...props
  }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & {
    src: string | { src: string };
    unoptimized?: boolean;
  }) => {
    void _unoptimized;
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={typeof src === "string" ? src : src.src} alt={alt ?? ""} {...props} />;
  },
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@/lib/db/guest-db", () => ({
  getGuestDb: () => ({
    guestCards: {
      toArray: mockGuestToArray,
      get: mockGuestGet,
      update: mockGuestUpdate,
      delete: mockGuestDelete,
      where: () => ({
        belowOrEqual: () => ({
          count: vi.fn().mockResolvedValue(0),
        }),
      }),
    },
    guestStats: {
      get: mockGuestStatsGet,
      update: mockGuestStatsUpdate,
      put: mockGuestStatsPut,
    },
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
  },
}));

describe("Phase 2 navigation, cards, and study surfaces", () => {
  beforeEach(() => {
    currentLocale = "en";
    mockPathname = "/";
    mockGuestToArray.mockResolvedValue([]);
    mockGuestGet.mockResolvedValue(undefined);
    mockGuestUpdate.mockResolvedValue(1);
    mockGuestDelete.mockResolvedValue(undefined);
    mockGuestStatsGet.mockResolvedValue(undefined);
    mockGuestStatsUpdate.mockResolvedValue(1);
    mockGuestStatsPut.mockResolvedValue(undefined);
    localStorage.setItem("chunkmaster_helpSeen_cards_v1", "true");
    localStorage.setItem("chunkmaster_helpSeen_study_v1", "true");
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: 1024,
    });
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    localStorage.clear();
    sessionStorage.clear();
  });

  it.each([false, true])(
    "CardsClient (isGuest=%s) renders an Add Card link to /cards/new",
    (isGuest) => {
      mockPathname = "/cards";
      const { container } = render(
        <CardsClient initialCards={[]} categories={[]} isGuest={isGuest} />
      );

      const addCardLink = container.querySelector('a[href="/cards/new"]');
      expect(addCardLink).not.toBeNull();
      expect(addCardLink?.textContent ?? "").toMatch(/\+|Add Card|إضافة بطاقة/i);
    }
  );

  it("StudyDoneScreen navigates to /practice/shadowing and never /practice", () => {
    render(
      <StudyDoneScreen
        cardsCount={5}
        successRate={80}
        onStudyAgain={vi.fn()}
      />
    );

    const buttons = screen.getAllByRole("button");
    const shadowingBtn = buttons.find((btn) =>
      /shadowing|practice|محاكاة|الممارسة|التدريب/i.test(btn.textContent ?? "")
    );
    expect(shadowingBtn).toBeDefined();

    fireEvent.click(shadowingBtn!);
    expect(mockPush).toHaveBeenCalledWith("/practice/shadowing");
    expect(mockPush).not.toHaveBeenCalledWith("/practice");
  });

  it("AppSidebar renders 3 navigation groups, approved routes, dueCount badge, and excludes /cards/new and /practice", async () => {
    const { container } = render(
      <TooltipProvider>
        <SidebarProvider defaultOpen={true}>
          <AppSidebar
            user={{ name: "Amr", email: "amr@example.com" }}
            initialDueCount={7}
          />
        </SidebarProvider>
      </TooltipProvider>
    );
    await act(async () => {});

    const sidebarContent = container.querySelector('[data-sidebar="content"]');
    expect(sidebarContent).not.toBeNull();

    const groups = sidebarContent?.querySelectorAll('[data-sidebar="group"]') ?? [];
    expect(groups).toHaveLength(3);

    const contentText = sidebarContent?.textContent ?? "";
    expect(contentText).toMatch(/Main|الأساسي/i);
    expect(contentText).toMatch(/Courses & Library|Core Courses|المكتبة والمسارات|الدورات|الكورسات الأساسية/i);
    expect(contentText).toMatch(/Explore & Tracks|مسارات واستكشاف/i);
    expect(contentText).not.toMatch(/Assessments & More|التقييمات والمزيد/i);

    const hrefs = Array.from(container.querySelectorAll("a")).map((a) =>
      a.getAttribute("href")
    );

    expect(hrefs).toEqual(
      expect.arrayContaining([
        "/",
        "/study",
        "/cards",
        "/practice/shadowing",
        "/listening",
        "/reading",
        "/vocabulary",
        "/speaking",
        "/journey",
        "/podcasts",
        "/tests",
      ])
    );

    expect(hrefs).not.toContain("/my-plan");
    expect(hrefs).not.toContain("/whats-new");
    expect(hrefs).not.toContain("/settings");
    expect(hrefs).not.toContain("/dictionary");
    expect(hrefs).not.toContain("/cards/new");
    expect(hrefs).not.toContain("/practice");

    const cardsLink = container.querySelector('a[href="/cards"]');
    expect(cardsLink).not.toBeNull();

    const studyLink = container.querySelector('a[href="/study"]');
    expect(studyLink?.textContent).toContain("7");

    act(() => {
      window.dispatchEvent(
        new CustomEvent("chunkmaster-due-changed", { detail: { delta: -1 } })
      );
    });
    expect(studyLink?.textContent).toContain("6");
  });

  it("study-client.tsx applies safe-area bottom offset above MobileBottomNav on [data-testid='study-ratings']", () => {
    const studyClientSource = readFileSync(
      join(process.cwd(), "src", "app", "(app)", "study", "study-client.tsx"),
      "utf8"
    );

    const ratingsTagMatch = studyClientSource.match(
      /<div\b[\s\S]{0,300}?data-testid="study-ratings"[\s\S]{0,300}?>/
    );
    expect(ratingsTagMatch).not.toBeNull();
    const ratingsTag = ratingsTagMatch?.[0] ?? "";

    expect(ratingsTag).toContain("sticky");
    expect(ratingsTag).toContain("bottom-[calc(4.5rem+env(safe-area-inset-bottom))]");
    expect(ratingsTag).toContain("md:bottom-3");
  });

  it("AppSidebar in collapsed mode renders a red due indicator outside the clipped label span", async () => {
    const { container } = render(
      <TooltipProvider>
        <SidebarProvider defaultOpen={false}>
          <AppSidebar
            user={{ name: "Amr", email: "amr@example.com" }}
            initialDueCount={7}
          />
        </SidebarProvider>
      </TooltipProvider>
    );
    await act(async () => {});

    const studyLink = container.querySelector('a[href="/study"]');
    expect(studyLink).not.toBeNull();

    const studyMenuItem = studyLink?.closest('[data-sidebar="menu-item"]');
    expect(studyMenuItem).not.toBeNull();

    const clippedLabelWrapper =
      studyLink?.querySelector("span.truncate")?.parentElement ?? null;
    const redIndicators = Array.from(
      studyMenuItem?.querySelectorAll('[class*="FF3B30"]') ?? []
    );
    expect(redIndicators.length).toBeGreaterThan(0);

    const outerRedIndicator = redIndicators.find(
      (el) => !studyLink?.contains(el) && !clippedLabelWrapper?.contains(el)
    );
    expect(outerRedIndicator).toBeDefined();
  });

  it("AppSidebar in collapsed mode includes due count context on the study tooltip", async () => {
    const { container } = render(
      <TooltipProvider>
        <SidebarProvider defaultOpen={false}>
          <AppSidebar
            user={{ name: "Amr", email: "amr@example.com" }}
            initialDueCount={7}
          />
        </SidebarProvider>
      </TooltipProvider>
    );
    await act(async () => {});

    const studyLink = container.querySelector('a[href="/study"]');
    expect(studyLink).not.toBeNull();

    await act(async () => {
      fireEvent.focus(studyLink!);
    });

    const tooltip = await screen.findByRole("tooltip");
    expect(tooltip.textContent).toContain("7");
  });

  it("AppSidebar in Arabic RTL sets data-side='right' on the sidebar wrapper", async () => {
    currentLocale = "ar";
    const { container } = render(
      <TooltipProvider>
        <SidebarProvider defaultOpen={true}>
          <AppSidebar
            user={{ name: "Amr", email: "amr@example.com" }}
            initialDueCount={3}
          />
        </SidebarProvider>
      </TooltipProvider>
    );
    await act(async () => {});

    const sidebarWrapper = container.querySelector('[data-slot="sidebar"]');
    expect(sidebarWrapper).not.toBeNull();
    expect(sidebarWrapper?.getAttribute("data-side")).toBe("right");
  });

  it("CardsClient in Arabic RTL opens the detail modal with logical text-start on meaning and example", async () => {
    currentLocale = "ar";
    mockPathname = "/cards";

    const sampleCard: Pick<
      CardData,
      | "id"
      | "chunk"
      | "ipa"
      | "meaning"
      | "example"
      | "category"
      | "wordType"
      | "language"
      | "imageRef"
      | "imageUrl"
      | "due"
      | "reps"
    > = {
      id: "card-rtl-1",
      chunk: "take off",
      ipa: "teɪk ɔːf",
      meaning: "يقلع / يخلع",
      example: "The plane will take off soon.",
      category: "Daily Conversation",
      wordType: "Verb",
      language: "en",
      imageRef: null,
      imageUrl: null,
      due: new Date(Date.now() - 60_000).toISOString(),
      reps: 2,
    };

    render(
      <CardsClient
        initialCards={[sampleCard]}
        categories={["Daily Conversation"]}
        isGuest={true}
      />
    );

    // Compact list shows only the word row until tapped
    expect(screen.queryByText("يقلع / يخلع")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "عرض تفاصيل take off" }));
    const dialog = await screen.findByRole("dialog");

    const modalMeaning = within(dialog).getByText("يقلع / يخلع");
    expect(modalMeaning.className.split(/\s+/)).toContain("text-start");
    expect(modalMeaning.className.split(/\s+/)).not.toContain("text-right");

    const modalExample = within(dialog).getByText(/The plane will take off soon\./);
    expect(modalExample.className.split(/\s+/)).toContain("text-start");
    expect(modalExample.className.split(/\s+/)).not.toContain("text-right");
  });

  it("CardsClient deletes cards from the detail modal and dispatches delta -1 only for a due card", async () => {
    currentLocale = "ar";
    mockPathname = "/cards";
    vi.stubGlobal(
      "confirm",
      vi.fn(() => true)
    );

    const dueEvents: Array<number | undefined> = [];
    const onDueChanged = (event: Event) => {
      const custom = event as CustomEvent<{ delta?: number }>;
      dueEvents.push(custom.detail?.delta);
    };
    window.addEventListener("chunkmaster-due-changed", onDueChanged);

    try {
      const dueCard = {
        id: "card-due",
        chunk: "take off",
        ipa: "teɪk ɔːf",
        meaning: "يقلع",
        example: "The plane will take off soon.",
        category: "Daily Conversation",
        wordType: "Verb",
        language: "en",
        imageRef: null,
        imageUrl: null,
        due: new Date(Date.now() - 60_000).toISOString(),
        reps: 2,
      };
      const nonDueCard = {
        id: "card-future",
        chunk: "look up",
        ipa: "lʊk ʌp",
        meaning: "يبحث عن",
        example: "Look up the word in a dictionary.",
        category: "Daily Conversation",
        wordType: "Verb",
        language: "en",
        imageRef: null,
        imageUrl: null,
        due: new Date(Date.now() + 86_400_000).toISOString(),
        reps: 2,
      };

      render(
        <CardsClient
          initialCards={[dueCard, nonDueCard]}
          categories={["Daily Conversation"]}
          isGuest={true}
        />
      );

      // Delete lives inside the detail modal (no inline row delete buttons)
      expect(screen.queryByTitle("حذف")).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "عرض تفاصيل take off" }));
      const firstDialog = await screen.findByRole("dialog");
      await act(async () => {
        fireEvent.click(within(firstDialog).getByRole("button", { name: "حذف" }));
      });

      expect(mockGuestDelete).toHaveBeenCalledWith("card-due");
      expect(dueEvents).toEqual([-1]);

      await waitFor(() => {
        expect(screen.queryByRole("dialog")).toBeNull();
      });

      dueEvents.length = 0;

      fireEvent.click(screen.getByRole("button", { name: "عرض تفاصيل look up" }));
      const secondDialog = await screen.findByRole("dialog");
      await act(async () => {
        fireEvent.click(within(secondDialog).getByRole("button", { name: "حذف" }));
      });

      expect(mockGuestDelete).toHaveBeenCalledWith("card-future");
      expect(dueEvents).toEqual([]);
    } finally {
      window.removeEventListener("chunkmaster-due-changed", onDueChanged);
    }
  });

  it("PwaExperience install banner offsets above MobileBottomNav on mobile and uses md:bottom-4 on desktop", () => {
    render(<PwaExperience />);

    const promptEvent = new Event("beforeinstallprompt", { cancelable: true });
    Object.assign(promptEvent, {
      prompt: vi.fn().mockResolvedValue(undefined),
      userChoice: Promise.resolve({ outcome: "dismissed", platform: "web" }),
    });

    act(() => {
      window.dispatchEvent(promptEvent);
    });

    const banner = screen.getByRole("region", {
      name: /Install app|تثبيت التطبيق/i,
    });
    expect(banner.className).toContain(
      "bottom-[calc(4.75rem+env(safe-area-inset-bottom))]"
    );
    expect(banner.className).toContain("md:bottom-4");
  });

  it("ar.json and en.json auth.aiPracticeGuestTitle and auth.aiPracticeGuestDesc exclude deleted /practice roleplay and brainstorming copy", () => {
    const arLocale = JSON.parse(
      readFileSync(join(process.cwd(), "src", "locales", "ar.json"), "utf8")
    ) as { auth?: Record<string, string> };
    const enLocale = JSON.parse(
      readFileSync(join(process.cwd(), "src", "locales", "en.json"), "utf8")
    ) as { auth?: Record<string, string> };

    const targets = [
      arLocale.auth?.aiPracticeGuestTitle ?? "",
      arLocale.auth?.aiPracticeGuestDesc ?? "",
      enLocale.auth?.aiPracticeGuestTitle ?? "",
      enLocale.auth?.aiPracticeGuestDesc ?? "",
    ];

    for (const value of targets) {
      expect(value.trim().length).toBeGreaterThan(0);
      expect(value.toLowerCase()).not.toContain("roleplay");
      expect(value.toLowerCase()).not.toContain("brainstorming");
      expect(value).not.toContain("العصف الذهني");
      expect(value).not.toContain("ساحة المحاكاة");
    }
  });

  it("AppSidebar in collapsed mode disables pointer events on hidden group labels, keeps separator inside width, and applies cursor-pointer to /cards", async () => {
    const { container } = render(
      <TooltipProvider>
        <SidebarProvider defaultOpen={false}>
          <AppSidebar
            user={{ name: "Amr", email: "amr@example.com", image: "/avatars/lion.svg" }}
            initialDueCount={5}
          />
        </SidebarProvider>
      </TooltipProvider>
    );
    await act(async () => {});

    const groupLabels = Array.from(
      container.querySelectorAll('[data-sidebar="group-label"]')
    );
    expect(groupLabels).toHaveLength(3);
    for (const label of groupLabels) {
      const tokens = label.className.split(/\s+/);
      expect(tokens).toContain("group-data-[collapsible=icon]:pointer-events-none");
      expect(tokens).toContain("select-none");
    }

    const separator = container.querySelector('[data-sidebar="separator"]');
    expect(separator).not.toBeNull();
    const sepTokens = (separator?.className ?? "").split(/\s+/);
    expect(sepTokens).toContain("data-horizontal:w-auto");
    expect(sepTokens).not.toContain("data-horizontal:w-full");

    const cardsLink = container.querySelector('a[href="/cards"]');
    expect(cardsLink).not.toBeNull();
    expect((cardsLink?.className ?? "").split(/\s+/)).toContain("cursor-pointer");
  });

  it("AppSidebar UserFooter renders and updates the user avatar image src cleanly", async () => {
    class MockLoadedImage {
      complete = true;
      naturalWidth = 64;
      private _src = "";
      private listeners = new Map<string, Set<() => void>>();

      get src() {
        return this._src;
      }

      set src(value: string) {
        this._src = value;
        queueMicrotask(() => {
          this.listeners.get("load")?.forEach((cb) => cb());
        });
      }

      addEventListener(event: string, cb: () => void) {
        if (!this.listeners.has(event)) this.listeners.set(event, new Set());
        this.listeners.get(event)!.add(cb);
      }

      removeEventListener(event: string, cb: () => void) {
        this.listeners.get(event)?.delete(cb);
      }
    }

    vi.stubGlobal("Image", MockLoadedImage);

    const { container, rerender } = render(
      <TooltipProvider>
        <SidebarProvider defaultOpen={true}>
          <AppSidebar
            user={{ name: "Mahran", email: "amr@example.com", image: "/avatars/panda.svg" }}
            initialDueCount={0}
          />
        </SidebarProvider>
      </TooltipProvider>
    );

    await waitFor(() => {
      const img = container.querySelector('img[alt="Mahran"]') as HTMLImageElement | null;
      expect(img).not.toBeNull();
      expect(img?.getAttribute("src")).toBe("/avatars/panda.svg");
    });

    rerender(
      <TooltipProvider>
        <SidebarProvider defaultOpen={true}>
          <AppSidebar
            user={{ name: "Mahran", email: "amr@example.com", image: "/avatars/lion.svg" }}
            initialDueCount={0}
          />
        </SidebarProvider>
      </TooltipProvider>
    );

    await waitFor(() => {
      const img = container.querySelector('img[alt="Mahran"]') as HTMLImageElement | null;
      expect(img).not.toBeNull();
      expect(img?.getAttribute("src")).toBe("/avatars/lion.svg");
    });
  });

  it("AppSidebar UserFooter dropdown exposes What's New, Settings, Send Feedback, Sign out, and update dot", async () => {
    const { container } = render(
      <TooltipProvider>
        <SidebarProvider defaultOpen={true}>
          <AppSidebar
            user={{ name: "Amr", email: "amr@example.com" }}
            initialDueCount={0}
          />
        </SidebarProvider>
      </TooltipProvider>
    );

    await waitFor(() => {
      expect(container.querySelector('[data-testid="sidebar-update-dot"]')).not.toBeNull();
    });

    const footer = container.querySelector('[data-sidebar="footer"]');
    const trigger = footer?.querySelector('button[data-sidebar="menu-button"]');
    expect(trigger).not.toBeNull();

    fireEvent.pointerDown(trigger!, { button: 0, ctrlKey: false });
    const menu = await screen.findByRole("menu");

    expect(menu.querySelector('a[href="/whats-new"]')).not.toBeNull();
    expect(menu.querySelector('a[href="/settings"]')).not.toBeNull();
    expect(within(menu).getByText("Sign out")).toBeDefined();

    const feedbackItem = within(menu).getByText("Send Feedback");
    fireEvent.click(feedbackItem);
    expect(mockOpenFeedbackModal).toHaveBeenCalledTimes(1);
  });

  it("AppSidebar GuestFooter provides compact Sign In and utility menu without Sign out", async () => {
    const { container } = render(
      <TooltipProvider>
        <SidebarProvider defaultOpen={true}>
          <AppSidebar user={null} initialDueCount={0} />
        </SidebarProvider>
      </TooltipProvider>
    );

    await waitFor(() => {
      expect(container.querySelector('[data-testid="sidebar-update-dot"]')).not.toBeNull();
    });

    const signInBtn = screen.getByRole("button", { name: "Sign In" });
    fireEvent.click(signInBtn);
    expect(mockOpenAuthModal).toHaveBeenCalledTimes(1);

    const utilityTrigger = screen.getByTestId("guest-utility-menu-trigger");
    fireEvent.pointerDown(utilityTrigger, { button: 0, ctrlKey: false });
    const menu = await screen.findByRole("menu");

    expect(menu.querySelector('a[href="/whats-new"]')).not.toBeNull();
    expect(menu.querySelector('a[href="/settings"]')).not.toBeNull();
    expect(within(menu).getByText("Send Feedback")).toBeDefined();
    expect(within(menu).queryByText("Sign out")).toBeNull();
  });
});
