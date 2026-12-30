// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudyFlashcard } from "@/app/(app)/study/components/study-flashcard";
import type { StudyCard } from "@/hooks/use-study-session";

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    isRTL: false,
    showArabicAlways: false,
  }),
}));

vi.mock("@/lib/tts", () => ({
  speak: vi.fn(),
  getTtsVoiceGender: () => "male",
  setTtsVoiceGender: vi.fn(),
  getTtsSpeed: () => "normal",
  setTtsSpeed: vi.fn(),
}));

const BASE_CARD: StudyCard = {
  id: "card-1",
  chunk: "present",
  ipa: "prɪˈzɛnt",
  meaning: "To give something to someone formally.",
  meaningAr: "يقدّم",
  example: "They will present the award tonight.",
  category: "General",
  wordType: "Verb",
  tense: "N/A",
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
  due: new Date().toISOString(),
  lastReview: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe("StudyFlashcard WordTypeBadge", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders short word type badge on both front and back in flashcard mode", () => {
    render(
      <StudyFlashcard
        card={BASE_CARD}
        activePracticeMode="flashcard"
        reviewMode="flashcard"
        isFlipped={false}
        setIsFlipped={vi.fn()}
        typedAnswer=""
        isAnswerChecked={false}
        isSpellingCorrect={null}
        onCheckSpelling={vi.fn()}
        setIsContextOpen={vi.fn()}
        setIsAiTutorOpen={vi.fn()}
      />
    );

    const badges = screen.getAllByText("v.");
    expect(badges.length).toBeGreaterThanOrEqual(2);
    expect(badges[0].getAttribute("title")).toBe("Verb");
  });

  it("renders word type badge as a grammar hint in meaning_to_word reverse mode", () => {
    render(
      <StudyFlashcard
        card={{ ...BASE_CARD, wordType: "Adjective", chunk: "calm" }}
        activePracticeMode="writing"
        reviewMode="meaning_to_word"
        isFlipped={false}
        setIsFlipped={vi.fn()}
        typedAnswer=""
        isAnswerChecked={false}
        isSpellingCorrect={null}
        onCheckSpelling={vi.fn()}
        setIsContextOpen={vi.fn()}
        setIsAiTutorOpen={vi.fn()}
      />
    );

    expect(screen.getByText("adj.").getAttribute("title")).toBe("Adjective");
  });

  it("hides badge cleanly when wordType is N/A", () => {
    render(
      <StudyFlashcard
        card={{ ...BASE_CARD, wordType: "N/A" }}
        activePracticeMode="flashcard"
        reviewMode="flashcard"
        isFlipped={false}
        setIsFlipped={vi.fn()}
        typedAnswer=""
        isAnswerChecked={false}
        isSpellingCorrect={null}
        onCheckSpelling={vi.fn()}
        setIsContextOpen={vi.fn()}
        setIsAiTutorOpen={vi.fn()}
      />
    );

    expect(screen.queryByTitle("Verb")).toBeNull();
  });
});
