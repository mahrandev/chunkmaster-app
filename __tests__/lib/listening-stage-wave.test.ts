import { describe, expect, it } from "vitest";
import {
  STAGE_IDLE_AMPLITUDE,
  STAGE_MIN_LIVE_AMPLITUDE,
  computeSyntheticStageAmplitude,
  resolveStageTargetAmplitude,
} from "@/lib/listening-stage-wave";

describe("listening stage wave amplitude", () => {
  it("uses measured analyser data when the AudioContext is running", () => {
    expect(
      resolveStageTargetAmplitude({
        isPlaying: true,
        analyserRunning: true,
        measuredAverage: 0.2,
        hasActiveSpeaker: true,
        phase: 1,
      })
    ).toBeCloseTo(0.33, 5);

    // Very quiet measured levels clamp to the minimum live amplitude
    expect(
      resolveStageTargetAmplitude({
        isPlaying: true,
        analyserRunning: true,
        measuredAverage: 0.02,
        hasActiveSpeaker: true,
        phase: 1,
      })
    ).toBe(STAGE_MIN_LIVE_AMPLITUDE);
  });

  it("falls back to a moving synthetic pulse when the analyser is suspended or silent", () => {
    const suspended = resolveStageTargetAmplitude({
      isPlaying: true,
      analyserRunning: false,
      measuredAverage: null,
      hasActiveSpeaker: true,
      phase: 0.5,
    });
    expect(suspended).toBeGreaterThan(0.2);

    const zeroData = resolveStageTargetAmplitude({
      isPlaying: true,
      analyserRunning: true,
      measuredAverage: 0,
      hasActiveSpeaker: true,
      phase: 0.5,
    });
    expect(zeroData).toBe(suspended);

    // Synthetic pulse actually changes over time (never a frozen flat line)
    const later = computeSyntheticStageAmplitude(2.5, true);
    expect(later).not.toBeCloseTo(computeSyntheticStageAmplitude(0.5, true), 3);
  });

  it("stays calm between speakers and idle while paused", () => {
    const gap = computeSyntheticStageAmplitude(1.2, false);
    expect(gap).toBeGreaterThanOrEqual(0.12);
    expect(gap).toBeLessThanOrEqual(0.22);

    expect(
      resolveStageTargetAmplitude({
        isPlaying: false,
        analyserRunning: false,
        measuredAverage: null,
        hasActiveSpeaker: true,
        phase: 1.2,
      })
    ).toBe(STAGE_IDLE_AMPLITUDE);
  });
});
