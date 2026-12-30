/**
 * Pure amplitude helpers for the Listening Live Speaker Stage horizon wave.
 *
 * The stage relies on a Web Audio `AnalyserNode` when available, but mobile
 * browsers (notably iOS Safari) can keep the `AudioContext` suspended when it
 * was not created inside a user gesture, or return all-zero frequency data.
 * In those cases we fall back to a visible synthetic voice pulse tied to the
 * active speaker segment so the wave never collapses into a flat line.
 */

export const STAGE_IDLE_AMPLITUDE = 0.05;
export const STAGE_MIN_LIVE_AMPLITUDE = 0.16;
export const STAGE_SILENCE_THRESHOLD = 0.01;

/**
 * Synthetic amplitude used when real frequency data is unavailable:
 * - while a speaker is active: lively, pulse-like movement
 * - between segments / gaps: calm, low movement
 */
export function computeSyntheticStageAmplitude(
  phase: number,
  hasActiveSpeaker: boolean
): number {
  if (hasActiveSpeaker) {
    const pulse =
      0.42 +
      0.22 * Math.abs(Math.sin(phase * 1.35)) +
      0.1 * Math.sin(phase * 2.4);
    return Math.max(0.2, Math.min(1, pulse));
  }
  const calm = 0.15 + 0.04 * Math.sin(phase * 0.8);
  return Math.max(0.12, Math.min(0.22, calm));
}

export interface StageTargetAmplitudeInput {
  isPlaying: boolean;
  analyserRunning: boolean;
  /** Normalized (0..1) average of the low frequency bins, or null if unread. */
  measuredAverage: number | null;
  hasActiveSpeaker: boolean;
  phase: number;
}

export function resolveStageTargetAmplitude({
  isPlaying,
  analyserRunning,
  measuredAverage,
  hasActiveSpeaker,
  phase,
}: StageTargetAmplitudeInput): number {
  if (!isPlaying) return STAGE_IDLE_AMPLITUDE;

  if (
    analyserRunning &&
    measuredAverage != null &&
    measuredAverage > STAGE_SILENCE_THRESHOLD
  ) {
    return Math.max(
      STAGE_MIN_LIVE_AMPLITUDE,
      Math.min(1, measuredAverage * 1.65)
    );
  }

  return computeSyntheticStageAmplitude(phase, hasActiveSpeaker);
}
