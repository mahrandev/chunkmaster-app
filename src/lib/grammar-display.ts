export type FormulaGroupKind = "positive" | "negative" | "question" | "note";

export interface ParsedFormulaGroup {
  raw: string;
  kind: FormulaGroupKind;
  label?: string;
  main: string;
  tokens: string[];
  examples: string[];
}

export interface TransformationPair {
  from: string;
  to: string;
}

export interface ParsedExplanation {
  bullets: string[];
  transformations: TransformationPair[];
}

export type ExplanationTokenTone =
  | "plain"
  | "warning"
  | "emphasis"
  | "suffix"
  | "arrow";

export interface ExplanationToken {
  text: string;
  tone: ExplanationTokenTone;
}

export interface HighlightSegment {
  text: string;
  highlighted: boolean;
}

export interface HighlightResult {
  segments: HighlightSegment[];
  matched: boolean;
}

const ABBREVIATIONS = [
  "a.m.",
  "p.m.",
  "e.g.",
  "i.e.",
  "etc.",
  "Mr.",
  "Mrs.",
  "Ms.",
  "Dr.",
  "St.",
] as const;

const QUESTION_START_RE =
  /^(wh-word|how (many|much|long|often)|did \+|do\/does|am \/ is \/ are \+ subject|can \+ subject|could i)/i;

const NEGATIVE_RE =
  /\b(don't|doesn't|didn't|won't|can't|couldn't|hasn't|haven't|hadn't|mustn't|no one|nobody|nothing|nowhere|never|negative)\b|\bdo not\b/i;

const NOTE_START_RE = /^(add |tip|note|for \+|use |pronoun \+)/i;

const LABEL_PREFIX_RE = /^([^:+?]{2,44}):\s+(.+)$/;

const LONG_PAREN_RE = /\(([^()]+)\)/g;

const ARROW_PAIR_RE =
  /([A-Za-z][A-Za-z' -]{0,20}?)\s*(?:->|→)\s*([A-Za-z][A-Za-z' -]{0,24}?)(?=[,;.)\n]|(?:\s+and\s+)|(?:\s+و\s+)|$)/g;

const LEADING_CONJUNCTION_RE = /^(?:and|or|و)\s+/i;

const INLINE_TOKEN_RE =
  /(->|→|\bIN PROGRESS\b|\b(?:NEVER|NOT|NO)\b|\b(?:ALWAYS|BEFORE)\b|(?:^|[\s(])(-(?:ed|ing|es|ies|ves|er|est|s)\b))/g;

function extractLongExampleParen(input: string): {
  core: string;
  examples: string[];
} {
  const examples: string[] = [];
  const core = input.replace(LONG_PAREN_RE, (fullMatch, inner: string) => {
    const commaCount = (inner.match(/,/g) ?? []).length;
    const hasOperator =
      inner.includes("+") || inner.includes("->") || inner.includes("→");

    if (commaCount < 3 || hasOperator) {
      return fullMatch;
    }

    const items = inner
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    if (items.length < 4) {
      return fullMatch;
    }

    examples.push(...items);
    return "";
  });

  const normalizedCore = core
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([:,.;?])/g, "$1")
    .trim();

  return { core: normalizedCore || input.trim(), examples };
}

function classifyFormulaKind(
  rawTrimmed: string,
  label?: string
): FormulaGroupKind {
  if (
    rawTrimmed.endsWith("?") ||
    label?.toLowerCase().includes("question") ||
    QUESTION_START_RE.test(rawTrimmed)
  ) {
    return "question";
  }

  if (
    !rawTrimmed.includes("(+ not)") &&
    !/negative\s*\/\s*questions?/i.test(rawTrimmed) &&
    NEGATIVE_RE.test(rawTrimmed)
  ) {
    return "negative";
  }

  if (
    NOTE_START_RE.test(rawTrimmed) ||
    rawTrimmed.includes("->") ||
    rawTrimmed.includes("→")
  ) {
    return "note";
  }

  return "positive";
}

export function parseFormulaGroup(rawGroup: string): ParsedFormulaGroup {
  const raw = rawGroup.trim();
  if (!raw) {
    return {
      raw: "",
      kind: "positive",
      main: "",
      tokens: [],
      examples: [],
    };
  }

  const { core, examples } = extractLongExampleParen(raw);
  const labelMatch = core.match(LABEL_PREFIX_RE);
  const label = labelMatch ? labelMatch[1].trim() : undefined;
  const main = (labelMatch ? labelMatch[2] : core).trim();
  const tokens = main
    .split(/\s+\+\s+/)
    .map((token) => token.trim())
    .filter(Boolean);

  return {
    raw,
    kind: classifyFormulaKind(raw, label),
    ...(label ? { label } : {}),
    main,
    tokens: tokens.length > 0 ? tokens : [main],
    examples,
  };
}

function protectPunctuation(text: string): {
  protectedText: string;
  restore: (value: string) => string;
} {
  const replacements: string[] = [];
  let protectedText = text.replace(/\.\.\./g, (match) => {
    const token = `\uE000${replacements.length}\uE001`;
    replacements.push(match);
    return token;
  });

  for (const abbr of ABBREVIATIONS) {
    const escaped = abbr.replace(/\./g, "\\.");
    const re = new RegExp(`(?<![A-Za-z])${escaped}`, "gi");
    protectedText = protectedText.replace(re, (match) => {
      const token = `\uE000${replacements.length}\uE001`;
      replacements.push(match);
      return token;
    });
  }

  return {
    protectedText,
    restore: (value: string) =>
      value.replace(/\uE000(\d+)\uE001/g, (_, idx) => {
        return replacements[Number(idx)] ?? "";
      }),
  };
}

function extractArrowPairs(text: string): TransformationPair[] {
  const matches: TransformationPair[] = [];
  const seen = new Set<string>();
  const re = new RegExp(ARROW_PAIR_RE.source, "g");

  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    const from = match[1].trim().replace(LEADING_CONJUNCTION_RE, "").trim();
    const to = match[2].trim().replace(/[.,;]+$/, "").trim();
    if (!from || !to) continue;

    const key = `${from.toLowerCase()}->${to.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    matches.push({ from, to });
  }

  return matches;
}

function shortenArrowListBullet(bullet: string): string {
  const colonIdx = bullet.indexOf(":");
  if (colonIdx <= 0) return bullet;

  const before = bullet.slice(0, colonIdx).trim();
  const after = bullet.slice(colonIdx + 1).trim();
  if (!before || !after) return bullet;

  const pairs = extractArrowPairs(after);
  if (pairs.length < 2) return bullet;

  const re = new RegExp(ARROW_PAIR_RE.source, "g");
  let coveredChars = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(after)) !== null) {
    coveredChars += match[0].length;
  }

  const remainder = after
    .replace(new RegExp(ARROW_PAIR_RE.source, "g"), " ")
    .replace(/[,;.\s]+/g, " ")
    .replace(/\b(?:and|or)\b/gi, " ")
    .replace(/(?:^|\s)و(?:\s|$)/g, " ")
    .trim();

  if (coveredChars / after.length >= 0.7 || remainder.length <= 4) {
    return `${before}:`;
  }

  return bullet;
}

export function parseExplanation(text: string): ParsedExplanation {
  const trimmed = text.trim();
  if (!trimmed) {
    return { bullets: [], transformations: [] };
  }

  const { protectedText, restore } = protectPunctuation(trimmed);
  const rawBullets = protectedText
    .split(/(?=\(\d+\)\s+)|(?<=[.!?؟])\s+(?=[A-Za-z\u0600-\u06FF("«\u201C0-9])/)
    .map((part) => restore(part).trim())
    .filter(Boolean);

  const transformations = extractArrowPairs(trimmed);
  if (transformations.length < 2) {
    return {
      bullets: rawBullets.length > 0 ? rawBullets : [trimmed],
      transformations: [],
    };
  }

  const bullets = rawBullets.map(shortenArrowListBullet);
  return {
    bullets: bullets.length > 0 ? bullets : [trimmed],
    transformations,
  };
}

export function tokenizeExplanationBullet(bullet: string): ExplanationToken[] {
  if (!bullet) return [];

  const tokens: ExplanationToken[] = [];
  const re = new RegExp(INLINE_TOKEN_RE.source, "g");
  let lastIndex = 0;

  const pushPlain = (text: string) => {
    if (!text) return;
    const prev = tokens[tokens.length - 1];
    if (prev && prev.tone === "plain") {
      prev.text += text;
    } else {
      tokens.push({ text, tone: "plain" });
    }
  };

  let match: RegExpExecArray | null;
  while ((match = re.exec(bullet)) !== null) {
    const start = match.index;
    const full = match[0];
    const suffix = match[2];

    if (start > lastIndex) {
      pushPlain(bullet.slice(lastIndex, start));
    }

    if (full === "->" || full === "→") {
      tokens.push({ text: "→", tone: "arrow" });
    } else if (suffix) {
      const prefixLen = full.length - suffix.length;
      if (prefixLen > 0) {
        pushPlain(full.slice(0, prefixLen));
      }
      tokens.push({ text: suffix, tone: "suffix" });
    } else if (full === "NEVER" || full === "NOT" || full === "NO") {
      tokens.push({ text: full, tone: "warning" });
    } else {
      tokens.push({ text: full, tone: "emphasis" });
    }

    lastIndex = start + full.length;
  }

  if (lastIndex < bullet.length) {
    pushPlain(bullet.slice(lastIndex));
  }

  return tokens;
}

export function splitHighlightedSentence(
  sentence: string,
  highlight: string
): HighlightResult {
  const safeSentence = sentence ?? "";
  const safeHighlight = highlight?.trim() ?? "";

  if (!safeSentence || !safeHighlight) {
    return {
      segments: safeSentence ? [{ text: safeSentence, highlighted: false }] : [],
      matched: false,
    };
  }

  const lowerSentence = safeSentence.toLowerCase();
  const exactIndex = lowerSentence.indexOf(safeHighlight.toLowerCase());

  if (exactIndex >= 0) {
    const end = exactIndex + safeHighlight.length;
    const segments: HighlightSegment[] = [];
    if (exactIndex > 0) {
      segments.push({ text: safeSentence.slice(0, exactIndex), highlighted: false });
    }
    segments.push({ text: safeSentence.slice(exactIndex, end), highlighted: true });
    if (end < safeSentence.length) {
      segments.push({ text: safeSentence.slice(end), highlighted: false });
    }
    return { segments, matched: true };
  }

  const parts = safeHighlight
    .split(/\s*(?:\.\.\.|…)\s*/)
    .map((part) => part.trim())
    .filter(Boolean);

  const ranges: Array<[number, number]> = [];
  let cursor = 0;

  for (const part of parts) {
    const lowerPart = part.toLowerCase();
    let idx = lowerSentence.indexOf(lowerPart, cursor);
    if (idx < 0) {
      idx = lowerSentence.indexOf(lowerPart);
    }
    if (idx < 0) continue;

    const end = idx + part.length;
    ranges.push([idx, end]);
    if (end > cursor) {
      cursor = end;
    }
  }

  if (ranges.length === 0) {
    return {
      segments: [{ text: safeSentence, highlighted: false }],
      matched: false,
    };
  }

  ranges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const range of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && range[0] <= prev[1]) {
      prev[1] = Math.max(prev[1], range[1]);
    } else {
      merged.push([range[0], range[1]]);
    }
  }

  const segments: HighlightSegment[] = [];
  let pos = 0;
  for (const [start, end] of merged) {
    if (start > pos) {
      segments.push({ text: safeSentence.slice(pos, start), highlighted: false });
    }
    segments.push({ text: safeSentence.slice(start, end), highlighted: true });
    pos = end;
  }
  if (pos < safeSentence.length) {
    segments.push({ text: safeSentence.slice(pos), highlighted: false });
  }

  return { segments, matched: true };
}
