import type {
  PodcastCue,
  PodcastTranscript,
  PodcastWordTiming,
} from "@/lib/podcast-loader";

export type PodcastAuditSeverity = "error" | "warning";

export type PodcastAuditCode =
  | "glued-alnum-time"
  | "non-latin-hallucination"
  | "duplicate-word"
  | "bad-spacing-punctuation"
  | "missing-punctuation-runon"
  | "timing-anomaly"
  | "missing-words";

export interface PodcastAuditIssue {
  cueId: string;
  code: PodcastAuditCode;
  severity: PodcastAuditSeverity;
  message: string;
  snippet: string;
}

export interface PodcastFixChange {
  cueId: string;
  before: string;
  after: string;
  reason: string;
}

const NON_LATIN_DISALLOWED_RE =
  /[^\x20-\x7E‘’“”—–…éèêëàâäîïôöùûüçñÉÈÊËÀÂÄÎÏÔÖÙÛÜÇÑ]/g;

const FUNCTION_WORDS = new Set([
  "the",
  "a",
  "an",
  "to",
  "of",
  "in",
  "on",
  "at",
  "is",
  "was",
  "were",
  "and",
  "or",
  "but",
  "for",
  "with",
  "that",
  "this",
  "it",
  "he",
  "she",
  "they",
  "we",
  "you",
  "i",
]);

const LEGITIMATE_ALNUM_PATTERNS: readonly RegExp[] = [
  /^\d+(?:st|nd|rd|th)$/i,
  /^(?:1[0-9]|20)\d{2}s$/,
  /^\d{2}s$/,
  /^\d+(?:mm|cm|km|m|kg|g|mg|lb|lbs|ft|in|oz|mph|kph|dB|Hz|kHz|MHz|GHz|KB|MB|GB|TB|fps|px)$/i,
  /^(?:3D|2D|4K|8K|5G|4G|3G|Wi-?Fi)$/i,
  /^(?:C-?3PO|R2-?D2|Z-?408|Z-?340|Z-?13|Z-?32|B-?2|A-?1|A-?2|B-?1|C-?1|C-?2|F-?16|AK-?47|911|401k)$/i,
  /^\d{1,2}:\d{2}(?:am|pm)?$/i,
  /^\d+(?:-[A-Za-z]+)+$/,
  /^[A-Za-z]+(?:-\d+)+$/,
  /^\d+(?:\.\d+)?%$/,
  /^\$\d/,
  /^\d{1,2}[A-F]$/,
];

const IGNORED_ABBREV_DOT_RE =
  /\b(?:a\.m|p\.m|U\.S|U\.K|D\.B|J\.C|Mr|Mrs|Ms|Dr|St|Jr|Sr|e\.g|i\.e|vs|etc|No|Fig|Prof|Gen|Sgt|Lt|Capt|Inc|Ltd|Corp)\./i;

const GENERIC_BIBLE_HEADINGS = new Set([
  "setting the scene",
  "the pick-up",
  "the voice on the line",
  "the click",
  "police response",
  "the unresolved hook",
  "the letters arrive",
  "what is inside",
  "the demand & the code",
  "the psychological game",
  "the name appears",
  "the unlikely codebreakers",
  "how they solved it",
  "the breakthrough",
  "editorial & content safety rules",
  "the 10 target phrases",
  "voice-over",
  "editorial",
  "title",
  "series",
  "level",
  "narrator persona",
  "format",
  "audio atmosphere",
  "transition",
  "sfx",
  "teach phrase",
  "b1 meaning",
  "everyday example",
  "act 1",
  "act 2",
  "act 3",
  "act 4",
  "act 5",
  "act 6",
]);

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function normalizeTokenForAlign(token: string): string {
  return token.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function isLegitimateAlnumToken(rawToken: string): boolean {
  const cleaned = rawToken.replace(/^[^A-Za-z0-9$]+|[^A-Za-z0-9%]+$/g, "");
  if (!cleaned) return true;
  // Pure digits or pure letters
  if (/^\d+(?:[.,:/-]\d+)*$/.test(cleaned)) return true;
  if (/^[A-Za-z'’\-]+$/.test(cleaned)) return true;
  return LEGITIMATE_ALNUM_PATTERNS.some((re) => re.test(cleaned));
}

function distributeWordsProportionally(
  tokens: string[],
  startSec: number,
  endSec: number
): PodcastWordTiming[] {
  if (tokens.length === 0) return [];
  const safeStart = round2(Math.max(0, startSec));
  const safeEnd = round2(Math.max(safeStart, endSec));
  const span = Math.max(0, safeEnd - safeStart);
  const weights = tokens.map((t) => Math.max(1, t.replace(/[^A-Za-z0-9]/g, "").length));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || tokens.length;

  const out: PodcastWordTiming[] = [];
  let cursor = safeStart;
  for (let i = 0; i < tokens.length; i += 1) {
    const isLast = i === tokens.length - 1;
    const share = (weights[i] / totalWeight) * span;
    const wordStart = round2(cursor);
    const wordEnd = isLast
      ? safeEnd
      : round2(Math.min(safeEnd, Math.max(wordStart, cursor + share)));
    out.push([tokens[i], wordStart, wordEnd]);
    cursor = wordEnd;
  }
  return out;
}

/**
 * Reconciles existing word timings against an updated display string.
 * - Preserves timestamps 1-to-1 when token counts match.
 * - Uses normalized-token LCS alignment when edits split/merge/add/drop tokens,
 *   keeping every resulting timestamp monotonic and clamped to `[cueStartSec, cueEndSec]`.
 */
export function reconcileCueWords(
  oldWords: readonly PodcastWordTiming[] | undefined,
  newText: string,
  cueStartSec: number,
  cueEndSec: number
): PodcastWordTiming[] {
  const newTokens = newText.trim().split(/\s+/).filter(Boolean);
  if (newTokens.length === 0) return [];

  const safeStart = round2(Math.max(0, cueStartSec));
  const safeEnd = round2(Math.max(safeStart, cueEndSec));

  if (!oldWords || oldWords.length === 0) {
    return distributeWordsProportionally(newTokens, safeStart, safeEnd);
  }

  // Fast exact-count preservation
  if (newTokens.length === oldWords.length) {
    let prevStart = safeStart;
    return newTokens.map((tok, i) => {
      const rawStart = Number.isFinite(oldWords[i][1]) ? oldWords[i][1] : prevStart;
      const rawEnd = Number.isFinite(oldWords[i][2]) ? oldWords[i][2] : rawStart;
      const start = round2(Math.max(prevStart, Math.min(safeEnd, rawStart)));
      const end = round2(Math.max(start, Math.min(safeEnd, rawEnd)));
      prevStart = start;
      return [tok, start, end] as const;
    });
  }

  // LCS alignment on normalized tokens
  const m = oldWords.length;
  const n = newTokens.length;
  const oldNorms = oldWords.map((w) => normalizeTokenForAlign(w[0]));
  const newNorms = newTokens.map((t) => normalizeTokenForAlign(t));

  // Build DP table (cues are short — typically 5 to 45 words)
  const dp: Int32Array[] = Array.from({ length: m + 1 }, () => new Int32Array(n + 1));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (oldNorms[i] && oldNorms[i] === newNorms[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const anchors: Array<{ oldIdx: number; newIdx: number }> = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (oldNorms[i] && oldNorms[i] === newNorms[j]) {
      anchors.push({ oldIdx: i, newIdx: j });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i += 1;
    } else {
      j += 1;
    }
  }

  const result: PodcastWordTiming[] = new Array(n);
  let prevNewIdx = 0;
  let prevBoundaryTime = safeStart;

  for (const anchor of anchors) {
    const aStart = round2(Math.max(prevBoundaryTime, Math.min(safeEnd, oldWords[anchor.oldIdx][1])));
    const aEnd = round2(Math.max(aStart, Math.min(safeEnd, oldWords[anchor.oldIdx][2])));

    if (anchor.newIdx > prevNewIdx) {
      const gapTokens = newTokens.slice(prevNewIdx, anchor.newIdx);
      const gapWords = distributeWordsProportionally(gapTokens, prevBoundaryTime, aStart);
      for (let k = 0; k < gapWords.length; k += 1) {
        result[prevNewIdx + k] = gapWords[k];
      }
    }

    result[anchor.newIdx] = [newTokens[anchor.newIdx], aStart, aEnd];
    prevNewIdx = anchor.newIdx + 1;
    prevBoundaryTime = aEnd;
  }

  if (prevNewIdx < n) {
    const tailTokens = newTokens.slice(prevNewIdx);
    const tailWords = distributeWordsProportionally(tailTokens, prevBoundaryTime, safeEnd);
    for (let k = 0; k < tailWords.length; k += 1) {
      result[prevNewIdx + k] = tailWords[k];
    }
  }

  // Final monotonic safety clamp
  let lastStart = safeStart;
  return result.map(([tok, s, e]) => {
    const cs = round2(Math.max(lastStart, Math.min(safeEnd, s)));
    const ce = round2(Math.max(cs, Math.min(safeEnd, e)));
    lastStart = cs;
    return [tok, cs, ce] as const;
  });
}

function makeSnippet(text: string, maxLen = 100): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, maxLen - 3)}...`;
}

/**
 * Checks a podcast transcript for deterministic ASR artifacts, punctuation gaps,
 * non-Latin hallucinations, duplicate words, and timing/word-alignment anomalies.
 */
export function lintPodcastTranscript(
  transcript: PodcastTranscript,
  options?: { requireWords?: boolean }
): PodcastAuditIssue[] {
  const issues: PodcastAuditIssue[] = [];
  const requireWords = Boolean(options?.requireWords);
  let prevCueEnd = 0;

  for (const cue of transcript.cues) {
    const text = cue.text;
    const trimmed = text.trim();
    const tokens = trimmed ? trimmed.split(/\s+/) : [];

    // 1. Cue timing monotonicity
    if (cue.startSec < prevCueEnd - 0.01) {
      issues.push({
        cueId: cue.id,
        code: "timing-anomaly",
        severity: "error",
        message: `Cue startSec (${cue.startSec}) precedes previous cue endSec (${prevCueEnd}).`,
        snippet: makeSnippet(trimmed),
      });
    }
    if (cue.endSec <= cue.startSec) {
      issues.push({
        cueId: cue.id,
        code: "timing-anomaly",
        severity: "error",
        message: `Cue endSec (${cue.endSec}) must be greater than startSec (${cue.startSec}).`,
        snippet: makeSnippet(trimmed),
      });
    }
    if (cue.endSec > transcript.durationSec + 0.05) {
      issues.push({
        cueId: cue.id,
        code: "timing-anomaly",
        severity: "error",
        message: `Cue endSec (${cue.endSec}) exceeds transcript durationSec (${transcript.durationSec}).`,
        snippet: makeSnippet(trimmed),
      });
    }
    prevCueEnd = Math.max(prevCueEnd, cue.endSec);

    // 2. Word timing checks
    if (!cue.words || cue.words.length === 0) {
      if (requireWords) {
        issues.push({
          cueId: cue.id,
          code: "missing-words",
          severity: "error",
          message: "Cue is missing word-level timestamps.",
          snippet: makeSnippet(trimmed),
        });
      }
    } else {
      if (cue.words.length !== tokens.length) {
        issues.push({
          cueId: cue.id,
          code: "timing-anomaly",
          severity: "error",
          message: `Word count mismatch: words.length=${cue.words.length} vs text tokens=${tokens.length}.`,
          snippet: makeSnippet(trimmed),
        });
      }

      let prevWordStart = -1;
      for (let wIdx = 0; wIdx < cue.words.length; wIdx += 1) {
        const [, ws, we] = cue.words[wIdx];
        if (!Number.isFinite(ws) || !Number.isFinite(we) || ws < 0 || we < ws) {
          issues.push({
            cueId: cue.id,
            code: "timing-anomaly",
            severity: "error",
            message: `Invalid word timing at index ${wIdx}: [${ws}, ${we}].`,
            snippet: makeSnippet(trimmed),
          });
          break;
        }
        if (prevWordStart >= 0 && ws < prevWordStart - 0.05) {
          issues.push({
            cueId: cue.id,
            code: "timing-anomaly",
            severity: "error",
            message: `Non-monotonic word start at index ${wIdx}: ${ws} < ${prevWordStart}.`,
            snippet: makeSnippet(trimmed),
          });
          break;
        }
        if (ws < cue.startSec - 0.25 || we > cue.endSec + 0.25) {
          issues.push({
            cueId: cue.id,
            code: "timing-anomaly",
            severity: "error",
            message: `Word timing [${ws}, ${we}] out of cue bounds [${cue.startSec}, ${cue.endSec}].`,
            snippet: makeSnippet(trimmed),
          });
          break;
        }
        prevWordStart = ws;
      }
    }

    // 3. Glued letter+digit / malformed times (e.g. A9:00 AM, at9:00, 1969the, a9mm, AM AM)
    const malformedTimeMatch =
      /\b[A-Za-z]+\d{1,2}:\d{2}\b|\b\d{1,2}:\d{2}\s*(?:AM\s+AM|PM\s+PM)\b|\b(AM|PM)\s+\1\b|\bA\s+\d{1,2}:\d{2}\s*(?:AM|PM|a\.m\.|p\.m\.)/i.exec(
        trimmed
      );
    if (malformedTimeMatch) {
      // Allow lowercase article "a 9:00 AM meeting" when followed by a noun/word? Wait:
      // only uppercase/standalone "A 9:00 AM" or attached "A9:00 AM" / "at9:00" is flagged,
      // plus check lowercase "a 9:00 AM" only if NOT preceded by verb/prep where "a" is grammatical.
      const matched = malformedTimeMatch[0];
      const isLowercaseArticle =
        /^a\s+\d{1,2}:\d{2}/i.test(matched) &&
        matched.startsWith("a ") &&
        !/^a\s+\d{1,2}:\d{2}\s*(?:am|pm|a\.m\.|p\.m\.)\s*[,.?!]?$/i.test(
          trimmed.slice(malformedTimeMatch.index)
        );
      if (!isLowercaseArticle) {
        issues.push({
          cueId: cue.id,
          code: "glued-alnum-time",
          severity: "error",
          message: `Malformed time or letter-digit prefix: "${matched}".`,
          snippet: makeSnippet(trimmed),
        });
        continue;
      }
    }
    for (const tok of tokens) {
      const hasLetter = /[A-Za-z]/.test(tok);
      const hasDigit = /\d/.test(tok);
      if (hasLetter && hasDigit && !isLegitimateAlnumToken(tok)) {
        issues.push({
          cueId: cue.id,
          code: "glued-alnum-time",
          severity: "error",
          message: `Suspicious letter-digit glued token: "${tok}".`,
          snippet: makeSnippet(trimmed),
        });
        break;
      }
    }

    // 4. Non-Latin / control character hallucination
    const nonLatinMatches = trimmed.match(NON_LATIN_DISALLOWED_RE);
    if (nonLatinMatches && nonLatinMatches.length > 0) {
      issues.push({
        cueId: cue.id,
        code: "non-latin-hallucination",
        severity: "error",
        message: `Unexpected non-Latin/control characters: "${nonLatinMatches.slice(0, 6).join("")}".`,
        snippet: makeSnippet(trimmed),
      });
    }

    // 5. Duplicate adjacent common words (no punctuation between them)
    const dupRe = /\b([A-Za-z']+)\s+\1\b/gi;
    let dupMatch: RegExpExecArray | null;
    while ((dupMatch = dupRe.exec(trimmed)) !== null) {
      const w1 = dupMatch[1].toLowerCase();
      if (FUNCTION_WORDS.has(w1)) {
        issues.push({
          cueId: cue.id,
          code: "duplicate-word",
          severity: "error",
          message: `Repeated adjacent word: "${dupMatch[0]}".`,
          snippet: makeSnippet(trimmed),
        });
        break;
      }
    }

    // 6. Bad spacing / punctuation
    let badSpaceMsg: string | null = null;
    if (/  +/.test(text)) {
      badSpaceMsg = "Contains consecutive spaces.";
    } else if (/\s+[,.;?!:]/.test(trimmed)) {
      badSpaceMsg = "Space before punctuation mark.";
    } else {
      const noSpaceAfterPunct = /([,;?!:])([A-Za-z])/g;
      let pMatch: RegExpExecArray | null;
      while ((pMatch = noSpaceAfterPunct.exec(trimmed)) !== null) {
        badSpaceMsg = `Missing space after punctuation: "${pMatch[0]}".`;
        break;
      }
      if (!badSpaceMsg) {
        const dotWordRe = /([A-Za-z0-9]\.[A-Za-z])/g;
        let dMatch: RegExpExecArray | null;
        while ((dMatch = dotWordRe.exec(trimmed)) !== null) {
          const ctxStart = Math.max(0, dMatch.index - 4);
          const ctxEnd = Math.min(trimmed.length, dMatch.index + 8);
          const ctx = trimmed.slice(ctxStart, ctxEnd);
          if (
            IGNORED_ABBREV_DOT_RE.test(ctx) ||
            /\.(?:com|org|net|edu|gov|io|app|co|uk)\b/i.test(ctx)
          ) {
            continue;
          }
          badSpaceMsg = `Missing space after period: "${dMatch[0]}".`;
          break;
        }
      }
    }
    if (badSpaceMsg) {
      issues.push({
        cueId: cue.id,
        code: "bad-spacing-punctuation",
        severity: "error",
        message: badSpaceMsg,
        snippet: makeSnippet(trimmed),
      });
    }

    // 7. Run-on cue missing sentence-ending punctuation
    if (tokens.length >= 22 && !/[.?!]/.test(trimmed)) {
      const interiorCaps = tokens
        .slice(2)
        .filter((t) => /^(?:Four|Another|Then|Later|Soon|Next|Now|Today|Yesterday|Tomorrow|Suddenly|Finally|Meanwhile|However|Because|Instead|After|Before|Still|Yet|Once|When|While|Nobody|Everyone|Someone|Police|Detectives|He|She|They|We|It|There|This|That|These|Those)$/.test(t));
      if (tokens.length >= 32 || interiorCaps.length >= 2) {
        issues.push({
          cueId: cue.id,
          code: "missing-punctuation-runon",
          severity: "error",
          message: `Run-on cue (${tokens.length} words) with zero sentence-ending punctuation.`,
          snippet: makeSnippet(trimmed),
        });
      }
    }
  }

  return issues;
}

/**
 * Applies safe, deterministic text fixes (glued times, repeated function words,
 * stray non-Latin symbols, spacing/punctuation glitches) and keeps `cue.words` aligned.
 */
export function applyDeterministicFixes(transcript: PodcastTranscript): {
  transcript: PodcastTranscript;
  changes: PodcastFixChange[];
} {
  const changes: PodcastFixChange[] = [];

  const updatedCues: PodcastCue[] = transcript.cues.map((cue) => {
    let text = cue.text;
    const reasons: string[] = [];

    // 1. Strip stray non-Latin hallucinations
    const stripped = text.replace(NON_LATIN_DISALLOWED_RE, " ");
    if (stripped !== text) {
      text = stripped;
      reasons.push("stripped non-Latin hallucination");
    }

    // 2. Fix attached letter before clock time: "A9:00 AM" -> "9:00 AM", "at9:00" -> "at 9:00"
    const fixedAttachedTime = text
      .replace(/\bA(\d{1,2}:\d{2}\s*(?:AM|PM|a\.m\.|p\.m\.)?)/g, "$1")
      .replace(/\b(at|by|around|until|from|past|after|before)(\d{1,2}:\d{2})/gi, "$1 $2")
      .replace(/\b([Aa])(\d+(?:mm|cm|km|ft|in))\b/g, "$1 $2")
      .replace(/\b(AM|PM)\s+\1\b/gi, "$1");
    if (fixedAttachedTime !== text) {
      text = fixedAttachedTime;
      reasons.push("fixed glued/duplicated time");
    }

    // 3. Fix glued 4-digit year + word (excluding decades like 1980s)
    const fixedYearGlue = text.replace(/\b((?:1[89]|20)\d{2})(?!s\b)([a-z]{2,})\b/g, "$1 $2");
    if (fixedYearGlue !== text) {
      text = fixedYearGlue;
      reasons.push("split glued year and word");
    }

    // 4. Normalize spacing and punctuation spacing
    const fixedSpacing = text
      .replace(/\s+/g, " ")
      .replace(/\s+([,.;?!:])/g, "$1")
      .replace(/([,;?!:])([A-Za-z])/g, "$1 $2")
      .trim();
    if (fixedSpacing !== text) {
      text = fixedSpacing;
      reasons.push("normalized spacing/punctuation");
    }

    // 5. Deduplicate accidental immediate repeated common words
    const fixedDup = text.replace(/\b([A-Za-z']+)\s+\1\b/gi, (full, w1: string) => {
      if (FUNCTION_WORDS.has(w1.toLowerCase())) {
        return w1;
      }
      return full;
    });
    if (fixedDup !== text) {
      text = fixedDup;
      reasons.push("removed duplicate adjacent word");
    }

    if (text === cue.text) {
      return cue;
    }

    changes.push({
      cueId: cue.id,
      before: cue.text,
      after: text,
      reason: reasons.join("; "),
    });

    const reconciledWords = cue.words
      ? reconcileCueWords(cue.words, text, cue.startSec, cue.endSec)
      : undefined;

    return {
      ...cue,
      text,
      ...(reconciledWords ? { words: reconciledWords } : {}),
    };
  });

  return {
    transcript: {
      ...transcript,
      cueCount: updatedCues.length,
      cues: updatedCues,
    },
    changes,
  };
}

/**
 * Extracts high-value target phrases and proper nouns from a Documentary Bible markdown file
 * for Deepgram Nova-3 `keyterm` boosting and AI proofreading context.
 */
export function extractBibleKeyterms(markdown: string, limit = 50): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];

  const addTerm = (raw: string) => {
    const cleaned = raw
      .replace(/^\d+:\s*/, "")
      .replace(/["""'']/g, "")
      .replace(/\s*\([^)]*\)\s*/g, " ")
      .replace(/[:;,]+$/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (cleaned.length < 2 || cleaned.length > 40) return;
    const lower = cleaned.toLowerCase();
    if (GENERIC_BIBLE_HEADINGS.has(lower)) return;
    if (/^(?:act\s+\d|part\s+\d|chapter\s+\d|b[12]\s+meaning)/i.test(lower)) return;
    if (seen.has(lower)) return;
    seen.add(lower);
    terms.push(cleaned);
  };

  // Priority 1: Numbered target phrases (e.g. "1. **send chills down your spine**")
  for (const line of markdown.split(/\r?\n/)) {
    const numbered = /^\s*\d+\.\s+\*\*(.+?)\*\*/.exec(line);
    if (numbered) {
      addTerm(numbered[1]);
    }
  }

  // Priority 2: Bolded proper nouns (names, locations, publications, concepts)
  const boldRe = /\*\*([A-Z][^*:\n]{1,38})\*\*/g;
  let match: RegExpExecArray | null;
  while ((match = boldRe.exec(markdown)) !== null) {
    addTerm(match[1]);
    if (terms.length >= limit) break;
  }

  return terms.slice(0, limit);
}

/**
 * Strict guard for AI proofreader edits: allows punctuation/ASR typo repairs
 * while rejecting paraphrasing, summarizing, or content deletion.
 */
export function validateProofreadEdit(
  originalText: string,
  editedText: string
): { accepted: boolean; reason?: string } {
  const orig = originalText.trim();
  const edited = editedText.trim();
  if (!edited) {
    return { accepted: false, reason: "empty edit" };
  }
  if (orig === edited) {
    return { accepted: false, reason: "unchanged" };
  }

  const origTokens = orig.split(/\s+/).filter(Boolean);
  const editTokens = edited.split(/\s+/).filter(Boolean);
  const maxDelta = Math.max(2, Math.ceil(origTokens.length * 0.2));
  if (Math.abs(editTokens.length - origTokens.length) > maxDelta) {
    return {
      accepted: false,
      reason: `word count delta ${Math.abs(editTokens.length - origTokens.length)} exceeds max ${maxDelta}`,
    };
  }

  const origSet = new Set(origTokens.map(normalizeTokenForAlign).filter(Boolean));
  const editSet = new Set(editTokens.map(normalizeTokenForAlign).filter(Boolean));
  let intersection = 0;
  for (const tok of origSet) {
    if (editSet.has(tok)) intersection += 1;
  }
  const union = origSet.size + editSet.size - intersection;
  const jaccard = union > 0 ? intersection / union : 1;
  if (jaccard < 0.72) {
    return {
      accepted: false,
      reason: `word-set Jaccard ${jaccard.toFixed(2)} below 0.72`,
    };
  }

  return { accepted: true };
}
