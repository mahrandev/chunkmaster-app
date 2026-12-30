import { describe, expect, it } from "vitest";
import { findShadowingClip, SHADOWING_CLIPS } from "@/data/shadowing-clips";
import {
  accumulateShadowingWatchTime,
  clampClipTime,
  clampFirstWatchSeekTarget,
  computeMaxWatchedTime,
  extractCueRangeText,
  findActiveCueIndex,
  formatClipSeconds,
  isShadowingCompletionEligible,
  tokenizeCueWithChunks,
} from "@/lib/shadowing-utils";

describe("shadowing-utils", () => {
  it("finds active cue index for timestamps inside cue bounds and -1 in silent gaps", () => {
    const clip = findShadowingClip("sintel_gatekeepers")!;
    expect(findActiveCueIndex(clip.cues, 127.5)).toBe(0);
    expect(findActiveCueIndex(clip.cues, 130.0)).toBe(1);
    expect(findActiveCueIndex(clip.cues, 134.2)).toBe(-1); // silent gap between cue 2 & 3
    expect(findActiveCueIndex(clip.cues, Number.NaN)).toBe(-1);
  });

  it("clamps timestamps cleanly within clip start/end bounds", () => {
    expect(clampClipTime(100, 127, 157)).toBe(127);
    expect(clampClipTime(180, 127, 157)).toBe(157);
    expect(clampClipTime(140, 127, 157)).toBe(140);
    expect(clampClipTime(Number.NaN, 127, 157)).toBe(127);
  });

  it("formats elapsed clip seconds as m:ss", () => {
    expect(formatClipSeconds(-5)).toBe("0:00");
    expect(formatClipSeconds(0)).toBe("0:00");
    expect(formatClipSeconds(7.9)).toBe("0:07");
    expect(formatClipSeconds(30)).toBe("0:30");
    expect(formatClipSeconds(75)).toBe("1:15");
  });

  it("tokenizes English cues prioritizing multi-word key chunks and preserving punctuation", () => {
    const clip = findShadowingClip("sintel_gatekeepers")!;
    const cue = clip.cues[1]; // "What brings you to the land of the gatekeepers?"
    const tokens = tokenizeCueWithChunks(cue.en, cue.keyChunks);

    expect(tokens.map((t) => t.text).join("")).toBe(cue.en);

    const chunkToken = tokens.find((t) => t.chunk?.chunk === "What brings you");
    expect(chunkToken).toBeDefined();
    expect(chunkToken?.isWord).toBe(true);

    const gatekeeperToken = tokens.find((t) => t.chunk?.chunk === "gatekeepers");
    expect(gatekeeperToken).toBeDefined();

    const plainWord = tokens.find((t) => t.text === "land");
    expect(plainWord?.isWord).toBe(true);
    expect(plainWord?.chunk).toBeUndefined();
  });

  it("extracts single words and arbitrary multi-word phrases cleanly", () => {
    const clip = findShadowingClip("finding_nemo_keep_swimming");
    expect(clip).not.toBeNull();
    const doryCue = clip!.cues.find((c) => c.id === "nemo_4")!;
    const tokens = tokenizeCueWithChunks(doryCue.en, doryCue.keyChunks);

    // Key chunk token at index 0 captures the full "Just keep swimming" chunk
    expect(extractCueRangeText(tokens, 0, 0)).toBe("Just keep swimming");

    // Plain tokens test single-word, forward range, and reverse range selection
    const plainTokens = tokenizeCueWithChunks("Just keep swimming!", []);
    expect(extractCueRangeText(plainTokens, 0, 0)).toBe("Just");
    expect(extractCueRangeText(plainTokens, 0, 4)).toBe("Just keep swimming");
    expect(extractCueRangeText(plainTokens, 4, 0)).toBe("Just keep swimming");
    expect(extractCueRangeText(plainTokens, 2, 4)).toBe("keep swimming");

    // Out of bounds gracefully returns empty string
    expect(extractCueRangeText([], 0, 2)).toBe("");
    expect(extractCueRangeText(plainTokens, -5, -1)).toBe("");
  });

  it("validates 60+ clips across A1–B2 with 14+ A1, 16+ A2, 17+ B1, and 13+ B2 scenes, unique IDs and YouTube sources, valid ordered cues, and matching keyChunks", () => {
    expect(SHADOWING_CLIPS.length).toBeGreaterThanOrEqual(60);
    expect(SHADOWING_CLIPS.filter((c) => c.difficulty === "A1").length).toBeGreaterThanOrEqual(14);
    expect(SHADOWING_CLIPS.filter((c) => c.difficulty === "A2").length).toBeGreaterThanOrEqual(16);
    expect(SHADOWING_CLIPS.filter((c) => c.difficulty === "B1").length).toBeGreaterThanOrEqual(17);
    expect(SHADOWING_CLIPS.filter((c) => c.difficulty === "B2").length).toBeGreaterThanOrEqual(13);

    const levels = new Set(SHADOWING_CLIPS.map((c) => c.difficulty));
    expect(levels).toEqual(new Set(["A1", "A2", "B1", "B2"]));

    const seenIds = new Set<string>();
    const seenVideoIds = new Set<string>();

    for (const clip of SHADOWING_CLIPS) {
      expect(seenIds.has(clip.id)).toBe(false);
      seenIds.add(clip.id);

      if (clip.source.type === "youtube") {
        expect(seenVideoIds.has(clip.source.videoId)).toBe(false);
        seenVideoIds.add(clip.source.videoId);
      }

      const startBound = clip.source.startSeconds ?? 0;
      const endBound =
        clip.source.type === "youtube"
          ? clip.source.endSeconds
          : clip.source.endSeconds ?? Infinity;

      expect(clip.cues.length).toBeGreaterThan(0);
      let prevEnd = startBound;

      for (const cue of clip.cues) {
        expect(cue.start).toBeLessThan(cue.end);
        expect(cue.start).toBeGreaterThanOrEqual(startBound);
        expect(cue.end).toBeLessThanOrEqual(endBound);
        expect(cue.start).toBeGreaterThanOrEqual(prevEnd);
        expect(cue.en.trim().length).toBeGreaterThan(0);
        expect(cue.ar.trim().length).toBeGreaterThan(0);

        if (cue.keyChunks) {
          const lowerEn = cue.en.toLowerCase();
          const tokens = tokenizeCueWithChunks(cue.en, cue.keyChunks);
          for (const kc of cue.keyChunks) {
            expect(lowerEn.includes(kc.chunk.toLowerCase())).toBe(true);
            expect(tokens.some((t) => t.chunk?.chunk === kc.chunk)).toBe(true);
          }
        }

        prevEnd = cue.end;
      }
    }

    const poohCorner = findShadowingClip("pooh_piglet_corner_a1")!;
    expect(poohCorner.cues.find((c) => c.id === "ppc_2")?.ar).not.toContain("فكرت فيها به");
    expect(poohCorner.cues.length).toBeGreaterThanOrEqual(8);

    const poohTracks = findShadowingClip("pooh_tracking_snow_tracks_a1")!;
    expect(poohTracks.cues.length).toBeGreaterThanOrEqual(14);
    expect(poohTracks.cues.every((c) => !c.speaker?.includes("&"))).toBe(true);
    expect(poohTracks.cues.some((c) => c.en.includes("Now what a mysterious thing"))).toBe(false);
    expect(poohTracks.cues.some((c) => c.en === "Now what?")).toBe(true);
    expect(poohTracks.cues.some((c) => c.en.includes("answer yourself"))).toBe(true);

    const poohBorrow = findShadowingClip("pooh_borrowing_honey_a1")!;
    expect(poohBorrow.cues.find((c) => c.id === "bhr_2a")?.speaker).toBe("Pooh");
    expect(poohBorrow.cues.find((c) => c.id === "bhr_4b")?.en).toBe("Where?");
  });

  it("accumulates genuine shadowing watch time and blocks forward scrubbing/tampered speeds", () => {
    expect(accumulateShadowingWatchTime(2, 10, 11.5, 1)).toBeCloseTo(3.5);
    // Rewind does not decrease or increase watched time
    expect(accumulateShadowingWatchTime(3.5, 11.5, 5, 1)).toBeCloseTo(3.5);
    // Scrub jump > 2.5 * playbackRate is ignored
    expect(accumulateShadowingWatchTime(3.5, 5, 25, 1)).toBeCloseTo(3.5);
    // Tampered playbackRate > 1.5 is ignored
    expect(accumulateShadowingWatchTime(3.5, 10, 11, 2)).toBeCloseTo(3.5);
    // Invalid inputs preserve previous watched time
    expect(accumulateShadowingWatchTime(3.5, -1, 2, 1)).toBeCloseTo(3.5);
    expect(accumulateShadowingWatchTime(3.5, 1, Number.NaN, 1)).toBeCloseTo(3.5);
  });

  it("advances maxWatchedTime monotonically on genuine playback and clamps first-watch seeks", () => {
    // Genuine playback advances frontier from 127 -> 131
    let maxWatched = computeMaxWatchedTime(127, 127, 129, 127, 157, 1);
    expect(maxWatched).toBe(129);
    maxWatched = computeMaxWatchedTime(maxWatched, 129, 131, 127, 157, 1);
    expect(maxWatched).toBe(131);

    // Scrub jump ahead to 155 does NOT advance maxWatched
    expect(computeMaxWatchedTime(maxWatched, 131, 155, 127, 157, 1)).toBe(131);
    // Rewind to 128 keeps maxWatched at 131
    expect(computeMaxWatchedTime(maxWatched, 131, 128, 127, 157, 1)).toBe(131);

    // First-watch seek clamping allows rewind (128) and blocks forward jump (145 -> clamped to 131)
    expect(clampFirstWatchSeekTarget(128, 127, 157, 131, false)).toBe(128);
    expect(clampFirstWatchSeekTarget(145, 127, 157, 131, false)).toBe(131);
    // Once first watch is unlocked, forward seeking up to clipEnd is allowed
    expect(clampFirstWatchSeekTarget(145, 127, 157, 131, true)).toBe(145);
  });

  it("rejects scrub-to-end shadowing completion without genuine watch coverage", () => {
    expect(isShadowingCompletionEligible(0, 5, true, 0, 30)).toBe(false);
    expect(isShadowingCompletionEligible(1, 5, true, 4, 30)).toBe(false);
    expect(isShadowingCompletionEligible(4, 5, true, 23, 30)).toBe(true);
    expect(isShadowingCompletionEligible(5, 5, false, 25, 30)).toBe(true);
    expect(isShadowingCompletionEligible(3, 5, false, 25, 30)).toBe(false);
  });
});
