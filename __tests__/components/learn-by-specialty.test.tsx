// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudyFlashcard } from "@/app/(app)/study/components/study-flashcard";
import { AiTutorModal } from "@/components/shared/ai-tutor-modal";
import { AI_SPECIALTY_DOMAINS } from "@/lib/ai-domains";
import type { StudyCard } from "@/hooks/use-study-session";

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: "en",
    isRTL: false,
    showArabicAlways: false,
    t: (key: string) => key,
    setLocale: vi.fn(),
    setShowArabicAlways: vi.fn(),
  }),
}));

vi.mock("@/components/shared/auth-modal-context", () => ({
  useAuthModal: () => ({ openModal: vi.fn() }),
}));

vi.mock("@/lib/tts", () => ({
  speak: vi.fn(),
  getTtsVoiceGender: () => "female",
  setTtsVoiceGender: vi.fn(),
  getTtsSpeed: () => "normal",
  setTtsSpeed: vi.fn(),
}));

function makeCard(category: string): StudyCard {
  const now = new Date();
  return {
    id: "card-1",
    chunk: "indemnity",
    ipa: null,
    meaning: "Security against financial loss or liability.",
    meaningAr: "تعويض",
    example: "The contract includes an indemnity clause.",
    category,
    wordType: "Word",
    tense: "",
    conclusions: null,
    language: "en-US",
    imageRef: null,
    imageUrl: null,
    audioUrl: null,
    fsrsState: 0,
    stability: 0,
    difficulty: 0,
    elapsedDays: 0,
    scheduledDays: 0,
    reps: 0,
    lapses: 0,
    learningSteps: 0,
    due: now,
    lastReview: null,
    createdAt: now,
    updatedAt: now,
  };
}

describe("Learn by Specialty visibility and domain pills", () => {
  afterEach(() => {
    cleanup();
  });

  it("hides Learn by Specialty button on Specialized Career Book cards", () => {
    render(
      <StudyFlashcard
        card={makeCard("Journey: Legal English")}
        isFlipped={true}
        setIsFlipped={vi.fn()}
        activePracticeMode="flashcard"
        isAnswerChecked={false}
        isSpellingCorrect={null}
        typedAnswer=""
        setIsContextOpen={vi.fn()}
        setIsAiTutorOpen={vi.fn()}
        onCheckSpelling={vi.fn()}
      />
    );

    expect(screen.queryByText("study.learnBySpecialty")).toBeNull();
  });

  it("shows Learn by Specialty button on Essential Unit and manual cards", () => {
    render(
      <StudyFlashcard
        card={makeCard("Journey: 4000_Book_1")}
        isFlipped={true}
        setIsFlipped={vi.fn()}
        activePracticeMode="flashcard"
        isAnswerChecked={false}
        isSpellingCorrect={null}
        typedAnswer=""
        setIsContextOpen={vi.fn()}
        setIsAiTutorOpen={vi.fn()}
        onCheckSpelling={vi.fn()}
      />
    );

    expect(screen.getByText("study.learnBySpecialty")).toBeTruthy();
  });

  it("renders exactly the 10 predefined specialty domains inside AiTutorModal with no custom option", () => {
    render(
      <AiTutorModal
        isOpen={true}
        onClose={vi.fn()}
        chunk="indemnity"
        isGuest={false}
      />
    );

    for (const domain of AI_SPECIALTY_DOMAINS) {
      expect(screen.getByText(domain.labelEn)).toBeTruthy();
    }
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText(/^custom$/i)).toBeNull();
  });
});
