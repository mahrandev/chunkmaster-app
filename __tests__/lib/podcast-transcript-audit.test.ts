import { describe, expect, it } from "vitest";
import type { PodcastTranscript } from "@/lib/podcast-loader";
import {
  applyDeterministicFixes,
  extractBibleKeyterms,
  lintPodcastTranscript,
  reconcileCueWords,
  validateProofreadEdit,
} from "@/lib/podcast-transcript-audit";

function makeTranscript(cues: PodcastTranscript["cues"], durationSec = 60): PodcastTranscript {
  return {
    slug: "test-ep",
    durationSec,
    cueCount: cues.length,
    cues,
  };
}

describe("podcast transcript audit linter & fixer", () => {
  it("flags glued times, glued words, duplicates, bad spacing, non-Latin hallucinations, and run-ons", () => {
    const t = makeTranscript([
      { id: "c1", startSec: 0, endSec: 5, text: "The call arrived at A9:00 AM sharp." },
      { id: "c2", startSec: 5, endSec: 10, text: "In 1969the investigation expanded." },
      { id: "c3", startSec: 10, endSec: 14, text: "He opened the the envelope slowly." },
      { id: "c4", startSec: 14, endSec: 18, text: "Hello ,world!How are you  doing?" },
      { id: "c5", startSec: 18, endSec: 22, text: "Strange noise 你好 echoed down the hall." },
      {
        id: "c6",
        startSec: 22,
        endSec: 34,
        text: "calling the shots Four days later on August 4th 1969 the stranger gave himself a name that would haunt California forever Another letter arrived opening with the line",
      },
    ]);

    const issues = lintPodcastTranscript(t);
    const byCue = new Map(issues.map((i) => [i.cueId, i.code]));
    expect(byCue.get("c1")).toBe("glued-alnum-time");
    expect(byCue.get("c2")).toBe("glued-alnum-time");
    expect(byCue.get("c3")).toBe("duplicate-word");
    expect(byCue.get("c4")).toBe("bad-spacing-punctuation");
    expect(byCue.get("c5")).toBe("non-latin-hallucination");
    expect(byCue.get("c6")).toBe("missing-punctuation-runon");
  });

  it("allows legitimate alphanumeric terms, ordinals, decades, calibers, and times", () => {
    const t = makeTranscript([
      {
        id: "c1",
        startSec: 0,
        endSec: 6,
        text: "On July 5th, 1969, at 12:40 a.m., a 9mm Luger was reported in the 1960s.",
        words: [
          ["On", 0, 0.2],
          ["July", 0.2, 0.6],
          ["5th,", 0.6, 0.9],
          ["1969,", 0.9, 1.5],
          ["at", 1.5, 1.7],
          ["12:40", 1.7, 2.3],
          ["a.m.,", 2.3, 2.7],
          ["a", 2.7, 2.8],
          ["9mm", 2.8, 3.2],
          ["Luger", 3.2, 3.6],
          ["was", 3.6, 3.9],
          ["reported", 3.9, 4.4],
          ["in", 4.4, 4.6],
          ["the", 4.6, 4.8],
          ["1960s.", 4.8, 5.8],
        ],
      },
      {
        id: "c2",
        startSec: 6,
        endSec: 12,
        text: "Fans remembered C-3PO, Z408, B1 English, and a 408-symbol cipher.",
        words: [
          ["Fans", 6, 6.4],
          ["remembered", 6.4, 7.1],
          ["C-3PO,", 7.1, 7.9],
          ["Z408,", 7.9, 8.6],
          ["B1", 8.6, 9.0],
          ["English,", 9.0, 9.6],
          ["and", 9.6, 9.9],
          ["a", 9.9, 10.1],
          ["408-symbol", 10.1, 11.0],
          ["cipher.", 11.0, 11.8],
        ],
      },
    ]);

    expect(lintPodcastTranscript(t, { requireWords: true })).toEqual([]);
  });

  it("flags timing anomalies and missing word timings when required", () => {
    const t = makeTranscript([
      { id: "c1", startSec: 2, endSec: 6, text: "First cue." },
      {
        id: "c2",
        startSec: 5,
        endSec: 9,
        text: "Overlapping cue.",
        words: [["Overlapping", 5, 6]],
      },
    ]);
    const issues = lintPodcastTranscript(t, { requireWords: true });
    expect(issues.some((i) => i.cueId === "c1" && i.code === "missing-words")).toBe(true);
    expect(issues.some((i) => i.cueId === "c2" && i.code === "timing-anomaly")).toBe(true);
  });

  it("deterministically fixes A9:00 AM, duplicate words, and spacing while keeping words synced", () => {
    const t = makeTranscript([
      {
        id: "c1",
        startSec: 0,
        endSec: 6,
        text: "At A9:00 AM  he read the the  file ,quickly.",
        words: [
          ["At", 0, 0.3],
          ["A9:00", 0.3, 1.0],
          ["AM", 1.0, 1.4],
          ["he", 1.5, 1.8],
          ["read", 1.8, 2.2],
          ["the", 2.2, 2.5],
          ["the", 2.5, 2.8],
          ["file", 2.9, 3.6],
          [",quickly.", 3.7, 5.5],
        ],
      },
    ]);

    const { transcript, changes } = applyDeterministicFixes(t);
    expect(changes).toHaveLength(1);
    expect(transcript.cues[0].text).toBe("At 9:00 AM he read the file, quickly.");
    expect(transcript.cues[0].words?.length).toBe(
      transcript.cues[0].text.split(/\s+/).length
    );
    expect(lintPodcastTranscript(transcript, { requireWords: true })).toEqual([]);
  });

  it("reconciles word timings accurately across 1-to-1, split, and merge edits", () => {
    const orig = [
      ["We", 1.0, 1.3] as const,
      ["arrived", 1.3, 1.9] as const,
      ["at9:00", 1.9, 2.6] as const,
      ["AM", 2.6, 3.0] as const,
    ];

    const split = reconcileCueWords(orig, "We arrived at 9:00 AM.", 1.0, 3.2);
    expect(split.map((w) => w[0])).toEqual(["We", "arrived", "at", "9:00", "AM."]);
    expect(split[0][1]).toBe(1.0);
    expect(split[1][1]).toBe(1.3);
    expect(split[4][1]).toBe(2.6);
    expect(split[2][1]).toBeGreaterThanOrEqual(1.9);
    expect(split[3][1]).toBeGreaterThanOrEqual(split[2][1]);
  });

  it("accepts small ASR/punctuation proofread edits and rejects paraphrasing", () => {
    expect(
      validateProofreadEdit(
        "The call arrived at A9:00 AM in Vallejo",
        "The call arrived at 9:00 AM in Vallejo."
      ).accepted
    ).toBe(true);

    expect(
      validateProofreadEdit(
        "The call arrived at nine in the morning in Vallejo",
        "Someone phoned the police station early that day."
      ).accepted
    ).toBe(false);
  });

  it("extracts target phrases and proper nouns from Documentary Bible markdown", () => {
    const md = `
## THE 10 TARGET PHRASES (B1–B2)
1. **send chills down your spine**
2. **call the shots**
## ACT 1 — COLD OPEN
- **Setting the Scene:** Dispatcher **Nancy Slover** worked in **Vallejo Police Department**.
- **The Pick-Up:** Survivor **Michael Mageau** spoke later.
`;
    const terms = extractBibleKeyterms(md);
    expect(terms).toContain("send chills down your spine");
    expect(terms).toContain("call the shots");
    expect(terms).toContain("Nancy Slover");
    expect(terms).toContain("Michael Mageau");
    expect(terms).not.toContain("Setting the Scene");
    expect(terms).not.toContain("The Pick-Up");
  });
});
