import { createHash } from "node:crypto";
import type { ShadowingClip, ShadowingCue } from "@/data/shadowing-clips";

export interface TimedTextEvent {
  start: number;
  end: number;
  text: string;
  words: TimedWord[];
}

export interface TimedWord {
  text: string;
  norm: string;
  start: number;
  end: number;
  confidence?: number;
  speaker?: number;
}

export interface ParsedTimedText {
  events: TimedTextEvent[];
  words: TimedWord[];
}

export interface YouTubeCaptionTrackData {
  kind: "manual" | "asr";
  languageCode: string;
  parsed: ParsedTimedText;
}

export interface YouTubeClipCaptionsResult {
  videoId: string;
  playabilityStatus: string;
  playableInEmbed: boolean;
  chosenKind: "manual" | "asr" | null;
  manual: YouTubeCaptionTrackData | null;
  asr: YouTubeCaptionTrackData | null;
  error?: string;
}

export interface UncoveredSpeechSpan {
  position: "leading" | "mid" | "trailing";
  start: number;
  end: number;
  wordCount: number;
  text: string;
}

export interface CueAlignmentResult {
  cueId: string;
  speaker?: string;
  en: string;
  cueStart: number;
  cueEnd: number;
  matchedWords: number;
  totalWords: number;
  coverage: number;
  ytStart: number | null;
  ytEnd: number | null;
  startDriftSec: number | null;
  endDriftSec: number | null;
  maxInternalPauseSec: number;
  trailingSilenceSec: number | null;
}

export interface ClipAlignmentSummary {
  wordCoverage: number;
  sourceWordRecall: number;
  matchedCueRatio: number;
  medianStartDriftSec: number | null;
  maxStartDriftSec: number | null;
  medianEndDriftSec: number | null;
  maxEndDriftSec: number | null;
  maxInternalPauseSec: number;
  worstPauseCueId: string | null;
  maxTrailingSilenceSec: number;
  worstTrailingCueId: string | null;
  uncoveredSpans: UncoveredSpeechSpan[];
  worstCue: CueAlignmentResult | null;
  cues: CueAlignmentResult[];
}

const ANDROID_USER_AGENT =
  "com.google.android.youtube/20.10.38 (Linux; U; Android 14)";

const NON_SPEECH_ANNOTATION_REGEX =
  /\[[^\]]*\]|\((?:music|applause|laughter|sighs?|gasps?|groans?|grunts?|chuckles?|snorts?|crying|cheering|panting|screaming|whispering|sobbing|clearing throat|engine roaring|wind blowing|footsteps|thunder|buzzing|humming|coughing|yawns?|giggles?|laughs?|roars?|growls?|barks?|splashes?|bells? ringing|sound effect|sfx)[^)]*\)|♪[^♪]*♪|♪/gi;

const INFORMAL_EXPANSIONS: Record<string, string[]> = {
  gonna: ["going", "to"],
  wanna: ["want", "to"],
  gotta: ["got", "to"],
  kinda: ["kind", "of"],
  sorta: ["sort", "of"],
  outta: ["out", "of"],
  lemme: ["let", "me"],
  gimme: ["give", "me"],
  dunno: ["do", "not", "know"],
  dont: ["do", "not"],
  didnt: ["did", "not"],
  doesnt: ["does", "not"],
  cant: ["can", "not"],
  cannot: ["can", "not"],
  wont: ["will", "not"],
  isnt: ["is", "not"],
  arent: ["are", "not"],
  wasnt: ["was", "not"],
  werent: ["were", "not"],
  aint: ["is", "not"],
  im: ["i", "am"],
  ive: ["i", "have"],
  ill: ["i", "will"],
  id: ["i", "would"],
  youre: ["you", "are"],
  youve: ["you", "have"],
  youll: ["you", "will"],
  youd: ["you", "would"],
  hes: ["he", "is"],
  shes: ["she", "is"],
  its: ["it", "is"],
  weve: ["we", "have"],
  were: ["we", "are"],
  well: ["we", "will"],
  theyre: ["they", "are"],
  theyve: ["they", "have"],
  theyll: ["they", "will"],
  thats: ["that", "is"],
  whats: ["what", "is"],
  whos: ["who", "is"],
  theres: ["there", "is"],
  heres: ["here", "is"],
  lets: ["let", "us"],
  couldnt: ["could", "not"],
  wouldnt: ["would", "not"],
  shouldnt: ["should", "not"],
  hadnt: ["had", "not"],
  hasnt: ["has", "not"],
  havent: ["have", "not"],
  cmon: ["come", "on"],
  cause: ["because"],
  em: ["them"],
  ya: ["you"],
  alright: ["all", "right"],
  okay: ["ok"],
  ok: ["ok"],
  oh: ["oh"],
  ooh: ["oh"],
  aah: ["ah"],
  ahh: ["ah"],
  uh: ["uh"],
  um: ["um"],
};

// Keep canonical equivalence pairs small & deterministic to avoid distorting meaning
const CANONICAL_SINGLE: Record<string, string> = {
  ok: "okay",
  woah: "whoa",
  till: "until",
  til: "until",
  ya: "you",
  ye: "you",
  em: "them",
  ooh: "oh",
  aah: "ah",
  ahh: "ah",
  huh: "huh",
  hmm: "hm",
  mhm: "mm",
  yeah: "yes",
  yep: "yes",
  yup: "yes",
  nah: "no",
  nope: "no",
  whatcha: "what",
  color: "colour",
  flavor: "flavour",
  honor: "honour",
  favorite: "favourite",
  neighbor: "neighbour",
  realize: "realise",
};

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

export function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16))
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function stripNonSpeech(raw: string): string {
  return raw
    .replace(NON_SPEECH_ANNOTATION_REGEX, " ")
    .replace(/\u200b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeWordForAlign(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "")
    .replace(/['-]/g, "");
  if (!cleaned) return "";
  return CANONICAL_SINGLE[cleaned] ?? cleaned;
}

function tokenizeLinearWords(
  text: string,
  start: number,
  end: number
): TimedWord[] {
  const rawTokens = text
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const wordTokens = rawTokens
    .map((t) => ({ text: t, norm: normalizeWordForAlign(t) }))
    .filter((t) => t.norm.length > 0);
  if (wordTokens.length === 0) return [];
  const totalDur = Math.max(0.1, end - start);
  const step = totalDur / wordTokens.length;
  return wordTokens.map((tok, i) => ({
    text: tok.text,
    norm: tok.norm,
    start: round3(start + i * step),
    end: round3(start + (i + 1) * step),
  }));
}

function getAttr(attrs: string, name: string): string | null {
  const regex = new RegExp(`\\b${name}="([^"]*)"`);
  const match = attrs.match(regex);
  return match ? match[1] : null;
}

/**
 * Parses YouTube timedtext format="3" XML (or legacy <text> XML) into events and word timings.
 */
export function parseYouTubeTimedTextXml(xml: string): ParsedTimedText {
  const events: TimedTextEvent[] = [];
  const allWords: TimedWord[] = [];

  const pRegex = /<p\s+([^>]*)>([\s\S]*?)<\/p>/g;
  let pMatch: RegExpExecArray | null;

  while ((pMatch = pRegex.exec(xml)) !== null) {
    const attrs = pMatch[1];
    const body = pMatch[2];
    const tAttr = getAttr(attrs, "t");
    if (tAttr === null) continue;
    const dAttr = getAttr(attrs, "d");
    const start = Number(tAttr) / 1000;
    const dur = dAttr !== null ? Number(dAttr) / 1000 : 2.0;
    if (!Number.isFinite(start) || !Number.isFinite(dur)) continue;
    const end = start + Math.max(0.05, dur);

    // Check for word-level <s> segments (typical on YouTube ASR tracks)
    const sRegex = /<s(?:\s+([^>]*))?>([\s\S]*?)<\/s>/g;
    const sMatches = [...body.matchAll(sRegex)];

    let eventWords: TimedWord[] = [];
    let eventText = "";

    if (sMatches.length > 0) {
      const rawSegs: Array<{ text: string; start: number }> = [];
      for (const sm of sMatches) {
        const sAttrs = sm[1] ?? "";
        const offsetAttr = getAttr(sAttrs, "t");
        const offsetSec = offsetAttr !== null ? Number(offsetAttr) / 1000 : 0;
        const decoded = decodeXmlEntities(sm[2].replace(/<[^>]+>/g, " "));
        const cleaned = stripNonSpeech(decoded);
        if (!cleaned) continue;
        rawSegs.push({
          text: cleaned,
          start: round3(start + (Number.isFinite(offsetSec) ? offsetSec : 0)),
        });
      }

      for (let i = 0; i < rawSegs.length; i++) {
        const seg = rawSegs[i];
        const nextStart =
          i + 1 < rawSegs.length ? Math.max(seg.start + 0.05, rawSegs[i + 1].start) : Math.max(seg.start + 0.08, end);
        const segWords = tokenizeLinearWords(seg.text, seg.start, nextStart);
        eventWords.push(...segWords);
      }
      eventText = rawSegs.map((s) => s.text).join(" ").replace(/\s+/g, " ").trim();
    } else {
      const decoded = decodeXmlEntities(body.replace(/<[^>]+>/g, " "));
      const cleaned = stripNonSpeech(decoded);
      if (!cleaned) continue;
      eventText = cleaned;
      eventWords = tokenizeLinearWords(cleaned, start, end);
    }

    if (!eventText || eventWords.length === 0) continue;

    // Filter out pure speaker/direction lines left after cleanup (e.g. "- ")
    const ev: TimedTextEvent = {
      start: round3(start),
      end: round3(end),
      text: eventText,
      words: eventWords,
    };
    events.push(ev);
    allWords.push(...eventWords);
  }

  // Fallback for legacy <text start="..." dur="..."> XML
  if (events.length === 0) {
    const textRegex = /<text\s+([^>]*)>([\s\S]*?)<\/text>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = textRegex.exec(xml)) !== null) {
      const attrs = tMatch[1];
      const startAttr = getAttr(attrs, "start");
      if (startAttr === null) continue;
      const durAttr = getAttr(attrs, "dur");
      const start = Number(startAttr);
      const dur = durAttr !== null ? Number(durAttr) : 2.0;
      if (!Number.isFinite(start) || !Number.isFinite(dur)) continue;
      const end = start + Math.max(0.05, dur);
      const cleaned = stripNonSpeech(
        decodeXmlEntities(tMatch[2].replace(/<[^>]+>/g, " "))
      );
      if (!cleaned) continue;
      const words = tokenizeLinearWords(cleaned, start, end);
      if (words.length === 0) continue;
      events.push({ start: round3(start), end: round3(end), text: cleaned, words });
      allWords.push(...words);
    }
  }

  allWords.sort((a, b) => a.start - b.start);

  return { events, words: allWords };
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j++) dp[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

function wordMatchScore(a: string, b: string): number {
  if (!a || !b) return -999;
  if (a === b) return 3.0;
  const maxLen = Math.max(a.length, b.length);
  const minLen = Math.min(a.length, b.length);
  // Allow modest ASR typo tolerance
  if (minLen >= 3) {
    const dist = levenshtein(a, b);
    if (dist === 1 && maxLen >= 4) return 1.9;
    if (dist === 2 && maxLen >= 7) return 1.4;
    // Handle ASR clipping or expansion (e.g. "swimmin" / "swimming")
    if (minLen >= 4 && (a.startsWith(b) || b.startsWith(a)) && maxLen - minLen <= 2) {
      return 1.6;
    }
  }
  // Check informal contraction expansion match against single side token
  const expA = INFORMAL_EXPANSIONS[a];
  if (expA && expA.includes(b)) return 0.9;
  const expB = INFORMAL_EXPANSIONS[b];
  if (expB && expB.includes(a)) return 0.9;

  return -2.0;
}

interface ExpandedToken {
  norm: string;
  origIndex: number;
  start: number;
  end: number;
  cueIndex?: number;
}

function splitCompoundToken(raw: string): string[] {
  return raw
    .replace(/(\d)(am|pm)\b/gi, "$1 $2")
    .split(/[\s-]+/)
    .map((p) => normalizeWordForAlign(p))
    .filter(Boolean);
}

function expandCueWords(cues: readonly ShadowingCue[]): ExpandedToken[] {
  const out: ExpandedToken[] = [];
  for (let cIdx = 0; cIdx < cues.length; cIdx++) {
    const cue = cues[cIdx];
    const parts = splitCompoundToken(cue.en);
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      const expanded = INFORMAL_EXPANSIONS[p];
      if (expanded) {
        for (const e of expanded) {
          out.push({
            norm: CANONICAL_SINGLE[e] ?? e,
            origIndex: i,
            start: cue.start,
            end: cue.end,
            cueIndex: cIdx,
          });
        }
      } else {
        out.push({
          norm: p,
          origIndex: i,
          start: cue.start,
          end: cue.end,
          cueIndex: cIdx,
        });
      }
    }
  }
  return out;
}

function expandTimedWords(words: readonly TimedWord[]): ExpandedToken[] {
  const out: ExpandedToken[] = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const pieces = splitCompoundToken(w.text);
    const basePieces = pieces.length > 0 ? pieces : w.norm ? [w.norm] : [];
    const expandedList: string[] = [];
    for (const piece of basePieces) {
      const expanded = INFORMAL_EXPANSIONS[piece];
      if (expanded) {
        for (const e of expanded) expandedList.push(CANONICAL_SINGLE[e] ?? e);
      } else {
        expandedList.push(CANONICAL_SINGLE[piece] ?? piece);
      }
    }
    if (expandedList.length === 0) continue;
    const step = (w.end - w.start) / expandedList.length;
    expandedList.forEach((norm, k) => {
      out.push({
        norm,
        origIndex: i,
        start: round3(w.start + k * step),
        end: round3(w.start + (k + 1) * step),
      });
    });
  }
  return out;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return round3(sorted[mid]);
  return round3((sorted[mid - 1] + sorted[mid]) / 2);
}

/**
 * Performs optimal monotonic semi-global DP alignment between clip cues and
 * YouTube word timings inside `[clipStart - 3, clipEnd + 3]`.
 * Repeated words (e.g., "Yes", "Oh", "Simba") are disambiguated chronologically.
 */
export function alignCuesToTimedWords(
  cues: readonly ShadowingCue[],
  timedWords: readonly TimedWord[],
  clipStart: number,
  clipEnd: number
): ClipAlignmentSummary {
  const windowWords = timedWords.filter(
    (w) => w.end >= clipStart - 3 && w.start <= clipEnd + 3
  );

  const cueTokens = expandCueWords(cues);
  const ytTokens = expandTimedWords(windowWords);
  const n = cueTokens.length;
  const m = ytTokens.length;

  const cueMatches = new Map<
    number,
    Array<{ cueOrigIdx: number; ytStart: number; ytEnd: number }>
  >();
  const matchedYtOrigIndices = new Set<number>();

  if (n > 0 && m > 0) {
    // Semi-global DP: skipping YT tokens at i=0 or i=n costs 0 (free window edges).
    const stride = m + 1;
    const score = new Float32Array((n + 1) * stride);
    // trace: 1 = diag match, 2 = up (skip cue word), 3 = left (skip yt word)
    const trace = new Uint8Array((n + 1) * stride);

    const gapCue = -1.25;
    const gapYtInside = -0.35;

    for (let i = 1; i <= n; i++) {
      score[i * stride] = score[(i - 1) * stride] + gapCue;
      trace[i * stride] = 2;
    }
    for (let j = 1; j <= m; j++) {
      score[j] = 0; // free leading YT words
      trace[j] = 3;
    }

    for (let i = 1; i <= n; i++) {
      const cTok = cueTokens[i - 1];
      const gapYt = i === n ? 0 : gapYtInside;
      const rowOffset = i * stride;
      const prevRowOffset = (i - 1) * stride;

      for (let j = 1; j <= m; j++) {
        const yTok = ytTokens[j - 1];
        const mScore = wordMatchScore(cTok.norm, yTok.norm);
        const diag = score[prevRowOffset + j - 1] + mScore;
        const up = score[prevRowOffset + j] + gapCue;
        const left = score[rowOffset + j - 1] + gapYt;

        if (mScore > 0 && diag >= up && diag >= left) {
          score[rowOffset + j] = diag;
          trace[rowOffset + j] = 1;
        } else if (up >= left) {
          score[rowOffset + j] = up;
          trace[rowOffset + j] = 2;
        } else {
          score[rowOffset + j] = left;
          trace[rowOffset + j] = 3;
        }
      }
    }

    // Backtrack from best ending column j in row n (free trailing YT words)
    let bestJ = m;
    let bestScore = score[n * stride + m];
    for (let j = m - 1; j >= 0; j--) {
      if (score[n * stride + j] > bestScore) {
        bestScore = score[n * stride + j];
        bestJ = j;
      }
    }

    let i = n;
    let j = bestJ;
    while (i > 0 && j > 0) {
      const step = trace[i * stride + j];
      if (step === 1) {
        const cTok = cueTokens[i - 1];
        const yTok = ytTokens[j - 1];
        matchedYtOrigIndices.add(yTok.origIndex);
        if (cTok.cueIndex !== undefined) {
          let list = cueMatches.get(cTok.cueIndex);
          if (!list) {
            list = [];
            cueMatches.set(cTok.cueIndex, list);
          }
          list.push({
            cueOrigIdx: cTok.origIndex,
            ytStart: yTok.start,
            ytEnd: yTok.end,
          });
        }
        i--;
        j--;
      } else if (step === 2) {
        i--;
      } else {
        j--;
      }
    }
  }

  let totalCueExpandedWords = 0;
  let totalMatchedExpandedWords = 0;
  let matchedCueCount = 0;
  const absStartDrifts: number[] = [];
  const absEndDrifts: number[] = [];
  const cueResults: CueAlignmentResult[] = [];
  let worstCue: CueAlignmentResult | null = null;
  let maxInternalPauseSec = 0;
  let worstPauseCueId: string | null = null;
  let maxTrailingSilenceSec = 0;
  let worstTrailingCueId: string | null = null;

  for (let cIdx = 0; cIdx < cues.length; cIdx++) {
    const cue = cues[cIdx];
    const totalForCue = cueTokens.filter((t) => t.cueIndex === cIdx).length;
    const matches = (cueMatches.get(cIdx) ?? []).sort(
      (a, b) => a.ytStart - b.ytStart
    );
    const matchedForCue = matches.length;

    totalCueExpandedWords += totalForCue;
    totalMatchedExpandedWords += matchedForCue;

    const coverage = totalForCue > 0 ? matchedForCue / totalForCue : 0;
    // Guard against YouTube ASR attaching a single short leading word to the end of
    // the previous caption event across a pause (e.g. "a@54.13-54.30 ... king's@56.61").
    const hasLeadingBoundaryRollover =
      matches.length >= 3 &&
      matches[1].ytStart - matches[0].ytEnd > 1.0 &&
      matches[0].ytEnd - matches[0].ytStart < 0.6;
    const cleanMatches = hasLeadingBoundaryRollover ? matches.slice(1) : matches;

    let cueMaxPause = 0;
    for (let k = 0; k + 1 < cleanMatches.length; k++) {
      const gap = round3(cleanMatches[k + 1].ytStart - cleanMatches[k].ytEnd);
      if (gap > cueMaxPause) cueMaxPause = gap;
    }

    // If ASR stretched the very first word across a preceding silence/interjection (e.g. "Shh!"
    // absorbed into "Tracking@19.52-22.08"), clamp onset to at most 0.55s before word end for drift.
    const rawYtStart = cleanMatches.length > 0 ? cleanMatches[0].ytStart : null;
    const rawFirstEnd = cleanMatches.length > 0 ? cleanMatches[0].ytEnd : null;
    const ytStart =
      rawYtStart !== null && rawFirstEnd !== null
        ? rawFirstEnd - rawYtStart > 2.0
          ? round3(Math.max(rawYtStart, rawFirstEnd - 0.85))
          : rawYtStart
        : null;
    const ytEnd =
      cleanMatches.length > 0 ? cleanMatches[cleanMatches.length - 1].ytEnd : null;
    const startDriftSec =
      ytStart !== null ? round3(cue.start - ytStart) : null;
    const endDriftSec = ytEnd !== null ? round3(cue.end - ytEnd) : null;
    const trailingSilenceSec =
      ytEnd !== null ? round3(Math.max(0, cue.end - ytEnd)) : null;

    if (coverage >= 0.45 && startDriftSec !== null) {
      matchedCueCount++;
      absStartDrifts.push(Math.abs(startDriftSec));
      if (endDriftSec !== null) {
        absEndDrifts.push(Math.abs(endDriftSec));
      }
      if (cueMaxPause > maxInternalPauseSec) {
        maxInternalPauseSec = cueMaxPause;
        worstPauseCueId = cue.id;
      }
      if (trailingSilenceSec !== null && trailingSilenceSec > maxTrailingSilenceSec) {
        maxTrailingSilenceSec = trailingSilenceSec;
        worstTrailingCueId = cue.id;
      }
    }

    const res: CueAlignmentResult = {
      cueId: cue.id,
      speaker: cue.speaker,
      en: cue.en,
      cueStart: cue.start,
      cueEnd: cue.end,
      matchedWords: matchedForCue,
      totalWords: totalForCue,
      coverage: round3(coverage),
      ytStart,
      ytEnd,
      startDriftSec,
      endDriftSec,
      maxInternalPauseSec: cueMaxPause,
      trailingSilenceSec,
    };
    cueResults.push(res);

    if (startDriftSec !== null && coverage >= 0.45) {
      if (
        !worstCue ||
        worstCue.startDriftSec === null ||
        Math.abs(startDriftSec) > Math.abs(worstCue.startDriftSec)
      ) {
        worstCue = res;
      }
    }
  }

  // Bidirectional check: inspect ALL source words strictly inside [clipStart + 0.15, clipEnd - 0.15]
  // regardless of free DP outer edges, to catch omitted leading/mid/trailing speech.
  const strictWindowWords: Array<{ origIdx: number; word: TimedWord }> = [];
  for (let wIdx = 0; wIdx < windowWords.length; wIdx++) {
    const w = windowWords[wIdx];
    if (!w.norm) continue;
    if (w.confidence !== undefined && w.confidence < 0.45) continue;
    if (w.start >= clipStart + 0.15 && w.end <= clipEnd - 0.15) {
      strictWindowWords.push({ origIdx: wIdx, word: w });
    }
  }

  let matchedSourceWords = 0;
  const unmatchedSource: Array<{ origIdx: number; word: TimedWord }> = [];
  for (const item of strictWindowWords) {
    if (matchedYtOrigIndices.has(item.origIdx)) {
      matchedSourceWords++;
    } else {
      unmatchedSource.push(item);
    }
  }

  const sourceWordRecall =
    strictWindowWords.length > 0
      ? round3(matchedSourceWords / strictWindowWords.length)
      : 1;

  const firstCueStart = cues.length > 0 ? cues[0].start : clipStart;
  const lastCueEnd = cues.length > 0 ? cues[cues.length - 1].end : clipEnd;
  const uncoveredSpans: UncoveredSpeechSpan[] = [];
  let spanItems: Array<{ origIdx: number; word: TimedWord }> = [];

  const flushSpan = () => {
    if (spanItems.length === 0) return;
    const start = spanItems[0].word.start;
    const end = spanItems[spanItems.length - 1].word.end;
    const position: UncoveredSpeechSpan["position"] =
      cues.length === 0
        ? "mid"
        : end <= firstCueStart + 0.15
        ? "leading"
        : start >= lastCueEnd - 0.15
        ? "trailing"
        : "mid";
    uncoveredSpans.push({
      position,
      start: round3(start),
      end: round3(end),
      wordCount: spanItems.length,
      text: spanItems.map((it) => it.word.text).join(" "),
    });
    spanItems = [];
  };

  for (const item of unmatchedSource) {
    if (spanItems.length === 0) {
      spanItems.push(item);
    } else {
      const prev = spanItems[spanItems.length - 1];
      // Only merge genuinely contiguous unmatched words (no matched word between them)
      if (
        item.origIdx === prev.origIdx + 1 &&
        item.word.start - prev.word.end < 1.2
      ) {
        spanItems.push(item);
      } else {
        flushSpan();
        spanItems.push(item);
      }
    }
  }
  flushSpan();

  const wordCoverage =
    totalCueExpandedWords > 0
      ? round3(totalMatchedExpandedWords / totalCueExpandedWords)
      : 0;
  const matchedCueRatio =
    cues.length > 0 ? round3(matchedCueCount / cues.length) : 0;
  const medianStartDriftSec = median(absStartDrifts);
  const maxStartDriftSec =
    absStartDrifts.length > 0 ? round3(Math.max(...absStartDrifts)) : null;
  const medianEndDriftSec = median(absEndDrifts);
  const maxEndDriftSec =
    absEndDrifts.length > 0 ? round3(Math.max(...absEndDrifts)) : null;

  return {
    wordCoverage,
    sourceWordRecall,
    matchedCueRatio,
    medianStartDriftSec,
    maxStartDriftSec,
    medianEndDriftSec,
    maxEndDriftSec,
    maxInternalPauseSec: round3(maxInternalPauseSec),
    worstPauseCueId,
    maxTrailingSilenceSec: round3(maxTrailingSilenceSec),
    worstTrailingCueId,
    uncoveredSpans,
    worstCue,
    cues: cueResults,
  };
}

/**
 * Computes a deterministic 16-char SHA-256 sync hash for a clip's timing and spoken text.
 */
export function computeClipSyncHash(clip: ShadowingClip): string {
  const canonical = JSON.stringify({
    id: clip.id,
    source: clip.source,
    durationSeconds: clip.durationSeconds,
    cues: clip.cues.map(({ id, start, end, en, speaker }) => ({
      id,
      start,
      end,
      en,
      speaker,
    })),
  });
  return createHash("sha256").update(canonical).digest("hex").slice(0, 16);
}

interface InnerTubeCaptionTrack {
  languageCode?: string;
  kind?: string;
  baseUrl?: string;
}

interface InnerTubePlayerResponse {
  playabilityStatus?: {
    status?: string;
    playableInEmbed?: boolean;
  };
  captions?: {
    playerCaptionsTracklistRenderer?: {
      captionTracks?: InnerTubeCaptionTrack[];
    };
  };
}

async function fetchTrackData(
  track: InnerTubeCaptionTrack,
  kind: "manual" | "asr"
): Promise<YouTubeCaptionTrackData | null> {
  if (!track.baseUrl) return null;
  const res = await fetch(track.baseUrl, {
    headers: { "User-Agent": ANDROID_USER_AGENT },
  });
  if (!res.ok) return null;
  const xml = await res.text();
  if (!xml.includes("<p") && !xml.includes("<text")) return null;
  const parsed = parseYouTubeTimedTextXml(xml);
  if (parsed.events.length === 0) return null;
  return {
    kind,
    languageCode: track.languageCode ?? "en",
    parsed,
  };
}

/**
 * Fetches YouTube embed playability status plus both manual and ASR English timedtext tracks.
 */
export async function fetchYouTubeClipCaptions(
  videoId: string
): Promise<YouTubeClipCaptionsResult> {
  try {
    const res = await fetch(
      "https://www.youtube.com/youtubei/v1/player?prettyPrint=false",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "User-Agent": ANDROID_USER_AGENT,
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: "ANDROID",
              clientVersion: "20.10.38",
              hl: "en",
              gl: "US",
            },
          },
          videoId,
        }),
      }
    );

    if (!res.ok) {
      return {
        videoId,
        playabilityStatus: `HTTP_${res.status}`,
        playableInEmbed: false,
        chosenKind: null,
        manual: null,
        asr: null,
        error: `InnerTube HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as InnerTubePlayerResponse;
    const playabilityStatus = data.playabilityStatus?.status ?? "UNKNOWN";
    const playableInEmbed = Boolean(data.playabilityStatus?.playableInEmbed);
    const tracks =
      data.captions?.playerCaptionsTracklistRenderer?.captionTracks ?? [];

    const isEnglish = (t: InnerTubeCaptionTrack) =>
      t.languageCode === "en" || Boolean(t.languageCode?.startsWith("en-"));
    const manualTrack =
      tracks.find((t) => isEnglish(t) && t.kind !== "asr") ?? null;
    const asrTrack =
      tracks.find((t) => isEnglish(t) && t.kind === "asr") ?? null;

    const [manual, asr] = await Promise.all([
      manualTrack ? fetchTrackData(manualTrack, "manual") : Promise.resolve(null),
      asrTrack ? fetchTrackData(asrTrack, "asr") : Promise.resolve(null),
    ]);

    const chosenKind = manual ? "manual" : asr ? "asr" : null;

    return {
      videoId,
      playabilityStatus,
      playableInEmbed,
      chosenKind,
      manual,
      asr,
    };
  } catch (err) {
    return {
      videoId,
      playabilityStatus: "FETCH_ERROR",
      playableInEmbed: false,
      chosenKind: null,
      manual: null,
      asr: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
