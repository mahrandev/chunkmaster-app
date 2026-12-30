import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  LISTENING_ATTEMPTED_STORAGE_KEY,
  accumulateListenedSeconds,
  canCompleteListeningTrack,
  findActiveListeningSegmentIndex,
  formatListeningTime,
  getAttemptedListeningTrackIds,
  hasAttemptedListeningTrack,
  hasReachedFirstListenThreshold,
  markListeningTrackAttempted,
} from "@/lib/listening-progress";

describe("listening-progress pure helpers", () => {
  describe("accumulateListenedSeconds", () => {
    it("adds elapsed seconds on normal forward ticks", () => {
      expect(accumulateListenedSeconds(10, 10, 11, 1)).toBe(11);
      expect(accumulateListenedSeconds(0, 0, 1.5, 1)).toBe(1.5);
    });

    it("scales the maximum allowed tick delta by playbackRate", () => {
      // 1.0x allows dt <= 2.5
      expect(accumulateListenedSeconds(5, 5, 7.5, 1)).toBe(7.5);
      expect(accumulateListenedSeconds(5, 5, 7.6, 1)).toBe(5);

      // 0.75x allows dt <= 1.875 and rejects 2.0 / 2.1
      expect(accumulateListenedSeconds(5, 5, 6.5, 0.75)).toBe(6.5);
      expect(accumulateListenedSeconds(5, 5, 6.875, 0.75)).toBe(6.875);
      expect(accumulateListenedSeconds(5, 5, 7.0, 0.75)).toBe(5);
      expect(accumulateListenedSeconds(5, 5, 7.1, 0.75)).toBe(5);
    });

    it("rejects forward scrubbing jumps and backward rewinds", () => {
      expect(accumulateListenedSeconds(2, 2, 40, 1)).toBe(2);
      expect(accumulateListenedSeconds(10, 12, 8, 1)).toBe(10);
      expect(accumulateListenedSeconds(10, 12, 12, 1)).toBe(10);
    });

    it("rejects negative timestamps, clamps negative prevListened, and blocks excessive playbackRate tampering", () => {
      expect(accumulateListenedSeconds(0, -5, -3, 1)).toBe(0);
      expect(accumulateListenedSeconds(4, -1, 1, 1)).toBe(4);
      expect(accumulateListenedSeconds(4, 2, -1, 1)).toBe(4);
      expect(accumulateListenedSeconds(-10, 1, 2, 1)).toBe(1);
      expect(accumulateListenedSeconds(0, 0, 50, 20)).toBe(0);
      expect(accumulateListenedSeconds(5, 5, 8, 2.5)).toBe(5);
      expect(accumulateListenedSeconds(5, 5, 6, 0)).toBe(5);
      expect(accumulateListenedSeconds(5, 5, 6, -1)).toBe(5);
    });

    it("ignores NaN and Infinity inputs safely and preserves prevListened", () => {
      expect(accumulateListenedSeconds(5, 5, Number.NaN, 1)).toBe(5);
      expect(accumulateListenedSeconds(5, Number.NaN, 6, 1)).toBe(5);
      expect(accumulateListenedSeconds(5, 5, Number.POSITIVE_INFINITY, 1)).toBe(5);
      expect(accumulateListenedSeconds(5, Number.NEGATIVE_INFINITY, 6, 1)).toBe(5);
      expect(accumulateListenedSeconds(5, 5, 6, Number.NaN)).toBe(5);
      expect(accumulateListenedSeconds(5, 5, 6, Number.POSITIVE_INFINITY)).toBe(5);
    });
  });

  describe("hasReachedFirstListenThreshold", () => {
    it("unlocks when listenedSeconds reaches 80% of durationSec even before audioEnded", () => {
      expect(hasReachedFirstListenThreshold(48, 60, false)).toBe(true);
      expect(hasReachedFirstListenThreshold(47, 60, false)).toBe(false);
    });

    it("rejects scrubbing straight to end and requires >= 50% listened when audioEnded is true", () => {
      expect(hasReachedFirstListenThreshold(0, 60, true)).toBe(false);
      expect(hasReachedFirstListenThreshold(29, 60, true)).toBe(false);
      expect(hasReachedFirstListenThreshold(30, 60, true)).toBe(true);
    });

    it("returns false when durationSec <= 0 or non-finite", () => {
      expect(hasReachedFirstListenThreshold(48, 0, true)).toBe(false);
      expect(hasReachedFirstListenThreshold(48, -15, false)).toBe(false);
      expect(hasReachedFirstListenThreshold(48, Number.NaN, true)).toBe(false);
    });
  });

  describe("canCompleteListeningTrack", () => {
    it("requires both completed first listen and quiz score >= 80", () => {
      expect(canCompleteListeningTrack(true, 80)).toBe(true);
      expect(canCompleteListeningTrack(true, 100)).toBe(true);
      expect(canCompleteListeningTrack(true, 79)).toBe(false);
      expect(canCompleteListeningTrack(false, 100)).toBe(false);
      expect(canCompleteListeningTrack(true, Number.NaN)).toBe(false);
      expect(canCompleteListeningTrack(true, Number.POSITIVE_INFINITY)).toBe(false);
    });
  });

  describe("findActiveListeningSegmentIndex & formatListeningTime", () => {
    const segments = [
      { startSec: 0, endSec: 4 },
      { startSec: 5, endSec: 9 },
    ];

    it("returns matching segment index, -1 on gaps, and -1 on negative or NaN time", () => {
      expect(findActiveListeningSegmentIndex(segments, 0)).toBe(0);
      expect(findActiveListeningSegmentIndex(segments, 2.5)).toBe(0);
      expect(findActiveListeningSegmentIndex(segments, 6.2)).toBe(1);
      expect(findActiveListeningSegmentIndex(segments, 4.5)).toBe(-1);
      expect(findActiveListeningSegmentIndex(segments, 10)).toBe(-1);
      expect(findActiveListeningSegmentIndex(segments, -1)).toBe(-1);
      expect(findActiveListeningSegmentIndex(segments, Number.NaN)).toBe(-1);
    });

    it("formats seconds as m:ss cleanly", () => {
      expect(formatListeningTime(65)).toBe("1:05");
      expect(formatListeningTime(0)).toBe("0:00");
      expect(formatListeningTime(9)).toBe("0:09");
      expect(formatListeningTime(-4)).toBe("0:00");
    });
  });

  describe("attempted listening track localStorage helpers", () => {
    const store = new Map<string, string>();

    beforeEach(() => {
      store.clear();
      vi.stubGlobal("window", {
        localStorage: {
          getItem: (k: string) => store.get(k) ?? null,
          setItem: (k: string, v: string) => {
            store.set(k, v);
          },
          removeItem: (k: string) => {
            store.delete(k);
          },
        },
      });
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("returns empty array when unset or malformed JSON, and persists deduplicated track IDs", () => {
      expect(getAttemptedListeningTrackIds()).toEqual([]);
      expect(hasAttemptedListeningTrack("a1-listening-01")).toBe(false);

      store.set(LISTENING_ATTEMPTED_STORAGE_KEY, "{bad-json");
      expect(getAttemptedListeningTrackIds()).toEqual([]);

      markListeningTrackAttempted("a1-listening-01");
      markListeningTrackAttempted("a1-listening-01");
      markListeningTrackAttempted("a2-listening-02");

      expect(getAttemptedListeningTrackIds()).toEqual([
        "a1-listening-01",
        "a2-listening-02",
      ]);
      expect(hasAttemptedListeningTrack("a1-listening-01")).toBe(true);
      expect(hasAttemptedListeningTrack("b1-listening-01")).toBe(false);
    });
  });
});
