// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClientPlacementTestPaper } from "@/data/placement-test";
import type { ClientTrackExamPaper } from "@/lib/track-exam-engine";
import type { TrackExamMeta } from "@/lib/track-exam-loader";
import type { ClientWeeklyExamPaper } from "@/lib/weekly-exam-types";
import { PlacementTestRunner } from "@/components/tests/placement-test-runner";
import { TrackExamRunner } from "@/components/tests/track-exam-runner";
import { WeeklyExamRunner } from "@/components/tests/weekly-exam-runner";

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    locale: "ar",
    isRTL: true,
  }),
}));

vi.mock("@/lib/tts", () => ({
  speak: vi.fn(),
  stopSpeaking: vi.fn(),
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

describe("English-only writing prompts & RTL-safe LTR islands", () => {
  beforeEach(() => {
    window.scrollTo = vi.fn();
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders PlacementTestRunner writing task title, prompt, and textarea in English with dir='ltr' even when isRTL=true", () => {
    const paper: ClientPlacementTestPaper = {
      id: "form_a",
      version: 1,
      grammarVocab: [],
      reading: [],
      listening: [],
      writing: [
        {
          id: "w1",
          cefr: "B1",
          titleEn: "Daily Routine & Remote Work",
          titleAr: "عنوان عربي يجب ألا يظهر",
          promptEn: "Describe your typical morning routine in at least 40 words.",
          promptAr: "وصف عربي يجب ألا يظهر",
          minWords: 40,
          recommendedMaxWords: 80,
        },
      ],
    };

    render(
      <PlacementTestRunner
        paper={paper}
        onSubmitted={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    // Advance through sections 1 -> 2 -> 3 -> 4 (writing)
    for (let i = 0; i < 3; i += 1) {
      fireEvent.click(screen.getByRole("button", { name: /فهمت، ابدأ أسئلة هذا القسم/ }));
      fireEvent.click(screen.getByRole("button", { name: /tests\.nextSection/ }));
    }
    fireEvent.click(screen.getByRole("button", { name: /فهمت، ابدأ أسئلة هذا القسم/ }));

    const titleEl = screen.getByText("Daily Routine & Remote Work");
    const promptEl = screen.getByText(
      "Describe your typical morning routine in at least 40 words."
    );
    expect(titleEl).toBeTruthy();
    expect(promptEl).toBeTruthy();
    expect(screen.queryByText("عنوان عربي يجب ألا يظهر")).toBeNull();
    expect(screen.queryByText("وصف عربي يجب ألا يظهر")).toBeNull();

    const promptContainer = titleEl.closest("div[dir='ltr']");
    expect(promptContainer).not.toBeNull();
    expect(promptContainer?.getAttribute("lang")).toBe("en");
    expect(promptContainer?.className).toContain("text-left");

    const textarea = screen.getByPlaceholderText(
      "Write your response in English here..."
    );
    expect(textarea.getAttribute("dir")).toBe("ltr");
    expect(textarea.getAttribute("lang")).toBe("en");
    expect(textarea.className).toContain("text-left");
  });

  it("renders WeeklyExamRunner writing prompt and textarea in English with dir='ltr' even when isRTL=true", () => {
    const paper: ClientWeeklyExamPaper = {
      objectiveQuestions: [],
      writingTasks: [
        {
          id: "wt1",
          type: "applied_writing",
          promptEn: "Write 2 sentences explaining how you make up your mind.",
          promptAr: "اكتب جملتين بالعربية لا يجب ظهورهما",
          targetChunks: ["make up your mind"],
          modelExample: "I take time to make up my mind before accepting a job.",
        },
      ],
    };

    render(
      <WeeklyExamRunner
        sessionId="sess_1"
        cefrLevel="B1"
        paper={paper}
        onCancel={vi.fn()}
        onSubmitted={vi.fn()}
      />
    );

    const promptEl = screen.getByText(
      "Write 2 sentences explaining how you make up your mind."
    );
    expect(promptEl).toBeTruthy();
    expect(
      screen.queryByText("اكتب جملتين بالعربية لا يجب ظهورهما")
    ).toBeNull();

    const promptContainer = promptEl.closest("div[dir='ltr']");
    expect(promptContainer).not.toBeNull();
    expect(promptContainer?.getAttribute("lang")).toBe("en");
    expect(promptContainer?.className).toContain("text-left");

    const textarea = screen.getByPlaceholderText(
      "Write a complete, natural English sentence using the highlighted chunk..."
    );
    expect(textarea.getAttribute("dir")).toBe("ltr");
    expect(textarea.getAttribute("lang")).toBe("en");
    expect(textarea.className).toContain("text-left");
  });

  it("renders TrackExamRunner sentence task prompt box and textarea with dir='ltr' and lang='en' when isRTL=true", () => {
    const track: TrackExamMeta = {
      trackKey: "4000_Book_1",
      testType: "JOURNEY_BOOK",
      titleEn: "Book 1",
      titleAr: "الكتاب الأول",
      subtitleEn: "Essential A1",
      subtitleAr: "الأساسي A1",
      categoryName: "Journey: A1",
      totalWords: 600,
    };

    const paper: ClientTrackExamPaper = {
      trackKey: "4000_Book_1",
      testType: "JOURNEY_BOOK",
      contextQuestions: [],
      definitionQuestions: [],
      listeningItems: [],
      sentenceTasks: [
        {
          id: "st1",
          word: "agree",
          ipa: "əˈɡriː",
          meaning: "to have the same opinion as someone else",
          wordType: "verb",
        },
      ],
    };

    render(
      <TrackExamRunner
        track={track}
        seed="seed-1"
        signature="sig-1"
        paper={paper}
        onSubmitted={vi.fn()}
        onCancel={vi.fn()}
      />
    );

    for (let i = 0; i < 3; i += 1) {
      fireEvent.click(screen.getByRole("button", { name: /فهمت، ابدأ أسئلة هذا القسم/ }));
      fireEvent.click(screen.getByRole("button", { name: /tests\.nextSection/ }));
    }
    fireEvent.click(screen.getByRole("button", { name: /فهمت، ابدأ أسئلة هذا القسم/ }));

    const wordEl = screen.getByText("agree");
    const box = wordEl.closest("div[dir='ltr']");
    expect(box).not.toBeNull();
    expect(box?.getAttribute("lang")).toBe("en");
    expect(box?.className).toContain("text-left");

    const textarea = screen.getByPlaceholderText(
      "Type a complete sentence using this word..."
    );
    expect(textarea.getAttribute("dir")).toBe("ltr");
    expect(textarea.getAttribute("lang")).toBe("en");
    expect(textarea.className).toContain("text-left");
  });

  it("keeps @layer base LTR island rule in globals.css so .text-center is never overridden", () => {
    const css = readFileSync(
      join(process.cwd(), "src", "app", "globals.css"),
      "utf8"
    );

    expect(css).toContain("[dir=\"rtl\"] .text-left { text-align: right; }");
    expect(css).toMatch(
      /@layer\s+base\s*\{[\s\S]*?:where\(\[dir="rtl"\]\s+\[dir="ltr"\]\)\s*\{[\s\S]*?direction:\s*ltr;[\s\S]*?text-align:\s*start;/
    );
    expect(css).toContain('[dir="rtl"] [dir="ltr"] .text-left');
    expect(css).toContain('[dir="rtl"] .text-left[dir="ltr"]');
    expect(css).toContain("text-align: left;");
  });
});
