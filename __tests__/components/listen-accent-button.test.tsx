// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { getTtsAccent, setTtsAccent } from "@/lib/tts-accent";

const mockSpeak = vi.fn().mockResolvedValue(undefined);
const mockSpeakBrowserOnly = vi.fn().mockResolvedValue(undefined);

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    isRTL: false,
  }),
}));

vi.mock("@/lib/tts", () => ({
  speak: (...args: unknown[]) => mockSpeak(...args),
  speakBrowserOnly: (...args: unknown[]) => mockSpeakBrowserOnly(...args),
}));

async function openMenu(trigger: HTMLElement) {
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
  fireEvent.click(trigger);
  return await screen.findByTestId("listen-accent-menu");
}

describe("ListenAccentButton", () => {
  beforeEach(() => {
    localStorage.clear();
    setTtsAccent("en-US");
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("opens UK/US menu on click, plays chosen accent, and persists default accent", async () => {
    render(<ListenAccentButton text="schedule" ariaLabel="Listen" />);

    const trigger = screen.getByRole("button", { name: "Listen" });
    await openMenu(trigger);

    const ukOption = screen.getByTestId("listen-accent-option-uk");
    const usOption = screen.getByTestId("listen-accent-option-us");
    expect(ukOption).toBeTruthy();
    expect(usOption).toBeTruthy();

    fireEvent.click(ukOption);

    expect(mockSpeak).toHaveBeenCalledWith(
      "schedule",
      "en-GB",
      expect.objectContaining({ gender: undefined, slow: undefined, rate: undefined })
    );
    expect(getTtsAccent()).toBe("en-GB");

    await openMenu(trigger);
    fireEvent.click(screen.getByTestId("listen-accent-option-us"));

    expect(mockSpeak).toHaveBeenLastCalledWith(
      "schedule",
      "en-US",
      expect.objectContaining({ gender: undefined, slow: undefined, rate: undefined })
    );
    expect(getTtsAccent()).toBe("en-US");
  });

  it("supports browser-only mode with zero fetch calls", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    render(
      <ListenAccentButton
        text="water"
        mode="browser-only"
        rate={0.78}
        ariaLabel="Pronounce slowly"
      />
    );

    const trigger = screen.getByRole("button", { name: "Pronounce slowly" });
    await openMenu(trigger);
    fireEvent.click(screen.getByTestId("listen-accent-option-uk"));

    expect(mockSpeakBrowserOnly).toHaveBeenCalledWith(
      "water",
      expect.objectContaining({ lang: "en-GB", rate: 0.78 })
    );
    expect(mockSpeak).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("stops event propagation so parent cards do not flip on listen clicks", async () => {
    const parentClick = vi.fn();

    render(
      <div onClick={parentClick}>
        <ListenAccentButton text="present" ariaLabel="Listen word" />
      </div>
    );

    const trigger = screen.getByRole("button", { name: "Listen word" });
    await openMenu(trigger);
    fireEvent.click(screen.getByTestId("listen-accent-option-uk"));

    expect(parentClick).not.toHaveBeenCalled();
  });

  it("does not overwrite stored accent when rememberAccent is false", async () => {
    render(
      <ListenAccentButton
        text="aluminium"
        rememberAccent={false}
        ariaLabel="Listen temp"
      />
    );

    const trigger = screen.getByRole("button", { name: "Listen temp" });
    await openMenu(trigger);
    fireEvent.click(screen.getByTestId("listen-accent-option-uk"));

    expect(mockSpeak).toHaveBeenCalledWith("aluminium", "en-GB", expect.any(Object));
    expect(getTtsAccent()).toBe("en-US");
  });
});
