// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WordPronunciationBar } from "@/components/dictionary/word-pronunciation-bar";
import { setTtsAccent } from "@/lib/tts-accent";

const mockSpeakBrowserOnly = vi.fn().mockResolvedValue(undefined);
const mockStopSpeaking = vi.fn();

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    isRTL: false,
  }),
}));

vi.mock("@/lib/tts", () => ({
  speak: vi.fn(),
  speakBrowserOnly: (...args: unknown[]) => mockSpeakBrowserOnly(...args),
  stopSpeaking: () => mockStopSpeaking(),
}));

async function openAccentMenu(trigger: HTMLElement) {
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
  fireEvent.click(trigger);
  await screen.findByTestId("listen-accent-menu");
}

describe("WordPronunciationBar", () => {
  beforeEach(() => {
    localStorage.clear();
    setTtsAccent("en-US");
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("renders IPA, syllable count, phoneme estimate, and invokes free browser TTS with US and UK accents at 1.0x and 0.78x", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    render(
      <WordPronunciationBar
        word="misplace"
        ipa="mɪsˈpleɪs"
        syllables={2}
        phonemes={7}
      />
    );

    expect(screen.getByText("/mɪsˈpleɪs/")).toBeTruthy();
    expect(screen.getByText("2 syllables")).toBeTruthy();
    expect(screen.getByText("~7 phonemes")).toBeTruthy();

    const normalBtn = screen.getByRole("button", { name: "Pronounce misplace" });
    await openAccentMenu(normalBtn);
    fireEvent.click(screen.getByTestId("listen-accent-option-us"));
    expect(mockSpeakBrowserOnly).toHaveBeenCalledWith(
      "misplace",
      expect.objectContaining({ rate: 1.0, lang: "en-US" })
    );

    await openAccentMenu(normalBtn);
    fireEvent.click(screen.getByTestId("listen-accent-option-uk"));
    expect(mockSpeakBrowserOnly).toHaveBeenCalledWith(
      "misplace",
      expect.objectContaining({ rate: 1.0, lang: "en-GB" })
    );

    const slowBtn = screen.getByRole("button", { name: "Pronounce misplace slowly" });
    await openAccentMenu(slowBtn);
    fireEvent.click(screen.getByTestId("listen-accent-option-uk"));
    expect(mockSpeakBrowserOnly).toHaveBeenCalledWith(
      "misplace",
      expect.objectContaining({ rate: 0.78, lang: "en-GB" })
    );

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
