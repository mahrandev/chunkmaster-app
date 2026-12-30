import fs from "node:fs";
import path from "node:path";
import { SHADOWING_CLIPS, type ShadowingClip } from "../src/data/shadowing-clips";
import { validateShadowingClip } from "../src/lib/shadowing-quality";
import {
  alignCuesToTimedWords,
  computeClipSyncHash,
  fetchYouTubeClipCaptions,
  type ClipAlignmentSummary,
  type TimedWord,
  type YouTubeCaptionTrackData,
} from "../src/lib/shadowing-sync-audit";

const MANIFEST_PATH = path.resolve(
  process.cwd(),
  "scripts/shadowing-sync-manifest.json"
);
const TRANSCRIPTS_DIR = path.resolve(
  process.cwd(),
  ".cache/shadowing-audio/transcripts"
);

interface CachedGroundTruthWord {
  text: string;
  punctuated?: string;
  norm: string;
  start: number;
  end: number;
  confidence?: number;
  speaker?: number;
}

interface CachedGroundTruthUtterance {
  start: number;
  end: number;
  speaker: number;
  transcript: string;
}

interface CachedGroundTruthTranscript {
  clipId: string;
  videoId: string;
  provider: "deepgram-nova-3";
  extractStart: number;
  extractEnd: number;
  clipStart: number;
  clipEnd: number;
  transcribedAt: string;
  words: CachedGroundTruthWord[];
  utterances: CachedGroundTruthUtterance[];
}

interface AuditThresholds {
  minWordCoverage: number;
  minSourceWordRecall: number;
  minMatchedCueRatio: number;
  maxMedianStartDriftSec: number;
  maxWorstStartDriftSec: number;
  maxMedianEndDriftSec: number;
  maxWorstEndDriftSec: number;
  maxInternalPauseSec: number;
  maxTrailingSilenceSec: number;
  minFirstWordLeadInSec: number;
  maxLastWordOverhangSec: number;
}

const DEEPGRAM_THRESHOLDS: AuditThresholds = {
  minWordCoverage: 0.85,
  minSourceWordRecall: 0.9,
  minMatchedCueRatio: 0.85,
  maxMedianStartDriftSec: 0.35,
  maxWorstStartDriftSec: 0.65,
  maxMedianEndDriftSec: 0.45,
  maxWorstEndDriftSec: 0.85,
  maxInternalPauseSec: 0.75,
  maxTrailingSilenceSec: 0.75,
  minFirstWordLeadInSec: 0.25,
  maxLastWordOverhangSec: 0.15,
};

const YOUTUBE_FALLBACK_THRESHOLDS: AuditThresholds = {
  minWordCoverage: 0.75,
  minSourceWordRecall: 0.85,
  minMatchedCueRatio: 0.75,
  maxMedianStartDriftSec: 0.45,
  maxWorstStartDriftSec: 0.9,
  maxMedianEndDriftSec: 0.6,
  maxWorstEndDriftSec: 1.1,
  maxInternalPauseSec: 0.75,
  maxTrailingSilenceSec: 0.75,
  minFirstWordLeadInSec: 0.25,
  maxLastWordOverhangSec: 0.15,
};

export interface SyncManifestEntry {
  syncHash: string;
  auditSource: "deepgram-nova-3" | "deepgram+youtube" | "manual" | "asr";
  captionKind: "manual" | "asr" | null;
  wordCoverage: number;
  sourceWordRecall: number;
  matchedCueRatio: number;
  medianStartDriftSec: number | null;
  maxStartDriftSec: number | null;
  medianEndDriftSec: number | null;
  maxEndDriftSec: number | null;
  maxInternalPauseSec: number;
  maxTrailingSilenceSec: number;
  verifiedAt: string;
}

type SyncManifest = Record<string, SyncManifestEntry>;

function parseArgs(argv: string[]) {
  let clipFilter: Set<string> | null = null;
  let dumpId: string | null = null;
  let strict = false;
  let writeManifest = false;
  let requireGroundTruth = false;
  let ytOnly = false;
  let showDetails = false;

  for (const arg of argv) {
    if (arg.startsWith("--clip=")) {
      clipFilter = new Set(
        arg
          .slice("--clip=".length)
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      );
    } else if (arg.startsWith("--dump=")) {
      dumpId = arg.slice("--dump=".length).trim();
    } else if (arg === "--strict") {
      strict = true;
    } else if (arg === "--write-manifest") {
      writeManifest = true;
    } else if (arg === "--ground-truth") {
      requireGroundTruth = true;
    } else if (arg === "--yt-only") {
      ytOnly = true;
    } else if (arg === "--details") {
      showDetails = true;
    }
  }

  return {
    clipFilter,
    dumpId,
    strict,
    writeManifest,
    requireGroundTruth,
    ytOnly,
    showDetails,
  };
}

function readCachedGroundTruth(
  clip: ShadowingClip
): CachedGroundTruthTranscript | null {
  if (clip.source.type !== "youtube") return null;
  const filePath = path.join(TRANSCRIPTS_DIR, `${clip.id}.json`);
  if (!fs.existsSync(filePath)) return null;
  try {
    const parsed = JSON.parse(
      fs.readFileSync(filePath, "utf8")
    ) as CachedGroundTruthTranscript;
    if (parsed.videoId !== clip.source.videoId) return null;
    if (!Array.isArray(parsed.words)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function readExistingManifest(): SyncManifest {
  if (!fs.existsSync(MANIFEST_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) as SyncManifest;
  } catch {
    return {};
  }
}

function writeSortedManifest(manifest: SyncManifest) {
  const sorted: SyncManifest = {};
  for (const key of Object.keys(manifest).sort()) {
    sorted[key] = manifest[key];
  }
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(sorted, null, 2) + "\n", "utf8");
}

function toTimedWords(gt: CachedGroundTruthTranscript): TimedWord[] {
  return gt.words.map((w) => ({
    text: w.punctuated ?? w.text,
    norm: w.norm,
    start: w.start,
    end: w.end,
    confidence: w.confidence,
    speaker: w.speaker,
  }));
}

function printTrackDump(
  label: string,
  track: YouTubeCaptionTrackData | null,
  startBound: number,
  endBound: number
) {
  if (!track) {
    console.log(`\n--- ${label}: NONE ---`);
    return;
  }
  console.log(`\n--- ${label} (${track.languageCode}, ${track.kind}) ---`);
  const winEvents = track.parsed.events.filter(
    (e) => e.end >= startBound - 2 && e.start <= endBound + 2
  );
  for (const ev of winEvents) {
    console.log(
      `  [${ev.start.toFixed(2)} -> ${ev.end.toFixed(2)}] ${ev.text}`
    );
    if (track.kind === "asr" && ev.words.length > 0) {
      const compact = ev.words
        .map((w) => `${w.text}@${w.start.toFixed(2)}`)
        .join(" ");
      console.log(`     words: ${compact}`);
    }
  }
}

async function dumpClip(clipId: string) {
  const clip = SHADOWING_CLIPS.find((c) => c.id === clipId);
  if (!clip) {
    console.error(`Clip not found: ${clipId}`);
    process.exit(1);
  }
  if (clip.source.type !== "youtube") {
    console.error(`Clip is not YouTube: ${clipId}`);
    process.exit(1);
  }

  const start = clip.source.startSeconds;
  const end = clip.source.endSeconds;
  console.log(
    `=== DUMP: ${clip.id} (${clip.difficulty}) | videoId=${clip.source.videoId} | window=${start}..${end} (${end - start}s) ===`
  );

  const gt = readCachedGroundTruth(clip);
  if (gt) {
    console.log(`\n--- DEEPGRAM NOVA-3 GROUND TRUTH (${gt.transcribedAt}) ---`);
    for (const u of gt.utterances) {
      console.log(
        `  [S${u.speaker}] [${u.start.toFixed(2)} -> ${u.end.toFixed(2)}] ${u.transcript}`
      );
    }
    console.log("\n  Word timestamps:");
    const compact = gt.words
      .map(
        (w) =>
          `${w.punctuated ?? w.text}[S${w.speaker ?? 0}]@${w.start.toFixed(2)}-${w.end.toFixed(2)}`
      )
      .join(" ");
    console.log(`  ${compact}`);
  } else {
    console.log("\n--- DEEPGRAM NOVA-3 GROUND TRUTH: NOT CACHED ---");
  }

  const yt = await fetchYouTubeClipCaptions(clip.source.videoId);
  console.log(
    `\nPlayability: ${yt.playabilityStatus} | Embed: ${yt.playableInEmbed} | YT Chosen: ${yt.chosenKind ?? "NONE"}`
  );
  printTrackDump("MANUAL CAPTIONS", yt.manual, start, end);
  printTrackDump("ASR WORD-LEVEL CAPTIONS", yt.asr, start, end);

  console.log("\n--- CURRENT CUES ---");
  for (const cue of clip.cues) {
    const dur = +(cue.end - cue.start).toFixed(2);
    const words = cue.en.trim().split(/\s+/).length;
    console.log(
      `  ${cue.id.padEnd(16)} [${cue.start.toFixed(2)} -> ${cue.end.toFixed(2)}] (${dur}s, ${words}w) ${cue.speaker ?? "?"}: ${cue.en}`
    );
  }

  if (gt) {
    const align = alignCuesToTimedWords(clip.cues, toTimedWords(gt), start, end);
    console.log(
      `\n--- ALIGNMENT vs DEEPGRAM: cov=${(align.wordCoverage * 100).toFixed(0)}% | rec=${(align.sourceWordRecall * 100).toFixed(0)}% | medStart=${align.medianStartDriftSec}s | maxStart=${align.maxStartDriftSec}s | medEnd=${align.medianEndDriftSec}s | maxEnd=${align.maxEndDriftSec}s | maxPause=${align.maxInternalPauseSec}s | maxTrail=${align.maxTrailingSilenceSec}s ---`
    );
    for (const c of align.cues) {
      console.log(
        `  ${c.cueId.padEnd(16)} cov:${(c.coverage * 100).toFixed(0).padStart(3)}% | dg:[${c.ytStart ?? "?"}->${c.ytEnd ?? "?"}] | dStart:${c.startDriftSec ?? "?"}s | dEnd:${c.endDriftSec ?? "?"}s | pause:${c.maxInternalPauseSec}s | trail:${c.trailingSilenceSec ?? "?"}s`
      );
    }
    if (align.uncoveredSpans.length > 0) {
      console.log("\n  Uncovered spans:");
      for (const sp of align.uncoveredSpans) {
        console.log(
          `    [${sp.position.toUpperCase()}] [${sp.start.toFixed(2)} -> ${sp.end.toFixed(2)}] (${sp.wordCount}w): "${sp.text}"`
        );
      }
    }
  }

  const quality = validateShadowingClip(clip);
  if (quality.errors.length > 0) {
    console.log("\n--- OFFLINE QUALITY ERRORS ---");
    for (const err of quality.errors) console.log(`  x ${err}`);
  }
}

function pickBestYouTubeAlignment(
  clip: ShadowingClip,
  manual: YouTubeCaptionTrackData | null,
  asr: YouTubeCaptionTrackData | null
): { kind: "manual" | "asr"; alignment: ClipAlignmentSummary } | null {
  if (clip.source.type !== "youtube") return null;
  const start = clip.source.startSeconds;
  const end = clip.source.endSeconds;

  const manualAlign = manual
    ? alignCuesToTimedWords(clip.cues, manual.parsed.words, start, end)
    : null;
  const asrAlign = asr
    ? alignCuesToTimedWords(clip.cues, asr.parsed.words, start, end)
    : null;

  if (manualAlign && asrAlign) {
    const mMed = manualAlign.medianStartDriftSec ?? 99;
    const aMed = asrAlign.medianStartDriftSec ?? 99;
    const mMax = manualAlign.maxStartDriftSec ?? 99;
    const aMax = asrAlign.maxStartDriftSec ?? 99;
    if (
      (aMed + 0.15 < mMed && asrAlign.wordCoverage >= 0.7) ||
      (aMax + 0.5 < mMax && asrAlign.wordCoverage >= 0.7) ||
      (manualAlign.wordCoverage < 0.75 &&
        asrAlign.wordCoverage > manualAlign.wordCoverage + 0.1)
    ) {
      return { kind: "asr", alignment: asrAlign };
    }
    return { kind: "manual", alignment: manualAlign };
  }

  if (manualAlign) return { kind: "manual", alignment: manualAlign };
  if (asrAlign) return { kind: "asr", alignment: asrAlign };
  return null;
}

function evaluateAlignmentErrors(
  clip: ShadowingClip,
  alignment: ClipAlignmentSummary,
  thresholds: AuditThresholds,
  sourceLabel: string
): string[] {
  if (clip.source.type !== "youtube") return [];
  const syncErrors: string[] = [];

  if (alignment.wordCoverage < thresholds.minWordCoverage) {
    syncErrors.push(
      `Low word coverage ${(alignment.wordCoverage * 100).toFixed(0)}% < ${(thresholds.minWordCoverage * 100).toFixed(0)}% (${sourceLabel})`
    );
  }
  if (alignment.sourceWordRecall < thresholds.minSourceWordRecall) {
    syncErrors.push(
      `Low source word recall ${(alignment.sourceWordRecall * 100).toFixed(0)}% < ${(thresholds.minSourceWordRecall * 100).toFixed(0)}% (${sourceLabel})`
    );
  }
  if (alignment.matchedCueRatio < thresholds.minMatchedCueRatio) {
    syncErrors.push(
      `Low matched cue ratio ${(alignment.matchedCueRatio * 100).toFixed(0)}% < ${(thresholds.minMatchedCueRatio * 100).toFixed(0)}% (${sourceLabel})`
    );
  }
  if (
    alignment.medianStartDriftSec === null ||
    alignment.medianStartDriftSec > thresholds.maxMedianStartDriftSec
  ) {
    syncErrors.push(
      `Median start drift ${alignment.medianStartDriftSec ?? "N/A"}s > ${thresholds.maxMedianStartDriftSec}s`
    );
  }
  if (
    alignment.maxStartDriftSec === null ||
    alignment.maxStartDriftSec > thresholds.maxWorstStartDriftSec
  ) {
    const worstInfo = alignment.worstCue
      ? ` (${alignment.worstCue.cueId}: ${alignment.worstCue.startDriftSec}s)`
      : "";
    syncErrors.push(
      `Max start drift ${alignment.maxStartDriftSec ?? "N/A"}s > ${thresholds.maxWorstStartDriftSec}s${worstInfo}`
    );
  }
  if (
    alignment.medianEndDriftSec === null ||
    alignment.medianEndDriftSec > thresholds.maxMedianEndDriftSec
  ) {
    syncErrors.push(
      `Median end drift ${alignment.medianEndDriftSec ?? "N/A"}s > ${thresholds.maxMedianEndDriftSec}s`
    );
  }
  if (
    alignment.maxEndDriftSec === null ||
    alignment.maxEndDriftSec > thresholds.maxWorstEndDriftSec
  ) {
    const worstEnd = alignment.cues
      .filter((c) => c.coverage >= 0.45 && c.endDriftSec !== null)
      .sort(
        (a, b) =>
          Math.abs(b.endDriftSec ?? 0) - Math.abs(a.endDriftSec ?? 0)
      )[0];
    const info = worstEnd
      ? ` (${worstEnd.cueId}: ${worstEnd.endDriftSec}s)`
      : "";
    syncErrors.push(
      `Max end drift ${alignment.maxEndDriftSec ?? "N/A"}s > ${thresholds.maxWorstEndDriftSec}s${info}`
    );
  }
  if (alignment.maxInternalPauseSec > thresholds.maxInternalPauseSec) {
    syncErrors.push(
      `Internal pause ${alignment.maxInternalPauseSec.toFixed(2)}s > ${thresholds.maxInternalPauseSec}s (${alignment.worstPauseCueId ?? "?"})`
    );
  }
  if (alignment.maxTrailingSilenceSec > thresholds.maxTrailingSilenceSec) {
    syncErrors.push(
      `Trailing silence ${alignment.maxTrailingSilenceSec.toFixed(2)}s > ${thresholds.maxTrailingSilenceSec}s (${alignment.worstTrailingCueId ?? "?"})`
    );
  }

  for (const sp of alignment.uncoveredSpans) {
    const dur = sp.end - sp.start;
    if (sp.wordCount >= 3 || (sp.wordCount >= 2 && dur >= 0.8)) {
      syncErrors.push(
        `Uncovered ${sp.position} speech [${sp.start.toFixed(2)}->${sp.end.toFixed(2)}] (${sp.wordCount}w): "${sp.text}"`
      );
    }
  }

  if (
    clip.source.startSeconds > 0 &&
    alignment.cues[0]?.ytStart !== null &&
    alignment.cues[0]?.ytStart !== undefined &&
    alignment.cues[0].ytStart <
      clip.source.startSeconds + thresholds.minFirstWordLeadInSec
  ) {
    syncErrors.push(
      `First word starts at ${alignment.cues[0].ytStart}s < clip start + ${thresholds.minFirstWordLeadInSec}s (${(clip.source.startSeconds + thresholds.minFirstWordLeadInSec).toFixed(2)}s) — risk of first-word cutoff`
    );
  }

  const lastCueAlign = alignment.cues[alignment.cues.length - 1];
  if (
    lastCueAlign?.ytEnd !== null &&
    lastCueAlign?.ytEnd !== undefined &&
    lastCueAlign.ytEnd > clip.source.endSeconds + thresholds.maxLastWordOverhangSec
  ) {
    syncErrors.push(
      `Last word ends at ${lastCueAlign.ytEnd}s > clip end + ${thresholds.maxLastWordOverhangSec}s (${(clip.source.endSeconds + thresholds.maxLastWordOverhangSec).toFixed(2)}s) — risk of mid-word cutoff`
    );
  }

  return syncErrors;
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return round3(sorted[mid]);
  return round3((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Dual-source corroboration: when Deepgram mishears a proper noun, decimal, or
 * misses a whispered line that YouTube captions already align tightly to an
 * existing cue, accept YouTube's alignment for that cue/covered span without
 * suppressing genuinely unsubtitled speech.
 */
function corroborateWithYouTube(
  dgAlign: ClipAlignmentSummary,
  ytBest: { kind: "manual" | "asr"; alignment: ClipAlignmentSummary } | null,
  dgStrictWordCount: number,
  clip: ShadowingClip
): { alignment: ClipAlignmentSummary; usedCorroboration: boolean } {
  if (!ytBest || clip.source.type !== "youtube") {
    return { alignment: dgAlign, usedCorroboration: false };
  }

  let usedCorroboration = false;
  const ytCueById = new Map(ytBest.alignment.cues.map((c) => [c.cueId, c]));
  const updatedCues = dgAlign.cues.map((dgCue) => {
    const ytCue = ytCueById.get(dgCue.cueId);
    if (!ytCue || ytCue.coverage < 0.5) return dgCue;

    const dgStartBad =
      dgCue.coverage < 0.45 ||
      dgCue.startDriftSec === null ||
      Math.abs(dgCue.startDriftSec) > DEEPGRAM_THRESHOLDS.maxWorstStartDriftSec;
    const dgEndBad =
      dgCue.coverage < 0.45 ||
      dgCue.endDriftSec === null ||
      Math.abs(dgCue.endDriftSec) > DEEPGRAM_THRESHOLDS.maxWorstEndDriftSec ||
      (dgCue.trailingSilenceSec !== null &&
        dgCue.trailingSilenceSec > DEEPGRAM_THRESHOLDS.maxTrailingSilenceSec);
    const dgPauseBad =
      dgCue.maxInternalPauseSec > DEEPGRAM_THRESHOLDS.maxInternalPauseSec;

    const ytStartGood =
      ytCue.startDriftSec !== null &&
      Math.abs(ytCue.startDriftSec) <= DEEPGRAM_THRESHOLDS.maxWorstStartDriftSec;
    const ytEndGood =
      ytCue.endDriftSec !== null &&
      Math.abs(ytCue.endDriftSec) <= DEEPGRAM_THRESHOLDS.maxWorstEndDriftSec &&
      (ytCue.trailingSilenceSec === null ||
        ytCue.trailingSilenceSec <= DEEPGRAM_THRESHOLDS.maxTrailingSilenceSec);
    const ytPauseGood =
      ytCue.maxInternalPauseSec <= DEEPGRAM_THRESHOLDS.maxInternalPauseSec;

    const useYtStart = dgStartBad && ytStartGood;
    const useYtEnd = dgEndBad && ytEndGood;
    const useYtPause = dgPauseBad && ytPauseGood;

    if (!useYtStart && !useYtEnd && !useYtPause && dgCue.coverage >= 0.45) {
      return dgCue;
    }

    usedCorroboration = true;
    return {
      ...dgCue,
      coverage: Math.max(dgCue.coverage, ytCue.coverage),
      matchedWords: Math.max(dgCue.matchedWords, ytCue.matchedWords),
      ytStart: useYtStart ? ytCue.ytStart : dgCue.ytStart,
      startDriftSec: useYtStart ? ytCue.startDriftSec : dgCue.startDriftSec,
      ytEnd: useYtEnd ? ytCue.ytEnd : dgCue.ytEnd,
      endDriftSec: useYtEnd ? ytCue.endDriftSec : dgCue.endDriftSec,
      trailingSilenceSec: useYtEnd
        ? ytCue.trailingSilenceSec
        : dgCue.trailingSilenceSec,
      maxInternalPauseSec: useYtPause
        ? ytCue.maxInternalPauseSec
        : dgCue.maxInternalPauseSec,
    };
  });

  // Only filter an uncovered Deepgram span if existing cues cover its time window
  // (allowing a silent inter-cue gap inside merged spans) AND a covering cue is
  // corroborated by YouTube captions (coverage >= 0.5).
  let corroboratedWords = 0;
  const remainingSpans = dgAlign.uncoveredSpans.filter((sp) => {
    const spanDur = Math.max(0.05, sp.end - sp.start);
    const coveringCues = clip.cues.filter((cue) => {
      const overlap = Math.min(cue.end, sp.end) - Math.max(cue.start, sp.start);
      return (
        overlap > 0.1 ||
        (cue.start <= sp.start + 0.3 && cue.end >= sp.end - 0.3)
      );
    });
    if (coveringCues.length === 0) return true;

    const totalOverlap = coveringCues.reduce(
      (sum, cue) =>
        sum + Math.max(0, Math.min(cue.end, sp.end) - Math.max(cue.start, sp.start)),
      0
    );
    const edgeCovered =
      coveringCues.some((cue) => cue.start <= sp.start + 0.15 && cue.end >= sp.start + 0.15) &&
      coveringCues.some((cue) => cue.start <= sp.end - 0.15 && cue.end >= sp.end - 0.15);

    if (totalOverlap < spanDur * 0.6 && !edgeCovered) return true;

    const ytCoversAll = coveringCues.every((cue) => {
      const ytCue = ytCueById.get(cue.id);
      return ytCue !== undefined && ytCue.coverage >= 0.5;
    });

    if (ytCoversAll) {
      usedCorroboration = true;
      corroboratedWords += sp.wordCount;
      return false;
    }
    return true;
  });

  if (!usedCorroboration) {
    return { alignment: dgAlign, usedCorroboration: false };
  }

  let matchedCueCount = 0;
  let totalMatched = 0;
  let totalWords = 0;
  const absStartDrifts: number[] = [];
  const absEndDrifts: number[] = [];
  let maxInternalPauseSec = 0;
  let worstPauseCueId: string | null = null;
  let maxTrailingSilenceSec = 0;
  let worstTrailingCueId: string | null = null;
  let worstCue = updatedCues[0] ?? null;

  for (const c of updatedCues) {
    totalMatched += c.matchedWords;
    totalWords += c.totalWords;
    if (c.coverage >= 0.45 && c.startDriftSec !== null) {
      matchedCueCount++;
      absStartDrifts.push(Math.abs(c.startDriftSec));
      if (c.endDriftSec !== null) absEndDrifts.push(Math.abs(c.endDriftSec));
      if (c.maxInternalPauseSec > maxInternalPauseSec) {
        maxInternalPauseSec = c.maxInternalPauseSec;
        worstPauseCueId = c.cueId;
      }
      if (c.trailingSilenceSec !== null && c.trailingSilenceSec > maxTrailingSilenceSec) {
        maxTrailingSilenceSec = c.trailingSilenceSec;
        worstTrailingCueId = c.cueId;
      }
      if (
        !worstCue ||
        worstCue.startDriftSec === null ||
        Math.abs(c.startDriftSec) > Math.abs(worstCue.startDriftSec)
      ) {
        worstCue = c;
      }
    }
  }

  const adjustedRecall =
    dgStrictWordCount > 0
      ? round3(
          Math.min(
            1,
            (Math.round(dgAlign.sourceWordRecall * dgStrictWordCount) +
              corroboratedWords) /
              dgStrictWordCount
          )
        )
      : dgAlign.sourceWordRecall;

  return {
    usedCorroboration: true,
    alignment: {
      wordCoverage: totalWords > 0 ? round3(totalMatched / totalWords) : dgAlign.wordCoverage,
      sourceWordRecall: adjustedRecall,
      matchedCueRatio:
        updatedCues.length > 0 ? round3(matchedCueCount / updatedCues.length) : 0,
      medianStartDriftSec: median(absStartDrifts),
      maxStartDriftSec:
        absStartDrifts.length > 0 ? round3(Math.max(...absStartDrifts)) : null,
      medianEndDriftSec: median(absEndDrifts),
      maxEndDriftSec:
        absEndDrifts.length > 0 ? round3(Math.max(...absEndDrifts)) : null,
      maxInternalPauseSec: round3(maxInternalPauseSec),
      worstPauseCueId,
      maxTrailingSilenceSec: round3(maxTrailingSilenceSec),
      worstTrailingCueId,
      uncoveredSpans: remainingSpans,
      worstCue,
      cues: updatedCues,
    },
  };
}

async function auditOneClip(
  clip: ShadowingClip,
  options: { requireGroundTruth: boolean; ytOnly: boolean }
) {
  const quality = validateShadowingClip(clip);
  if (clip.source.type !== "youtube") {
    return {
      clip,
      quality,
      syncOk: false,
      syncErrors: ["Non-YouTube source not supported by shadowing sync audit"],
      auditSource: null as "deepgram-nova-3" | "deepgram+youtube" | "manual" | "asr" | null,
      captionKind: null as "manual" | "asr" | null,
      alignment: null as ClipAlignmentSummary | null,
    };
  }

  const gt = options.ytOnly ? null : readCachedGroundTruth(clip);
  const yt = await fetchYouTubeClipCaptions(clip.source.videoId);
  const syncErrors: string[] = [];

  if (yt.error) syncErrors.push(`YouTube fetch error: ${yt.error}`);
  if (yt.playabilityStatus !== "OK") {
    syncErrors.push(`Playability status: ${yt.playabilityStatus}`);
  }
  if (!yt.playableInEmbed) {
    syncErrors.push("Not playable in embed");
  }

  if (options.requireGroundTruth && !gt) {
    syncErrors.push(
      `Missing cached Deepgram Nova-3 transcript (.cache/shadowing-audio/transcripts/${clip.id}.json)`
    );
    return {
      clip,
      quality,
      syncOk: false,
      syncErrors,
      auditSource: null as "deepgram-nova-3" | "deepgram+youtube" | "manual" | "asr" | null,
      captionKind: yt.chosenKind,
      alignment: null as ClipAlignmentSummary | null,
    };
  }

  const ytBest = pickBestYouTubeAlignment(clip, yt.manual, yt.asr);

  if (gt) {
    const dgWords = toTimedWords(gt);
    const clipStartSec = clip.source.startSeconds ?? 0;
    const clipEndSec = clip.source.endSeconds ?? Number.POSITIVE_INFINITY;
    const dgStrictWordCount = dgWords.filter(
      (w) =>
        w.norm.length > 0 &&
        (w.confidence === undefined || w.confidence >= 0.45) &&
        w.start >= clipStartSec + 0.15 &&
        w.end <= clipEndSec - 0.15
    ).length;

    const dgAlignment = alignCuesToTimedWords(
      clip.cues,
      dgWords,
      clip.source.startSeconds,
      clip.source.endSeconds
    );
    const { alignment, usedCorroboration } = corroborateWithYouTube(
      dgAlignment,
      ytBest,
      dgStrictWordCount,
      clip
    );
    const auditSource = usedCorroboration
      ? ("deepgram+youtube" as const)
      : ("deepgram-nova-3" as const);
    syncErrors.push(
      ...evaluateAlignmentErrors(clip, alignment, DEEPGRAM_THRESHOLDS, auditSource)
    );
    return {
      clip,
      quality,
      syncOk: syncErrors.length === 0,
      syncErrors,
      auditSource,
      captionKind: yt.chosenKind,
      alignment,
    };
  }

  if (!ytBest) {
    syncErrors.push("No English timedtext captions available");
    return {
      clip,
      quality,
      syncOk: false,
      syncErrors,
      auditSource: null as "deepgram-nova-3" | "deepgram+youtube" | "manual" | "asr" | null,
      captionKind: null as "manual" | "asr" | null,
      alignment: null as ClipAlignmentSummary | null,
    };
  }

  syncErrors.push(
    ...evaluateAlignmentErrors(
      clip,
      ytBest.alignment,
      YOUTUBE_FALLBACK_THRESHOLDS,
      `yt-${ytBest.kind}`
    )
  );

  return {
    clip,
    quality,
    syncOk: syncErrors.length === 0,
    syncErrors,
    auditSource: ytBest.kind,
    captionKind: ytBest.kind,
    alignment: ytBest.alignment,
  };
}

async function main() {
  const {
    clipFilter,
    dumpId,
    strict,
    writeManifest,
    requireGroundTruth,
    ytOnly,
    showDetails,
  } = parseArgs(process.argv.slice(2));

  if (dumpId) {
    await dumpClip(dumpId);
    return;
  }

  const targets = clipFilter
    ? SHADOWING_CLIPS.filter((c) => clipFilter.has(c.id))
    : SHADOWING_CLIPS;

  if (targets.length === 0) {
    console.error("No matching shadowing clips found.");
    process.exit(1);
  }

  console.log(
    `Auditing ${targets.length} shadowing clip(s) [mode=${
      ytOnly ? "yt-only" : requireGroundTruth ? "ground-truth-required" : "auto-ground-truth"
    }]...\n`
  );

  const manifest: SyncManifest = writeManifest ? readExistingManifest() : {};
  const nowIso = new Date().toISOString();
  let passCount = 0;
  let failCount = 0;

  for (let i = 0; i < targets.length; i += 4) {
    const batch = targets.slice(i, i + 4);
    const results = await Promise.all(
      batch.map((clip) => auditOneClip(clip, { requireGroundTruth, ytOnly }))
    );

    for (const r of results) {
      const ok = r.quality.valid && r.syncOk;
      if (ok) passCount++;
      else failCount++;

      const tag = ok ? "PASS" : "FAIL";
      const src =
        r.auditSource === "deepgram-nova-3"
          ? "DG"
          : r.auditSource === "deepgram+youtube"
          ? "DG+YT"
          : r.auditSource?.toUpperCase() ?? "---";
      const cov = r.alignment
        ? `${(r.alignment.wordCoverage * 100).toFixed(0)}%`
        : "N/A";
      const rec = r.alignment
        ? `${(r.alignment.sourceWordRecall * 100).toFixed(0)}%`
        : "N/A";
      const medS =
        r.alignment?.medianStartDriftSec !== null &&
        r.alignment?.medianStartDriftSec !== undefined
          ? `${r.alignment.medianStartDriftSec.toFixed(2)}s`
          : "N/A";
      const maxS =
        r.alignment?.maxStartDriftSec !== null &&
        r.alignment?.maxStartDriftSec !== undefined
          ? `${r.alignment.maxStartDriftSec.toFixed(2)}s`
          : "N/A";
      const maxE =
        r.alignment?.maxEndDriftSec !== null &&
        r.alignment?.maxEndDriftSec !== undefined
          ? `${r.alignment.maxEndDriftSec.toFixed(2)}s`
          : "N/A";
      const pause = r.alignment
        ? `${r.alignment.maxInternalPauseSec.toFixed(2)}s`
        : "N/A";

      console.log(
        `${tag} | ${r.clip.difficulty} | ${r.clip.id.padEnd(32)} | ${src.padEnd(6)} | cov:${cov.padStart(4)} | rec:${rec.padStart(4)} | medS:${medS.padStart(5)} | maxS:${maxS.padStart(5)} | maxE:${maxE.padStart(5)} | p:${pause.padStart(5)} | qErr:${r.quality.errors.length} | sErr:${r.syncErrors.length}`
      );

      if (!ok || showDetails) {
        for (const e of r.quality.errors) console.log(`      [Q] ${e}`);
        for (const e of r.syncErrors) console.log(`      [S] ${e}`);
      }
      if (ok && writeManifest && r.auditSource && r.alignment) {
        manifest[r.clip.id] = {
          syncHash: computeClipSyncHash(r.clip),
          auditSource: r.auditSource,
          captionKind: r.captionKind,
          wordCoverage: r.alignment.wordCoverage,
          sourceWordRecall: r.alignment.sourceWordRecall,
          matchedCueRatio: r.alignment.matchedCueRatio,
          medianStartDriftSec: r.alignment.medianStartDriftSec,
          maxStartDriftSec: r.alignment.maxStartDriftSec,
          medianEndDriftSec: r.alignment.medianEndDriftSec,
          maxEndDriftSec: r.alignment.maxEndDriftSec,
          maxInternalPauseSec: r.alignment.maxInternalPauseSec,
          maxTrailingSilenceSec: r.alignment.maxTrailingSilenceSec,
          verifiedAt: nowIso,
        };
      }
    }
  }

  console.log(
    `\nSummary: ${passCount}/${targets.length} PASS, ${failCount} FAIL`
  );

  if (writeManifest) {
    if (!clipFilter) {
      const validIds = new Set(SHADOWING_CLIPS.map((c) => c.id));
      for (const k of Object.keys(manifest)) {
        if (!validIds.has(k)) delete manifest[k];
      }
    }
    writeSortedManifest(manifest);
    console.log(
      `Updated manifest: ${MANIFEST_PATH} (${Object.keys(manifest).length} entries)`
    );
  }

  if (strict && failCount > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
