import { describe, expect, it } from "vitest";
import { LISTENING_TRACKS } from "@/data/listening-tracks";
import {
  parseExplanation,
  parseFormulaGroup,
  splitHighlightedSentence,
  tokenizeExplanationBullet,
} from "@/lib/grammar-display";

describe("parseFormulaGroup", () => {
  it("classifies positive, question, negative, and note groups accurately", () => {
    expect(parseFormulaGroup("Subject + am / is / are")).toEqual({
      raw: "Subject + am / is / are",
      kind: "positive",
      main: "Subject + am / is / are",
      tokens: ["Subject", "am / is / are"],
      examples: [],
    });

    expect(parseFormulaGroup("Did + subject + base verb?").kind).toBe("question");
    expect(
      parseFormulaGroup("Question: What would + subject + do if...?")
    ).toMatchObject({
      kind: "question",
      label: "Question",
      main: "What would + subject + do if...?",
    });

    expect(parseFormulaGroup("Subject + don't / doesn't + base verb").kind).toBe(
      "negative"
    );
    expect(
      parseFormulaGroup("Present: am/is/are (+ not) + past participle")
    ).toMatchObject({
      kind: "positive",
      label: "Present",
      tokens: ["am/is/are (+ not)", "past participle"],
    });

    expect(
      parseFormulaGroup("Add 'by + agent' only when needed").kind
    ).toBe("note");
  });

  it("extracts long comma-separated example parentheticals without breaking formulas", () => {
    const irregular = parseFormulaGroup(
      "Subject + irregular past (woke, drove, left, took, bought, ate, blew, saw, met, made, went, spent, found)"
    );
    expect(irregular.main).toBe("Subject + irregular past");
    expect(irregular.tokens).toEqual(["Subject", "irregular past"]);
    expect(irregular.examples).toEqual([
      "woke",
      "drove",
      "left",
      "took",
      "bought",
      "ate",
      "blew",
      "saw",
      "met",
      "made",
      "went",
      "spent",
      "found",
    ]);

    const separable = parseFormulaGroup(
      "Separable (turn off, pick up, put away, write down, take off, put on): verb + obj + particle OR verb + IT/THEM + particle"
    );
    expect(separable.label).toBe("Separable");
    expect(separable.main).toBe(
      "verb + obj + particle OR verb + IT/THEM + particle"
    );
    expect(separable.examples).toHaveLength(6);

    const arrowParen = parseFormulaGroup(
      "State (opinion / possession / inherent sense -> Simple only)"
    );
    expect(arrowParen.examples).toEqual([]);
    expect(arrowParen.kind).toBe("note");
  });
});

describe("parseExplanation", () => {
  it("returns a simple single sentence verbatim with no transformations", () => {
    const single =
      "Use am with I, is with one person or thing, and are with you, we, and they.";
    expect(parseExplanation(single)).toEqual({
      bullets: [single],
      transformations: [],
    });
  });

  it("protects abbreviations and splits numbered items cleanly", () => {
    const abbrev =
      "Meetings start at 9 a.m. in room 2 (e.g. chairs, desks, etc.). Bring your notes.";
    expect(parseExplanation(abbrev).bullets).toEqual([
      "Meetings start at 9 a.m. in room 2 (e.g. chairs, desks, etc.).",
      "Bring your notes.",
    ]);

    const wishTrack = LISTENING_TRACKS.find((t) => t.id === "b2-listening-04")!;
    const parsedWish = parseExplanation(wishTrack.grammarFocus.explanationEn!);
    expect(parsedWish.bullets.length).toBeGreaterThanOrEqual(4);
    expect(parsedWish.bullets.some((b) => b.startsWith("(1)"))).toBe(true);
    expect(parsedWish.bullets.some((b) => b.startsWith("(2)"))).toBe(true);
    expect(parsedWish.bullets.some((b) => b.startsWith("(3)"))).toBe(true);
  });

  it("extracts arrow transformations and shortens duplicate lead-in bullets", () => {
    const irregular = LISTENING_TRACKS.find((t) => t.id === "a2-listening-01")!;
    const parsed = parseExplanation(irregular.grammarFocus.explanationEn!);
    expect(parsed.transformations.length).toBeGreaterThanOrEqual(8);
    expect(parsed.transformations).toContainEqual({
      from: "wake",
      to: "woke",
    });
    expect(parsed.transformations).toContainEqual({
      from: "find",
      to: "found",
    });
    expect(parsed.bullets).toContain("Instead, their form changes:");

    const reported = LISTENING_TRACKS.find((t) => t.id === "b1-listening-04")!;
    const parsedReported = parseExplanation(
      reported.grammarFocus.explanationEn!
    );
    expect(parsedReported.transformations).toContainEqual({
      from: "will",
      to: "would",
    });
    expect(parsedReported.bullets).toContain(
      "When reporting past speech, shift verbs one step back:"
    );
  });
});

describe("tokenizeExplanationBullet", () => {
  it("tags warning words, emphasis words, suffixes, and arrows without altering plain text", () => {
    const tokens = tokenizeExplanationBullet(
      "Add -ed and ALWAYS avoid NEVER using -> forms."
    );
    expect(tokens).toContainEqual({ text: "-ed", tone: "suffix" });
    expect(tokens).toContainEqual({ text: "ALWAYS", tone: "emphasis" });
    expect(tokens).toContainEqual({ text: "NEVER", tone: "warning" });
    expect(tokens).toContainEqual({ text: "→", tone: "arrow" });
  });
});

describe("splitHighlightedSentence", () => {
  it("highlights exact and ellipsis multi-part spans while preserving casing", () => {
    const exact = splitHighlightedSentence(
      "Oh, I Woke up early and drove to Fayoum.",
      "woke up early and drove"
    );
    expect(exact.matched).toBe(true);
    expect(exact.segments.filter((s) => s.highlighted)).toEqual([
      { text: "Woke up early and drove", highlighted: true },
    ]);

    const multi = splitHighlightedSentence(
      "Oh no! Help me put everything in this box, and we can return it to them later.",
      "Help me ... return it to them"
    );
    expect(multi.matched).toBe(true);
    expect(
      multi.segments.filter((s) => s.highlighted).map((s) => s.text)
    ).toEqual(["Help me", "return it to them"]);
    expect(multi.segments.map((s) => s.text).join("")).toBe(
      "Oh no! Help me put everything in this box, and we can return it to them later."
    );

    const missing = splitHighlightedSentence(
      "Hello neighbor.",
      "not present anywhere"
    );
    expect(missing.matched).toBe(false);
    expect(missing.segments).toEqual([
      { text: "Hello neighbor.", highlighted: false },
    ]);
  });
});

describe("All 96 LISTENING_TRACKS grammar corpus regression", () => {
  it("parses every formula, explanation, and dialogue highlight cleanly", () => {
    expect(LISTENING_TRACKS.length).toBeGreaterThanOrEqual(96);

    for (const track of LISTENING_TRACKS) {
      const groups = track.grammarFocus.patternFormula
        .split(" | ")
        .map(parseFormulaGroup);
      expect(groups.length, track.id).toBeGreaterThanOrEqual(1);
      for (const group of groups) {
        expect(group.tokens.length, track.id).toBeGreaterThanOrEqual(1);
      }

      const enParsed = parseExplanation(
        track.grammarFocus.explanationEn || track.grammarFocus.explanationAr
      );
      const arParsed = parseExplanation(track.grammarFocus.explanationAr);
      expect(enParsed.bullets.length, track.id).toBeGreaterThanOrEqual(1);
      expect(arParsed.bullets.length, track.id).toBeGreaterThanOrEqual(1);

      for (const ex of track.grammarFocus.examplesFromDialogue) {
        const seg = track.segments[ex.segmentIndex];
        expect(seg, `${track.id} segment ${ex.segmentIndex}`).toBeDefined();
        const highlighted = splitHighlightedSentence(seg.text, ex.highlight);
        expect(
          highlighted.matched,
          `${track.id}: "${ex.highlight}" in "${seg.text}"`
        ).toBe(true);
      }
    }
  });
});
