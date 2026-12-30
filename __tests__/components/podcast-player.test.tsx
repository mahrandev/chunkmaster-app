// @vitest-environment happy-dom
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PodcastAccentBadge } from "@/components/podcasts/podcast-accent-badge";
import { PodcastGalleryClient } from "@/components/podcasts/podcast-gallery-client";
import { PodcastPlayerClient } from "@/components/podcasts/podcast-player-client";
import { PodcastScriptSheet } from "@/components/podcasts/podcast-script-sheet";
import { PodcastShowClient } from "@/components/podcasts/podcast-show-client";
import {
  PODCAST_EPISODES,
  PODCAST_SHOWS,
  getPodcastEpisodesByShow,
  getPodcastShowById,
} from "@/data/podcasts";

const mockLoadTranscript = vi.fn().mockResolvedValue({
  slug: "why-your-memory-tricks-you",
  durationSec: 1670,
  cueCount: 2,
  cues: [
    {
      id: "c1",
      startSec: 0,
      endSec: 5,
      text: "Picture a quiet courtroom in Burlington.",
      words: [
        ["Picture", 0, 0.7],
        ["a", 0.7, 0.9],
        ["quiet", 0.9, 1.6],
        ["courtroom", 1.6, 2.7],
        ["in", 2.7, 3.0],
        ["Burlington.", 3.0, 4.9],
      ],
    },
    {
      id: "c2",
      startSec: 5,
      endSec: 11,
      text: "On the witness stand sits Jennifer Thompson.",
      words: [
        ["On", 5, 5.3],
        ["the", 5.3, 5.6],
        ["witness", 5.6, 6.4],
        ["stand", 6.4, 7.2],
        ["sits", 7.2, 8.0],
        ["Jennifer", 8.0, 9.2],
        ["Thompson.", 9.2, 10.9],
      ],
    },
  ],
});

vi.mock("next-auth/react", () => ({
  useSession: () => ({ data: null, status: "unauthenticated" }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    prefetch: _prefetch,
    children,
    ...props
  }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: string;
    prefetch?: boolean;
    children?: ReactNode;
  }) => {
    void _prefetch;
    return (
      <a href={href} {...props}>
        {children}
      </a>
    );
  },
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: "en",
    isRTL: false,
    t: (key: string, params?: Record<string, string | number>) => {
      if (params?.name) return `${key}:${params.name}`;
      if (params?.title) return `${key}:${params.title}`;
      if (params?.size) return `${key}:${params.size}`;
      if (params?.time) return `${key}:${params.time}`;
      if (params?.count !== undefined) return `${key}:${params.count}`;
      if (params?.num !== undefined) return `${key}:${params.num}`;
      if (params?.percent !== undefined) return `${key}:${params.percent}`;
      return key;
    },
  }),
}));

vi.mock("@/components/shared/auth-modal-context", () => ({
  useAuthModal: () => ({ openModal: vi.fn() }),
}));

vi.mock("@/components/podcasts/podcast-horizon-wave", () => ({
  PodcastHorizonWave: () => <div data-testid="podcast-horizon-wave-mock" />,
}));

vi.mock("@/lib/podcast-loader", async () => {
  const actual = await vi.importActual<typeof import("@/lib/podcast-loader")>(
    "@/lib/podcast-loader"
  );
  return {
    ...actual,
    loadPodcastTranscript: (...args: unknown[]) => mockLoadTranscript(...args),
  };
});

vi.mock("@/lib/podcast-offline", () => ({
  isOfflineCacheSupported: () => true,
  isPodcastCachedOffline: vi.fn().mockResolvedValue(false),
  getOfflinePodcastBlobUrl: vi.fn().mockResolvedValue(null),
  cachePodcastOffline: vi.fn().mockResolvedValue(true),
  removeOfflinePodcast: vi.fn().mockResolvedValue(undefined),
  triggerPodcastFileDownload: vi.fn().mockResolvedValue(undefined),
}));

describe("PodcastAccentBadge, Gallery, Show Page & Player", () => {
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it("renders US and UK accent labels accurately", () => {
    const { rerender } = render(<PodcastAccentBadge accent="US" locale="en" />);
    expect(screen.getByTestId("podcast-accent-badge").textContent).toContain("US");

    rerender(<PodcastAccentBadge accent="UK" locale="ar" />);
    expect(screen.getByTestId("podcast-accent-badge").textContent).toContain("بريطاني");
  });

  it("renders only the 2 Show cover box links on /podcasts without inline episodes or CEFR labels", () => {
    render(
      <PodcastGalleryClient shows={PODCAST_SHOWS} episodes={PODCAST_EPISODES} />
    );

    const mindTrapsLink = screen.getByTestId("podcast-show-card-mind-traps");
    const coldFilesLink = screen.getByTestId("podcast-show-card-cold-files");

    expect(mindTrapsLink.getAttribute("href")).toBe("/podcasts/shows/mind-traps");
    expect(coldFilesLink.getAttribute("href")).toBe("/podcasts/shows/cold-files");
    expect(mindTrapsLink.textContent).toContain("Mind Traps");
    expect(mindTrapsLink.textContent).toContain("Enzo");
    expect(coldFilesLink.textContent).toContain("Cold Files");
    expect(coldFilesLink.textContent).toContain("Arthur");

    // Episodes live on dedicated show pages, never inline here
    expect(screen.queryByText("Why Your Memory Tricks You")).toBeNull();
    expect(screen.queryByText("B1")).toBeNull();
    expect(screen.queryByText("B1–B2")).toBeNull();
  });

  it("renders YouTube-style episode cards on Mind Traps show page without CEFR badges", () => {
    const show = getPodcastShowById("mind-traps")!;
    const episodes = getPodcastEpisodesByShow("mind-traps");
    render(<PodcastShowClient show={show} episodes={episodes} />);

    const epCard = screen.getByTestId(
      "podcast-episode-row-why-your-memory-tricks-you"
    );
    expect(epCard.getAttribute("href")).toBe(
      "/podcasts/why-your-memory-tricks-you"
    );
    expect(epCard.textContent).toContain("Why Your Memory Tricks You");
    expect(epCard.textContent).toContain("27:50");
    expect(epCard.textContent).toContain("Enzo");

    const ep2Card = screen.getByTestId(
      "podcast-episode-row-the-mandela-effect"
    );
    expect(ep2Card.getAttribute("href")).toBe("/podcasts/the-mandela-effect");
    expect(ep2Card.textContent).toContain("The Mandela Effect");
    expect(ep2Card.textContent).toContain("9:45");
    expect(ep2Card.textContent).toContain("Enzo");
    expect(screen.queryByText("B1")).toBeNull();
    expect(screen.queryByText("B1–B2")).toBeNull();
  });

  it("renders YouTube-style Zodiac episode card on Cold Files show page without CEFR badges", () => {
    const show = getPodcastShowById("cold-files")!;
    const episodes = getPodcastEpisodesByShow("cold-files");
    render(<PodcastShowClient show={show} episodes={episodes} />);

    const epCard = screen.getByTestId(
      "podcast-episode-row-the-zodiac-cipher"
    );
    expect(epCard.getAttribute("href")).toBe("/podcasts/the-zodiac-cipher");
    expect(epCard.textContent).toContain("The Zodiac Cipher");
    expect(epCard.textContent).toContain("27:20");
    expect(epCard.textContent).toContain("Arthur");

    const ep2Card = screen.getByTestId(
      "podcast-episode-row-the-mystery-of-db-cooper"
    );
    expect(ep2Card.getAttribute("href")).toBe(
      "/podcasts/the-mystery-of-db-cooper"
    );
    expect(ep2Card.textContent).toContain("The Mystery of D.B. Cooper");
    expect(ep2Card.textContent).toContain("28:48");
    expect(ep2Card.textContent).toContain("Arthur");
    expect(screen.queryByText("B1")).toBeNull();
    expect(screen.queryByText("B1–B2")).toBeNull();
  });

  it("renders Coming Soon state when a show has no published episodes yet", () => {
    const show = getPodcastShowById("cold-files")!;
    render(<PodcastShowClient show={show} episodes={[]} />);

    const comingSoon = screen.getByTestId("podcast-coming-soon");
    expect(comingSoon.textContent).toContain("podcasts.comingSoon");
    expect(comingSoon.textContent).toContain("podcasts.comingSoonEmpty");
    const backLink = comingSoon.querySelector('a[href="/podcasts"]');
    expect(backLink).toBeTruthy();
  });

  it("points back link to the show page, shows narrator & show badges, hides CEFR, and lazy-loads script", async () => {
    const episode = PODCAST_EPISODES[0];
    render(<PodcastPlayerClient episode={episode} isGuest={true} />);

    const backLink = screen.getByLabelText("podcasts.backToPodcasts");
    expect(backLink.getAttribute("href")).toBe("/podcasts/shows/mind-traps");

    expect(screen.getByText(episode.titleEn)).toBeTruthy();
    expect(screen.getByText("Mind Traps")).toBeTruthy();
    expect(screen.getByTestId("podcast-narrator-pill").textContent).toContain(
      "Enzo"
    );
    expect(screen.getByTestId("podcast-accent-badge").textContent).toContain("US");
    expect(screen.queryByText("B1")).toBeNull();
    expect(screen.queryByText("B1–B2")).toBeNull();
    expect(screen.getByTestId("podcast-horizon-wave-mock")).toBeTruthy();

    const speedBtn = screen.getByTestId("podcast-speed-btn");
    expect(speedBtn.textContent).toBe("1X");
    fireEvent.click(speedBtn);
    expect(speedBtn.textContent).toBe("1.25X");

    // Transcript must NOT load before CC button is clicked
    expect(mockLoadTranscript).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("podcast-script-btn"));

    await waitFor(() => {
      expect(mockLoadTranscript).toHaveBeenCalledWith(episode.slug);
    });
    const cue1Text = await screen.findByTestId("podcast-cue-text-c1");
    expect(cue1Text.textContent).toBe("Picture a quiet courtroom in Burlington.");

    // First word starts highlighted at currentTimeSec = 0
    const activeWord = cue1Text.querySelector('[data-active-word="true"]');
    expect(activeWord?.textContent).toBe("Picture");

    // Clicking timestamp pill seeks without opening word lookup card
    fireEvent.click(screen.getByTestId("podcast-cue-seek-c2"));
    expect(screen.queryByTestId("podcast-word-lookup-sheet")).toBeNull();

    // Clicking a word opens the shared Word Lookup card sheet
    fireEvent.click(screen.getByRole("button", { name: "courtroom" }));
    const lookupSheet = await screen.findByTestId("podcast-word-lookup-sheet");
    expect(lookupSheet.textContent).toContain("courtroom");

    // Close lookup sheet, enable Smart Select, and select a multi-word phrase
    const closeLookupBtn = lookupSheet.querySelector('button[aria-label="common.cancel"]');
    expect(closeLookupBtn).toBeTruthy();
    fireEvent.click(closeLookupBtn!);

    fireEvent.click(screen.getByTestId("podcast-smart-select-btn"));
    fireEvent.click(screen.getByRole("button", { name: "quiet" }));
    fireEvent.click(screen.getByRole("button", { name: "Burlington" }));
    const phraseBar = await screen.findByTestId("podcast-phrase-bar");
    expect(phraseBar.textContent).toContain("quiet courtroom in Burlington");

    fireEvent.click(screen.getByTestId("podcast-translate-phrase-btn"));
    const phraseLookupSheet = await screen.findByTestId("podcast-word-lookup-sheet");
    expect(phraseLookupSheet.textContent).toContain("quiet courtroom in Burlington");
  });

  it("auto-pauses playback on word lookup and resumes when closing the word card", async () => {
    const onPauseAudio = vi.fn();
    const onResumeAudio = vi.fn();
    const onSeek = vi.fn();

    render(
      <PodcastScriptSheet
        open={true}
        onOpenChange={vi.fn()}
        slug="why-your-memory-tricks-you"
        episodeTitle="Why Your Memory Tricks You"
        currentTimeSec={1.0}
        isPlaying={true}
        isGuest={true}
        onSeek={onSeek}
        onPauseAudio={onPauseAudio}
        onResumeAudio={onResumeAudio}
      />
    );

    const cue1Text = await screen.findByTestId("podcast-cue-text-c1");
    expect(cue1Text.querySelector('[data-active-word="true"]')?.textContent).toBe("quiet");

    fireEvent.click(screen.getByRole("button", { name: "courtroom" }));
    expect(onPauseAudio).toHaveBeenCalledTimes(1);
    expect(onResumeAudio).not.toHaveBeenCalled();

    const lookupSheet = await screen.findByTestId("podcast-word-lookup-sheet");
    const closeLookupBtn = lookupSheet.querySelector('button[aria-label="common.cancel"]');
    expect(closeLookupBtn).toBeTruthy();
    fireEvent.click(closeLookupBtn!);

    await waitFor(() => {
      expect(onResumeAudio).toHaveBeenCalledTimes(1);
    });
  });

  it("toggles word-by-word highlight off/on and persists preference in localStorage", async () => {
    render(
      <PodcastScriptSheet
        open={true}
        onOpenChange={vi.fn()}
        slug="why-your-memory-tricks-you"
        episodeTitle="Why Your Memory Tricks You"
        currentTimeSec={1.0}
        isPlaying={false}
        isGuest={true}
        onSeek={vi.fn()}
      />
    );

    const cue1Text = await screen.findByTestId("podcast-cue-text-c1");
    const toggleBtn = screen.getByTestId("podcast-word-highlight-btn");

    expect(toggleBtn.getAttribute("aria-pressed")).toBe("true");
    expect(cue1Text.querySelector('[data-active-word="true"]')?.textContent).toBe("quiet");

    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute("aria-pressed")).toBe("false");
    expect(cue1Text.querySelector('[data-active-word="true"]')).toBeNull();
    expect(window.localStorage.getItem("chunkmaster_podcast_word_highlight")).toBe("false");

    fireEvent.click(toggleBtn);
    expect(toggleBtn.getAttribute("aria-pressed")).toBe("true");
    expect(cue1Text.querySelector('[data-active-word="true"]')?.textContent).toBe("quiet");
    expect(window.localStorage.getItem("chunkmaster_podcast_word_highlight")).toBe("true");
  });

  it("uses light-mode studio and script surfaces paired with dark obsidian overrides", async () => {
    const episode = PODCAST_EPISODES[0];
    render(<PodcastPlayerClient episode={episode} isGuest={true} />);

    const studio = screen.getByTestId("podcast-studio");
    expect(studio.className).toContain("via-white");
    expect(studio.className).toContain("dark:bg-[#050507]");
    expect(studio.className).toContain("dark:bg-none");

    const playBtn = screen.getByTestId("podcast-play-btn");
    expect(playBtn.className).toContain("from-blue-600");
    expect(playBtn.className).not.toContain("bg-foreground");

    fireEvent.click(screen.getByTestId("podcast-script-btn"));
    const scriptSheet = await screen.findByTestId("podcast-script-sheet");
    expect(scriptSheet.className).toContain("bg-white");
    expect(scriptSheet.className).toContain("dark:bg-[#0b0c10]");
  });
});
