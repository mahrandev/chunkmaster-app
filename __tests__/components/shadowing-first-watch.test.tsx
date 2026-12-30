// @vitest-environment happy-dom
import type { AnchorHTMLAttributes, ReactNode } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SHADOWING_CLIPS } from "@/data/shadowing-clips";
import { ShadowingStudioClient } from "@/app/(app)/practice/shadowing/[id]/shadowing-studio-client";

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
const mockToastInfo = vi.fn();
const mockSeekTo = vi.fn();
const mockSeekBy = vi.fn();
const mockPlay = vi.fn();
const mockPause = vi.fn();

let playerCallbacks: {
  onTimeUpdate: (sec: number) => void;
  onPlayStateChange: (playing: boolean) => void;
  onClipEnded?: () => void;
} | null = null;
let latestMaxSeekableSeconds: number | undefined;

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

vi.mock("next/image", () => ({
  default: ({ src, alt, className }: { src: string; alt?: string; className?: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt ?? ""} className={className} />
  ),
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: "en" as const,
    setLocale: vi.fn(),
    t: (key: string) => key,
    isRTL: false,
    isPending: false,
  }),
}));

vi.mock("@/components/shared/auth-modal-context", () => ({
  useAuthModal: () => ({
    isOpen: false,
    promptReason: null,
    openModal: vi.fn(),
    closeModal: vi.fn(),
  }),
}));

vi.mock("@/lib/analytics", () => ({
  trackEvent: vi.fn(),
}));

vi.mock("@/lib/tts", () => ({
  speak: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), {
    success: (...args: unknown[]) => mockToastSuccess(...args),
    error: (...args: unknown[]) => mockToastError(...args),
    info: (...args: unknown[]) => mockToastInfo(...args),
  }),
}));

vi.mock("@/components/practice/shadowing-player", async () => {
  const React = await import("react");
  const ShadowingPlayer = React.forwardRef(function MockShadowingPlayer(
    props: {
      maxSeekableSeconds?: number;
      onTimeUpdate: (sec: number) => void;
      onPlayStateChange: (playing: boolean) => void;
      onClipEnded?: () => void;
    },
    ref: import("react").Ref<unknown>
  ) {
    latestMaxSeekableSeconds = props.maxSeekableSeconds;
    playerCallbacks = {
      onTimeUpdate: props.onTimeUpdate,
      onPlayStateChange: props.onPlayStateChange,
      onClipEnded: props.onClipEnded,
    };

    React.useImperativeHandle(ref, () => ({
      play: mockPlay,
      pause: mockPause,
      togglePlay: mockPlay,
      seekTo: mockSeekTo,
      seekBy: mockSeekBy,
      replayClip: mockPlay,
      setPlaybackRate: vi.fn(),
    }));

    return <div data-testid="mock-shadowing-player" />;
  });

  return { ShadowingPlayer };
});

const clip = SHADOWING_CLIPS[0];

describe("ShadowingStudioClient First-Watch No-Forward-Seek Lock", () => {
  beforeEach(() => {
    playerCallbacks = null;
    latestMaxSeekableSeconds = undefined;
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("blocks forward progress-bar seeks, +3s, and future script cues during first watch while allowing rewinds", () => {
    render(
      <ShadowingStudioClient
        clip={clip}
        isGuest={false}
        initialCompleted={false}
        maxUnlockedLevel="A2"
      />
    );

    const start = clip.source.startSeconds ?? 0;
    const end =
      clip.source.type === "youtube"
        ? clip.source.endSeconds
        : start + clip.durationSeconds;

    expect(latestMaxSeekableSeconds).toBe(start);

    // Reveal EN script and expand transcript panel to inspect script cues lock
    fireEvent.click(
      screen.getAllByRole("button", { name: /^practice\.shadowing\.modeEn$/i })[0]
    );
    fireEvent.click(
      screen.getByRole("button", { name: /practice\.shadowing\.showScript/i })
    );

    // Advance genuinely by 5 seconds
    act(() => {
      playerCallbacks?.onPlayStateChange(true);
      playerCallbacks?.onTimeUpdate(start + 1.5);
      playerCallbacks?.onTimeUpdate(start + 3.0);
      playerCallbacks?.onTimeUpdate(start + 4.5);
      playerCallbacks?.onTimeUpdate(start + 6.0);
    });

    expect(latestMaxSeekableSeconds).toBeCloseTo(start + 6.0);

    // +3s at the watched frontier must be disabled
    const forwardBtn = screen.getByRole("button", { name: /\+3s/i }) as HTMLButtonElement;
    expect(forwardBtn.disabled).toBe(true);

    // Attempting to click the end of the progress bar must NOT seek forward
    const slider = screen.getByRole("slider", { name: /Clip progress/i });
    Object.defineProperty(slider, "getBoundingClientRect", {
      value: () => ({ left: 0, width: 100, top: 0, right: 100, bottom: 8, height: 8 }),
    });
    fireEvent.click(slider, { clientX: 95 });
    expect(mockSeekTo).not.toHaveBeenCalled();
    expect(mockToastInfo).toHaveBeenCalled();

    // Clicking earlier watched position (rewind to 10%) MUST seek backward cleanly
    fireEvent.click(slider, { clientX: 10 });
    expect(mockSeekTo).toHaveBeenCalledWith(
      expect.closeTo(start + 0.1 * (end - start), 1)
    );

    // Future cues past start+6.25 must be disabled, earlier cues enabled
    const futureCue = clip.cues.find((c) => c.start > start + 7);
    if (futureCue) {
      const cueBtn = screen.getByText(futureCue.en).closest("button") as HTMLButtonElement;
      expect(cueBtn.disabled).toBe(true);
    }

    // Scrub-to-end bypass must keep completion button disabled
    act(() => {
      playerCallbacks?.onClipEnded?.();
    });
    const completeBtn = screen.getByRole("button", {
      name: /practice\.shadowing\.markCompleted/i,
    }) as HTMLButtonElement;
    expect(completeBtn.disabled).toBe(true);
  });

  it("unlocks forward seeking and all cues once clip is genuinely watched through", () => {
    render(
      <ShadowingStudioClient
        clip={clip}
        isGuest={false}
        initialCompleted={false}
      />
    );

    const start = clip.source.startSeconds ?? 0;
    const end =
      clip.source.type === "youtube"
        ? clip.source.endSeconds
        : start + clip.durationSeconds;

    act(() => {
      playerCallbacks?.onPlayStateChange(true);
      for (let t = start + 1.5; t <= end; t += 1.5) {
        playerCallbacks?.onTimeUpdate(Math.min(t, end));
      }
      playerCallbacks?.onClipEnded?.();
    });

    expect(latestMaxSeekableSeconds).toBeUndefined();
    const forwardBtn = screen.getByRole("button", { name: /\+3s/i }) as HTMLButtonElement;
    expect(forwardBtn.disabled).toBe(false);

    const completeBtn = screen.getByRole("button", {
      name: /practice\.shadowing\.markCompleted/i,
    }) as HTMLButtonElement;
    expect(completeBtn.disabled).toBe(false);
  });

  it("keeps seeking unlocked immediately when initialCompleted is true", () => {
    render(
      <ShadowingStudioClient
        clip={clip}
        isGuest={false}
        initialCompleted={true}
      />
    );

    expect(latestMaxSeekableSeconds).toBeUndefined();
    const forwardBtn = screen.getByRole("button", { name: /\+3s/i }) as HTMLButtonElement;
    expect(forwardBtn.disabled).toBe(false);
  });

  it("hides Arabic behind the globe in the save modal and saves meaningAr separately from English meaning", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ alreadyExists: false }),
    } as unknown as Response);

    render(
      <ShadowingStudioClient
        clip={clip}
        isGuest={false}
        initialCompleted={true}
        maxUnlockedLevel="B2"
      />
    );

    fireEvent.click(
      screen.getAllByRole("button", { name: /^practice\.shadowing\.modeEn$/i })[0]
    );
    fireEvent.click(
      screen.getByRole("button", { name: /practice\.shadowing\.showScript/i })
    );

    const firstCue = clip.cues[0];
    fireEvent.click(
      within(screen.getByText(firstCue.en).closest("button")!.parentElement as HTMLElement).getByRole(
        "button",
        { name: "practice.shadowing.saveFullSentence" }
      )
    );

    const dialog = await waitFor(() => {
      const el = document.body.querySelector('[role="dialog"]') as HTMLElement | null;
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });

    expect(within(dialog).queryByLabelText("Arabic Meaning")).toBeNull();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "vocabulary.arabicHintShow" })
    );
    const arabicInput = within(dialog).getByLabelText(
      "Arabic Meaning"
    ) as HTMLInputElement;
    expect(arabicInput.value).toBe(firstCue.ar);

    const englishInput = within(dialog).getByLabelText(
      "English Meaning"
    ) as HTMLInputElement;
    fireEvent.change(englishInput, {
      target: { value: "A clear English meaning." },
    });

    fireEvent.click(
      within(dialog).getByRole("button", {
        name: /practice\.shadowing\.saveToDeck/i,
      })
    );

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/cards");
    const payload = JSON.parse(String((init as RequestInit).body));
    expect(payload.meaning).toBe("A clear English meaning.");
    expect(payload.meaningAr).toBe(firstCue.ar);
  });

  it("keeps the subtitle capture bar mounted and disabled during silent gaps instead of unmounting buttons", () => {
    const start = clip.source.startSeconds ?? 0;
    const gapClip = {
      ...clip,
      cues: [
        {
          id: "gap-cue-1",
          start: start + 3,
          end: start + 6,
          en: "Thank you.",
          ar: "شكراً لك.",
        },
      ],
    };

    render(
      <ShadowingStudioClient
        clip={gapClip}
        isGuest={false}
        initialCompleted={true}
      />
    );

    // Switch to EN subtitles
    fireEvent.click(
      screen.getAllByRole("button", { name: /^practice\.shadowing\.modeEn$/i })[0]
    );

    // During silent pre-cue gap (start + 1s < start + 3s), bar MUST stay mounted with disabled buttons
    act(() => {
      playerCallbacks?.onTimeUpdate(start + 1);
    });
    const captureBar = screen.getByTestId("shadowing-capture-bar");
    expect(captureBar).toBeTruthy();

    const saveSentenceBtn = within(captureBar).getByRole("button", {
      name: /practice\.shadowing\.saveFullSentence/i,
    }) as HTMLButtonElement;
    const selectPhraseBtn = within(captureBar).getByRole("button", {
      name: /practice\.shadowing\.selectPhrase/i,
    }) as HTMLButtonElement;
    const listenLineBtn = within(captureBar).getByRole("button", {
      name: /practice\.shadowing\.listenLine/i,
    }) as HTMLButtonElement;

    expect(saveSentenceBtn.disabled).toBe(true);
    expect(selectPhraseBtn.disabled).toBe(true);
    expect(listenLineBtn.disabled).toBe(true);

    // Entering active cue enables all 3 buttons without remounting the bar
    act(() => {
      playerCallbacks?.onTimeUpdate(start + 4);
    });
    expect(saveSentenceBtn.disabled).toBe(false);
    expect(selectPhraseBtn.disabled).toBe(false);
    expect(listenLineBtn.disabled).toBe(false);

    // Entering silent post-cue gap (start + 7s > start + 6s) keeps bar mounted & disables buttons again
    act(() => {
      playerCallbacks?.onTimeUpdate(start + 7);
    });
    expect(screen.getByTestId("shadowing-capture-bar")).toBe(captureBar);
    expect(saveSentenceBtn.disabled).toBe(true);
    expect(selectPhraseBtn.disabled).toBe(true);
    expect(listenLineBtn.disabled).toBe(true);
  });

  it("renders the unified cinema stack inside a compact max-w-xl centered wrapper while preserving the capture bar", () => {
    render(
      <ShadowingStudioClient
        clip={clip}
        isGuest={false}
        initialCompleted={true}
      />
    );

    const cinemaStack = screen.getByTestId("shadowing-cinema-stack");
    expect(cinemaStack).toBeTruthy();

    const compactWrapper = cinemaStack.parentElement;
    expect(compactWrapper).not.toBeNull();
    const wrapperTokens = (compactWrapper?.className ?? "").split(/\s+/);
    expect(wrapperTokens).toContain("max-w-xl");
    expect(wrapperTokens).toContain("mx-auto");

    fireEvent.click(
      screen.getAllByRole("button", { name: /^practice\.shadowing\.modeEn$/i })[0]
    );
    expect(within(cinemaStack).getByTestId("shadowing-capture-bar")).toBeTruthy();
  });

  it("keeps the full scene transcript collapsed by default and shows the active speaker label in Box 2", () => {
    const start = clip.source.startSeconds ?? 0;
    const firstCue = clip.cues[0];
    const futureCue = clip.cues[clip.cues.length - 1];

    render(
      <ShadowingStudioClient
        clip={clip}
        isGuest={false}
        initialCompleted={true}
      />
    );

    fireEvent.click(
      screen.getAllByRole("button", { name: /^practice\.shadowing\.modeEn$/i })[0]
    );

    // Move inside the first cue so Box 2 displays its speaker tag
    act(() => {
      playerCallbacks?.onTimeUpdate(firstCue.start + 0.2);
    });
    const speakerTag = screen.getByTestId("active-cue-speaker");
    expect(speakerTag.textContent).toBe(firstCue.speaker);

    // Transcript starts collapsed so the full script is not dumped below the video
    const toggleBtn = screen.getByRole("button", {
      name: /practice\.shadowing\.showScript/i,
    });
    expect(toggleBtn.getAttribute("aria-expanded")).toBe("false");
    if (futureCue.id !== firstCue.id && start >= 0) {
      expect(screen.queryByText(futureCue.en)).toBeNull();
    }

    // Clicking the toggle expands the full transcript and exposes future cues
    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(futureCue.en)).toBeTruthy();
  });
});
