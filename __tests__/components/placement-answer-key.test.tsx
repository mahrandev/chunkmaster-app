// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enMessages from "@/locales/en.json";
import arMessages from "@/locales/ar.json";
import type { PlacementQuestionReview } from "@/lib/placement-scoring";
import {
  PlacementAnswerKey,
  PlacementResultReport,
  type PlacementResultData,
} from "@/components/tests/placement-result-report";
import { TestReportClient } from "@/app/(app)/tests/report/[id]/report-client";

// Placement tests render the report outside the layout's Google login provider.
vi.mock("@/components/shared/auth-modal-context", () => ({
  useAuthModal: () => ({ openPlanLogin: vi.fn() }),
}));

let currentLocale: "en" | "ar" = "ar";

function lookupTranslation(
  dict: Record<string, unknown>,
  key: string,
  params?: Record<string, string | number>
): string {
  const parts = key.split(".");
  let cursor: unknown = dict;
  for (const part of parts) {
    if (cursor && typeof cursor === "object" && part in cursor) {
      cursor = (cursor as Record<string, unknown>)[part];
    } else {
      return key;
    }
  }
  if (typeof cursor !== "string") return key;
  if (!params) return cursor;
  return Object.entries(params).reduce(
    (acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v)),
    cursor
  );
}

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, string | number>) =>
      lookupTranslation(
        (currentLocale === "ar" ? arMessages : enMessages) as Record<
          string,
          unknown
        >,
        key,
        params
      ),
    locale: currentLocale,
    isRTL: currentLocale === "ar",
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("@/components/tests/share-certificate-bar", () => ({
  ShareCertificateBar: () => <div data-testid="share-cert-bar" />,
}));

vi.mock("@/components/tests/track-exam-result", () => ({
  TrackExamResult: () => <div data-testid="track-exam-result" />,
}));

vi.mock("@/components/tests/weekly-exam-result", () => ({
  WeeklyExamResult: () => <div data-testid="weekly-exam-result" />,
}));

const SAMPLE_REVIEWS: PlacementQuestionReview[] = [
  {
    id: "q_g1",
    section: "grammar",
    cefr: "A1",
    promptEn: "She usually ___ coffee before work.",
    options: ["drink", "drinks", "drinking", "is drink"],
    selectedIndex: 1,
    correctIndex: 1,
    isCorrect: true,
  },
  {
    id: "q_g2",
    section: "grammar",
    cefr: "A2",
    promptEn: "Could you look ___ my keys?",
    options: ["after", "for", "up", "into"],
    selectedIndex: 0,
    correctIndex: 1,
    isCorrect: false,
  },
  {
    id: "q_r1",
    section: "reading",
    cefr: "B1",
    passageTitle: "Passage 1: Remote Work",
    promptEn: "What is the main benefit mentioned?",
    options: ["Longer commute", "Flexible schedule", "Higher rent", "No emails"],
    selectedIndex: null,
    correctIndex: 1,
    isCorrect: false,
  },
  {
    id: "q_l1",
    section: "listening",
    cefr: "B2",
    passageTitle: "Audio 1: Client Update",
    promptEn: "When will the report arrive?",
    options: ["Monday", "Tuesday", "Wednesday", "Friday"],
    selectedIndex: 3,
    correctIndex: 3,
    isCorrect: true,
  },
];

function makeBaseResult(
  overrides: Partial<PlacementResultData> = {}
): PlacementResultData {
  return {
    cefrLevel: "B1",
    overallScore: 68,
    sectionScores: {
      grammarVocab: 70,
      reading: 65,
      listening: 72,
      writing: 65,
    },
    ...overrides,
  };
}

describe("PlacementAnswerKey & PlacementResultReport", () => {
  beforeEach(() => {
    currentLocale = "ar";
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("hides Answer Key completely for legacy results when questionReviews is undefined or empty", () => {
    const { rerender } = render(
      <PlacementResultReport result={makeBaseResult({ questionReviews: undefined })} />
    );
    expect(screen.queryByText(arMessages.tests.answerKey.title)).toBeNull();

    rerender(<PlacementResultReport result={makeBaseResult({ questionReviews: [] })} />);
    expect(screen.queryByText(arMessages.tests.answerKey.title)).toBeNull();
  });

  it("renders all 3 sections with LTR English prompts/options in RTL mode and filters All / Wrong Only / Correct", () => {
    render(<PlacementResultReport result={makeBaseResult({ questionReviews: SAMPLE_REVIEWS })} />);

    expect(screen.getByText(arMessages.tests.answerKey.title)).toBeTruthy();
    const answerKeyRegion = screen.getByRole("region", {
      name: arMessages.tests.answerKey.title,
    });
    const scoped = within(answerKeyRegion);

    expect(scoped.getByText("2 / 4 إجابة صحيحة")).toBeTruthy();
    expect(scoped.getByText(arMessages.tests.sectionGrammar)).toBeTruthy();
    expect(scoped.getByText(arMessages.tests.sectionReading)).toBeTruthy();
    expect(scoped.getByText(arMessages.tests.sectionListening)).toBeTruthy();
    expect(scoped.getByText("Passage 1: Remote Work")).toBeTruthy();
    expect(scoped.getByText("Audio 1: Client Update")).toBeTruthy();

    // Question prompt & options stay inside dir="ltr" lang="en" even when isRTL=true
    const grammarPrompt = screen.getByText("She usually ___ coffee before work.");
    const ltrBox = grammarPrompt.closest('div[dir="ltr"][lang="en"]');
    expect(ltrBox).not.toBeNull();
    expect(ltrBox?.className).toContain("text-left");

    // Wrong Only filter keeps wrong + unanswered, hides correct questions & sections
    fireEvent.click(screen.getByRole("button", { name: /الخاطئة فقط \(2\)/ }));
    expect(screen.queryByText("She usually ___ coffee before work.")).toBeNull();
    expect(screen.queryByText("When will the report arrive?")).toBeNull();
    expect(screen.getByText("Could you look ___ my keys?")).toBeTruthy();
    expect(screen.getByText("What is the main benefit mentioned?")).toBeTruthy();

    // Correct filter keeps only correct questions
    fireEvent.click(screen.getByRole("button", { name: /الصحيحة \(2\)/ }));
    expect(screen.getByText("She usually ___ coffee before work.")).toBeTruthy();
    expect(screen.getByText("When will the report arrive?")).toBeTruthy();
    expect(screen.queryByText("Could you look ___ my keys?")).toBeNull();
    expect(screen.queryByText("What is the main benefit mentioned?")).toBeNull();

    // All restores everything
    fireEvent.click(screen.getByRole("button", { name: /الكل \(4\)/ }));
    expect(screen.getByText("Could you look ___ my keys?")).toBeTruthy();
    expect(screen.getByText("She usually ___ coffee before work.")).toBeTruthy();
  });

  it("toggles section collapse/expand and shows empty-filter message when zero wrong answers exist", () => {
    const allCorrect = SAMPLE_REVIEWS.filter((r) => r.isCorrect);
    render(<PlacementAnswerKey reviews={allCorrect} />);

    // Collapse grammar section
    const grammarToggle = screen.getByRole("button", {
      name: new RegExp(arMessages.tests.sectionGrammar),
    });
    expect(grammarToggle.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(grammarToggle);
    expect(grammarToggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("She usually ___ coffee before work.")).toBeNull();

    // Expand back
    fireEvent.click(grammarToggle);
    expect(grammarToggle.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("She usually ___ coffee before work.")).toBeTruthy();

    // Wrong Only shows empty state
    fireEvent.click(screen.getByRole("button", { name: /الخاطئة فقط \(0\)/ }));
    expect(screen.getByText(arMessages.tests.answerKey.noWrongMatches)).toBeTruthy();
  });

  it("renders PlacementAnswerKey on TestReportClient when a PLACEMENT attempt status is FAILED with questionReviews", async () => {
    currentLocale = "en";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          id: "att_failed_1",
          testType: "PLACEMENT",
          trackKey: null,
          status: "FAILED",
          createdAt: "2026-12-04T00:00:00.000Z",
          questionReviews: SAMPLE_REVIEWS,
        }),
      })
    );

    render(<TestReportClient attemptId="att_failed_1" />);

    await waitFor(() => {
      expect(screen.getByText(enMessages.tests.gradingFailedDesc)).toBeTruthy();
    });
    expect(screen.getByText(enMessages.tests.answerKey.title)).toBeTruthy();
    expect(screen.getByText("Could you look ___ my keys?")).toBeTruthy();
  });
});
