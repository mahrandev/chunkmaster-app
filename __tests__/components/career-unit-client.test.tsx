// @vitest-environment happy-dom
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getGuestDb } from "@/lib/db/guest-db";
import { CareerUnitClient } from "@/app/(app)/journey/[trackSlug]/[unitNum]/career-unit-client";
import { CareerTrackIcon } from "@/components/career/career-icon";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import type { CareerTrackSummary, CareerWordEntry } from "@/lib/career-units";

const mockGuestAdd = vi.fn().mockResolvedValue("new-id");
const mockGuestBulkAdd = vi.fn().mockResolvedValue(undefined);
const mockGuestToArray = vi.fn().mockResolvedValue([]);
const mockGuestCompletionGet = vi.fn().mockResolvedValue(null);
const mockGuestCompletionPut = vi.fn().mockResolvedValue(undefined);
const mockToastSuccess = vi.fn();
const mockToastInfo = vi.fn();
const mockToastError = vi.fn();

let mockSessionStatus: "unauthenticated" | "authenticated" | "loading" = "unauthenticated";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: string;
    children?: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: mockSessionStatus }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    info: (...args: unknown[]) => mockToastInfo(...args),
    error: (...args: unknown[]) => mockToastError(...args),
  },
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@/components/shared/listen-accent-button", () => ({
  ListenAccentButton: ({
    children,
    ariaLabel,
  }: {
    children?: ReactNode;
    ariaLabel?: string;
  }) => (
    <button type="button" aria-label={ariaLabel}>
      {children}
    </button>
  ),
}));

vi.mock("@/components/tests/focused-course-exam", () => ({
  FocusedCourseExam: ({
    title,
    onClose,
  }: {
    title: string;
    onClose: () => void;
  }) => (
    <div data-testid="focused-exam">
      <span>{title}</span>
      <button type="button" onClick={onClose}>
        Close Exam
      </button>
    </div>
  ),
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: "en",
    isRTL: false,
    t: (key: string, vars?: Record<string, string | number>) => {
      if (!vars) return key;
      return `${key}:${Object.values(vars).join(",")}`;
    },
  }),
}));

const TRACK: CareerTrackSummary = {
  levelCode: "Business_Book",
  topicSlug: "business-english",
  title: "Business English",
  titleAr: "إنجليزية الأعمال",
  subtitle: "Meetings, Negotiations, Finance",
  subtitleAr: "الاجتماعات، المفاوضات، المالية",
  description: "Practical business English vocabulary.",
  descriptionAr: "مفردات عملية للأعمال.",
  categoryName: "Journey: Business English",
  totalWords: 200,
  unitCount: 8,
  iconName: "Briefcase",
  gradientFrom: "#2563eb",
  gradientTo: "#1e3a8a",
  sampleTopics: [
    { en: "Meetings & Agendas", ar: "الاجتماعات" },
    { en: "Negotiations & Deals", ar: "المفاوضات" },
    { en: "Finance & Budgeting", ar: "المالية" },
  ],
};

const WORDS: CareerWordEntry[] = Array.from({ length: 5 }, (_, idx) => ({
  id: `business_${1001 + idx}`,
  word: ["action plan", "agenda", "brainstorm", "minutes", "quorum"][idx],
  type: "main",
  book: 1,
  unit: 1,
  index_in_unit: idx + 1,
  global_index: idx + 1,
  ipa: "ˈæk.ʃən",
  meaning_clean: `Meaning for word ${idx + 1}.`,
  meaning_ar: `معنى ${idx + 1}`,
  meaningAr: `معنى ${idx + 1}`,
  example_clean: `We reviewed the ${["action plan", "agenda", "brainstorm", "minutes", "quorum"][idx]} carefully.`,
  wordType: "n.",
  image: "",
  tags: "meetings",
}));

describe("CareerUnitClient", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // The component and lookup hook both import the browser DB lazily.
    // Spy on the shared tables so both paths use the same test storage.
    const db = getGuestDb();
    vi.spyOn(db.guestCards, "toArray").mockImplementation(mockGuestToArray);
    vi.spyOn(db.guestCards, "add").mockImplementation(mockGuestAdd);
    vi.spyOn(db.guestCards, "bulkAdd").mockImplementation(mockGuestBulkAdd);
    vi.spyOn(db.guestLessonCompletions, "get").mockImplementation(mockGuestCompletionGet);
    vi.spyOn(db.guestLessonCompletions, "put").mockImplementation(mockGuestCompletionPut);
    mockSessionStatus = "unauthenticated";
    mockGuestToArray.mockResolvedValue([]);
    mockGuestCompletionGet.mockResolvedValue(null);
  });

  afterEach(() => {
    cleanup();
  });

  it("renders word list, quick-saves a word to guest Dexie, opens WordDetailModal, and launches unit quiz", async () => {
    render(
      <CareerUnitClient
        track={TRACK}
        unitNum={1}
        unitId="career:business-english:u1"
        topic={{ en: "Meetings & Agendas", ar: "الاجتماعات وجداول الأعمال" }}
        words={WORDS}
      />
    );

    expect(screen.getByText("Meetings & Agendas")).toBeTruthy();
    expect(screen.getByText("action plan")).toBeTruthy();
    expect(screen.getByText("agenda")).toBeTruthy();

    // Quick + save button saves directly without opening modal
    const quickSaveBtn = screen.getByTestId("quick-save-business_1001");
    fireEvent.click(quickSaveBtn);

    await waitFor(() => {
      expect(mockToastError).not.toHaveBeenCalled();
      expect(mockGuestToArray).toHaveBeenCalled();
      expect(mockGuestAdd).toHaveBeenCalledTimes(1);
    });
    expect(mockGuestAdd).toHaveBeenCalledWith(
      expect.objectContaining({
        chunk: "action plan",
        category: "Journey: Business English",
        meaningAr: "معنى 1",
        wordType: "Noun",
      })
    );
    await waitFor(() => {
      expect((quickSaveBtn as HTMLButtonElement).disabled).toBe(true);
    });

    // Clicking a word row opens the shared WordDetailModal
    fireEvent.click(screen.getByText("agenda"));
    expect(await screen.findByText("Meaning for word 2.")).toBeTruthy();

    // Close modal and open Unit Quiz
    fireEvent.keyDown(document.body, { key: "Escape" });
    fireEvent.click(screen.getByText("vocabulary.startUnitTest"));
    expect(await screen.findByTestId("focused-exam")).toBeTruthy();
  });
});

describe("CareerTrackIcon", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders unique glassy SVG artworks for all 8 career track slugs", () => {
    const { container } = render(
      <div>
        {SPECIALIZED_BOOKS.map((book) => (
          <CareerTrackIcon
            key={book.topicSlug}
            trackSlug={book.topicSlug}
            title={book.title}
          />
        ))}
      </div>
    );

    const svgs = Array.from(container.querySelectorAll("svg"));
    expect(svgs).toHaveLength(8);

    const gradientIds = new Set<string>();
    for (const svg of svgs) {
      expect(svg.getAttribute("viewBox")).toBe("0 0 64 64");
      const bgGradient = svg.querySelector('linearGradient[id$="-bg"]');
      expect(bgGradient?.id).toBeTruthy();
      expect(gradientIds.has(bgGradient!.id)).toBe(false);
      gradientIds.add(bgGradient!.id);
    }
  });
});
