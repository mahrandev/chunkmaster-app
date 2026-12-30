import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  PODCAST_EPISODES,
  PODCAST_SHOWS,
  getPodcastEpisodeBySlug,
  getPodcastEpisodesByShow,
  getPodcastShowById,
} from "@/data/podcasts";
import {
  findActivePodcastCueIndex,
  findActivePodcastWordIndex,
  formatFileSizeMb,
  formatPodcastClock,
  formatPodcastDurationMinutes,
  getPodcastAccentMeta,
  tokenizeDisplayWord,
  type PodcastTranscript,
} from "@/lib/podcast-loader";
import { lintPodcastTranscript } from "@/lib/podcast-transcript-audit";
import {
  getAllPodcastProgress,
  getPodcastProgress,
  savePodcastProgress,
} from "@/lib/podcast-progress";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe("podcast shows, catalog & transcripts", () => {
  it("keeps valid show metadata, narrators, and compact cover files", () => {
    expect(PODCAST_SHOWS.length).toBeGreaterThanOrEqual(2);
    const ids = new Set<string>();

    for (const show of PODCAST_SHOWS) {
      expect(ids.has(show.id)).toBe(false);
      ids.add(show.id);
      expect(getPodcastShowById(show.id)).toEqual(show);
      expect(show.narratorName.trim().length).toBeGreaterThan(0);

      const coverDiskPath = join(process.cwd(), "public", show.coverImage.slice(1));
      expect(existsSync(coverDiskPath), coverDiskPath).toBe(true);
      expect(statSync(coverDiskPath).size).toBeLessThan(350 * 1024);
    }

    expect(getPodcastShowById("mind-traps")?.narratorName).toBe("Enzo");
    expect(getPodcastShowById("cold-files")?.narratorName).toBe("Arthur");
    expect(getPodcastShowById("cold-files")?.accent).toBe("UK");
    expect(getPodcastEpisodesByShow("mind-traps").length).toBeGreaterThanOrEqual(2);
    expect(getPodcastEpisodesByShow("cold-files").length).toBeGreaterThanOrEqual(2);
    expect(
      getPodcastEpisodeBySlug("why-your-memory-tricks-you")?.coverImage
    ).toBe("/covers/podcasts/why-your-memory-tricks-you.jpg");
    expect(
      getPodcastEpisodeBySlug("why-your-memory-tricks-you")?.coverImage
    ).not.toBe(getPodcastShowById("mind-traps")?.coverImage);
    expect(
      getPodcastEpisodeBySlug("the-mandela-effect")?.coverImage
    ).toBe("/covers/podcasts/the-mandela-effect.jpg");
    expect(
      getPodcastEpisodeBySlug("the-mandela-effect")?.coverImage
    ).not.toBe(getPodcastShowById("mind-traps")?.coverImage);
    expect(
      getPodcastEpisodeBySlug("the-mandela-effect")?.coverImage
    ).not.toBe(getPodcastEpisodeBySlug("why-your-memory-tricks-you")?.coverImage);
    expect(
      getPodcastEpisodeBySlug("the-mystery-of-db-cooper")?.coverImage
    ).toBe("/covers/podcasts/the-mystery-of-db-cooper.jpg");
    expect(
      getPodcastEpisodeBySlug("the-mystery-of-db-cooper")?.coverImage
    ).not.toBe(getPodcastShowById("cold-files")?.coverImage);
    expect(
      getPodcastEpisodeBySlug("the-mystery-of-db-cooper")?.coverImage
    ).not.toBe(getPodcastEpisodeBySlug("the-zodiac-cipher")?.coverImage);
  });

  it("keeps valid metadata, local audio files under 9 MB, and monotonic transcripts", () => {
    expect(PODCAST_EPISODES.length).toBeGreaterThan(0);

    for (const ep of PODCAST_EPISODES) {
      expect(getPodcastEpisodeBySlug(ep.slug)).toEqual(ep);
      expect(getPodcastShowById(ep.showId)).toBeDefined();
      expect(ep.episodeNumber).toBeGreaterThanOrEqual(1);
      expect(ep.narratorName.trim().length).toBeGreaterThan(0);
      expect(ep.slug).toMatch(/^[a-z0-9-]+$/);
      expect(ep.durationSec).toBeGreaterThan(0);
      expect(ep.fileSizeBytes).toBeGreaterThan(0);

      if (ep.coverImage?.startsWith("/")) {
        const epCoverPath = join(process.cwd(), "public", ep.coverImage.slice(1));
        expect(existsSync(epCoverPath), epCoverPath).toBe(true);
      }

      if (ep.audioUrl.startsWith("/")) {
        const diskPath = join(process.cwd(), "public", ep.audioUrl.slice(1));
        expect(existsSync(diskPath), diskPath).toBe(true);
        const actualSize = statSync(diskPath).size;
        expect(actualSize).toBe(ep.fileSizeBytes);
        expect(actualSize).toBeLessThan(9 * 1024 * 1024);
      }

      const transcriptPath = join(
        process.cwd(),
        "src",
        "data",
        "podcast-transcripts",
        `${ep.slug}.json`
      );
      expect(existsSync(transcriptPath), transcriptPath).toBe(true);
      const transcript = JSON.parse(
        readFileSync(transcriptPath, "utf8")
      ) as PodcastTranscript;

      expect(transcript.slug).toBe(ep.slug);
      expect(transcript.cueCount).toBe(transcript.cues.length);
      expect(transcript.cues.length).toBeGreaterThan(10);

      let prevEnd = 0;
      for (const cue of transcript.cues) {
        expect(cue.text.trim().length).toBeGreaterThan(0);
        expect(cue.startSec).toBeGreaterThanOrEqual(prevEnd);
        expect(cue.endSec).toBeGreaterThan(cue.startSec);
        expect(cue.endSec).toBeLessThanOrEqual(transcript.durationSec);
        expect(cue.words?.length).toBe(cue.text.trim().split(/\s+/).length);
        prevEnd = cue.endSec;
      }

      const lintErrors = lintPodcastTranscript(transcript, {
        requireWords: true,
      }).filter((i) => i.severity === "error");
      expect(lintErrors, `${ep.slug}: ${JSON.stringify(lintErrors)}`).toEqual([]);
    }
  });

  it("formats clocks, minutes, sizes, and accent metadata", () => {
    expect(formatPodcastClock(2)).toBe("0:02");
    expect(formatPodcastClock(1670)).toBe("27:50");
    expect(formatPodcastClock(3665)).toBe("1:01:05");
    expect(formatPodcastDurationMinutes(1670, "en")).toBe("28 min");
    expect(formatPodcastDurationMinutes(1670, "ar")).toBe("28 د");
    expect(formatFileSizeMb(6949732)).toBe("6.6 MB");

    expect(getPodcastAccentMeta("US").flag).toBe("🇺🇸");
    expect(getPodcastAccentMeta("UK").shortEn).toBe("UK");
  });

  it("finds active cue index via binary search", () => {
    const cues = [
      { id: "c1", startSec: 2, endSec: 6, text: "One" },
      { id: "c2", startSec: 6, endSec: 12, text: "Two" },
      { id: "c3", startSec: 14, endSec: 20, text: "Three" },
    ];
    expect(findActivePodcastCueIndex([], 5)).toBe(-1);
    expect(findActivePodcastCueIndex(cues, 1)).toBe(-1);
    expect(findActivePodcastCueIndex(cues, 2)).toBe(0);
    expect(findActivePodcastCueIndex(cues, 8.5)).toBe(1);
    expect(findActivePodcastCueIndex(cues, 13)).toBe(1);
    expect(findActivePodcastCueIndex(cues, 19)).toBe(2);
    expect(findActivePodcastCueIndex(cues, 99)).toBe(2);
  });

  it("finds active word index via binary search and tokenizes punctuation cleanly", () => {
    const cue = {
      id: "c1",
      startSec: 1.0,
      endSec: 4.0,
      text: "Wait, don't move!",
      words: [
        ["Wait,", 1.0, 1.6] as const,
        ["don't", 1.7, 2.4] as const,
        ["move!", 2.5, 3.8] as const,
      ],
    };

    expect(findActivePodcastWordIndex(undefined, 1.5)).toBe(-1);
    expect(findActivePodcastWordIndex(cue, 0.5)).toBe(-1);
    expect(findActivePodcastWordIndex(cue, 1.0)).toBe(0);
    expect(findActivePodcastWordIndex(cue, 1.68)).toBe(1);
    expect(findActivePodcastWordIndex(cue, 2.6)).toBe(2);
    expect(findActivePodcastWordIndex(cue, 5.0)).toBe(-1);

    expect(tokenizeDisplayWord("\"Wait,\"")).toEqual({
      prefix: "\"",
      core: "Wait",
      suffix: ",\"",
    });
    expect(tokenizeDisplayWord("Mandela's")).toEqual({
      prefix: "",
      core: "Mandela's",
      suffix: "",
    });
    expect(tokenizeDisplayWord("...")).toEqual({
      prefix: "...",
      core: "",
      suffix: "",
    });
  });
});

describe("podcast playback progress", () => {
  const memoryStorage = createMemoryStorage();

  beforeEach(() => {
    memoryStorage.clear();
    vi.stubGlobal("window", { localStorage: memoryStorage });
  });

  it("saves resume cursor, marks completion at 85%, and resets cursor at >= 97%", () => {
    const slug = "why-your-memory-tricks-you";
    const mid = savePodcastProgress(slug, 600, 1000, "2026-12-25T00:00:00.000Z");
    expect(mid?.currentTimeSec).toBe(600);
    expect(mid?.maxPercent).toBe(60);
    expect(mid?.completedAt).toBeUndefined();

    const done = savePodcastProgress(slug, 860, 1000, "2026-12-25T01:00:00.000Z");
    expect(done?.maxPercent).toBe(86);
    expect(done?.completedAt).toBe("2026-12-25T01:00:00.000Z");
    expect(done?.currentTimeSec).toBe(860);

    const finished = savePodcastProgress(slug, 980, 1000, "2026-12-25T02:00:00.000Z");
    expect(finished?.maxPercent).toBe(98);
    expect(finished?.currentTimeSec).toBe(0);
    expect(finished?.completedAt).toBe("2026-12-25T01:00:00.000Z");

    expect(getPodcastProgress(slug)?.maxPercent).toBe(98);
    expect(Object.keys(getAllPodcastProgress())).toEqual([slug]);
  });
});
