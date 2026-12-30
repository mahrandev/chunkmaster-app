// @vitest-environment happy-dom
import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPlacementFormById,
  stripAnswersForClient,
} from "@/data/placement-test";
import { PlacementListeningPlayer } from "@/components/tests/placement-listening-player";

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: "en",
    isRTL: false,
    t: (key: string, params?: Record<string, string | number>) => {
      const dict: Record<string, string> = {
        "tests.playAudio": "Play Audio",
        "tests.playsRemaining": `${params?.left ?? 0} plays left (max 2)`,
        "tests.playsExhausted": "Max 2 plays reached",
        "listening.play": "Play",
        "listening.pause": "Pause",
        "listening.replay": "Replay",
        "listening.speakingNow": `Speaking now: ${params?.name ?? "{name}"}`,
        "listening.stagePaused": "Press Play to listen",
        "listening.stageGap": "Listening...",
      };
      return dict[key] ?? key;
    },
  }),
}));

describe("PlacementListeningPlayer", () => {
  const sampleClip = stripAnswersForClient(getPlacementFormById("form_c")!)
    .listening[0];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
      this: HTMLMediaElement
    ) {
      Object.defineProperty(this, "paused", {
        configurable: true,
        get: () => false,
      });
      return Promise.resolve();
    });
    vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(function (
      this: HTMLMediaElement
    ) {
      Object.defineProperty(this, "paused", {
        configurable: true,
        get: () => true,
      });
    });
  });

  function Harness({ maxPlays = 2 }: { maxPlays?: number }) {
    const [playsUsed, setPlaysUsed] = useState(0);
    const [activeClipId, setActiveClipId] = useState<string | null>(null);
    return (
      <PlacementListeningPlayer
        clip={{ ...sampleClip, cues: sampleClip.cues.map(cue => ({ ...cue, text: "Hidden demo transcript" })) }}
        clipIndex={0}
        totalClips={3}
        playsUsed={playsUsed}
        maxPlays={maxPlays}
        isActiveClip={activeClipId === sampleClip.id}
        onActivateClip={(id) => setActiveClipId(id)}
        onConsumePlay={() => setPlaysUsed((n) => n + 1)}
      />
    );
  }

  it("renders Live Speaker Stage, avatar node, speaker info, audio src, and never renders audioText", () => {
    const { container } = render(<Harness />);

    expect(screen.getByTestId("live-speaker-stage")).toBeTruthy();
    expect(screen.getByTestId(`speaker-node-${sampleClip.speakers[0].id}`)).toBeTruthy();
    expect(screen.getByText(sampleClip.speakers[0].name)).toBeTruthy();
    expect(screen.getByText(sampleClip.speakers[0].roleEn)).toBeTruthy();

    const audio = container.querySelector("audio");
    expect(audio).not.toBeNull();
    expect(audio?.getAttribute("src")).toBe(sampleClip.audioUrl);

    // Strict blind-listening contract: transcript must never appear in the DOM
    expect(container.textContent).not.toContain("Hidden demo transcript");
  });

  it("preserves both attempts if loading fails before playback starts", () => {
    const { container } = render(<Harness />);
    fireEvent.click(screen.getByTestId(`clip-play-button-${sampleClip.id}`));
    fireEvent.error(container.querySelector("audio")!);
    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.getByTestId(`clip-plays-badge-${sampleClip.id}`).textContent).toContain("2 plays left");
  });

  it("enforces the 2-play limit without charging pause/resume mid-attempt", () => {
    const { container } = render(<Harness maxPlays={2} />);
    const audio = container.querySelector("audio")!;
    const button = screen.getByTestId(
      `clip-play-button-${sampleClip.id}`
    ) as HTMLButtonElement;
    const badge = screen.getByTestId(`clip-plays-badge-${sampleClip.id}`);

    expect(badge.textContent).toBe("2 plays left (max 2)");
    expect(button.disabled).toBe(false);

    // Start Play #1
    fireEvent.click(button);
    fireEvent.playing(audio);
    audio.currentTime = 0.3;
    fireEvent.timeUpdate(audio);
    expect(badge.textContent).toBe("1 plays left (max 2)");
    expect(button.textContent).toBe("Pause");
    expect(
      screen
        .getByTestId(`speaker-node-${sampleClip.speakers[0].id}`)
        .getAttribute("data-speaking")
    ).toBe("true");

    audio.currentTime = sampleClip.cues[1].startSec + 0.1;
    fireEvent.timeUpdate(audio);
    expect(screen.getByTestId("live-speaker-stage").getAttribute("data-active-speaker")).toBe("B");

    // Pause mid-play #1 and resume — must NOT consume a second play
    fireEvent.click(button);
    fireEvent.playing(audio);
    audio.currentTime = 0.3;
    fireEvent.timeUpdate(audio);
    expect(badge.textContent).toBe("1 plays left (max 2)");
    expect(button.textContent).toBe("Play");
    expect(button.disabled).toBe(false);

    fireEvent.click(button);
    fireEvent.playing(audio);
    audio.currentTime = 0.3;
    fireEvent.timeUpdate(audio);
    expect(badge.textContent).toBe("1 plays left (max 2)");
    expect(button.textContent).toBe("Pause");

    // End Play #1 -> button offers Replay for Play #2
    fireEvent.ended(audio);
    expect(badge.textContent).toBe("1 plays left (max 2)");
    expect(button.textContent).toBe("Replay");
    expect(button.disabled).toBe(false);

    // Start Play #2
    fireEvent.click(button);
    fireEvent.playing(audio);
    audio.currentTime = 0.3;
    fireEvent.timeUpdate(audio);
    expect(badge.textContent).toBe("Max 2 plays reached");
    expect(button.textContent).toBe("Pause");
    expect(button.disabled).toBe(false);

    // End Play #2 -> button locks permanently
    fireEvent.ended(audio);
    expect(badge.textContent).toBe("Max 2 plays reached");
    expect(button.disabled).toBe(true);
  });
});
