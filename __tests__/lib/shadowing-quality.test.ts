import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  SHADOWING_CLIPS,
  type ShadowingClip,
} from "@/data/shadowing-clips";
import {
  countCueSentences,
  countCueWords,
  validateShadowingClip,
} from "@/lib/shadowing-quality";
import {
  alignCuesToTimedWords,
  computeClipSyncHash,
  parseYouTubeTimedTextXml,
} from "@/lib/shadowing-sync-audit";

function makeClip(overrides: Partial<ShadowingClip> = {}): ShadowingClip {
  return {
    id: "sample_clip",
    titleEn: "Sample Clip",
    titleAr: "مقطع تجريبي",
    showTitle: "Sample Show",
    difficulty: "A2",
    durationSeconds: 10,
    thumbnailUrl: "https://i.ytimg.com/vi/abc123/hqdefault.jpg",
    descriptionEn: "Sample",
    descriptionAr: "تجريبي",
    source: {
      type: "youtube",
      videoId: "abc123",
      startSeconds: 0,
      endSeconds: 10,
    },
    cues: [
      {
        id: "c1",
        start: 0.5,
        end: 3.0,
        speaker: "Alex",
        en: "Good morning, how are you today?",
        ar: "صباح الخير، كيف حالك اليوم؟",
      },
      {
        id: "c2",
        start: 3.5,
        end: 6.0,
        speaker: "Sam",
        en: "I am doing great, thanks for asking!",
        ar: "أنا بخير جداً، شكراً لسؤالك!",
      },
    ],
    ...overrides,
  };
}

describe("shadowing-quality", () => {
  it("accepts clean single-speaker sentence-by-sentence cues", () => {
    const result = validateShadowingClip(makeClip());
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
  });

  it("rejects cues exceeding word limits (8 for A1/A2, 9 for B1/B2)", () => {
    const a1Clip = makeClip({
      difficulty: "A1",
      cues: [
        {
          id: "c1",
          start: 0.5,
          end: 3.5,
          speaker: "Pooh",
          en: "one two three four five six seven eight nine.",
          ar: "جملة طويلة جداً للاختبار هنا.",
        },
      ],
    });
    expect(countCueWords(a1Clip.cues[0].en)).toBe(9);
    const res = validateShadowingClip(a1Clip);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("Word count 9 > max 8"))).toBe(
      true
    );

    const b1Clip = makeClip({
      difficulty: "B1",
      cues: [
        {
          id: "c1",
          start: 0.5,
          end: 3.5,
          speaker: "Pooh",
          en: "one two three four five six seven eight nine ten.",
          ar: "جملة طويلة جداً للاختبار هنا.",
        },
      ],
    });
    expect(countCueWords(b1Clip.cues[0].en)).toBe(10);
    const resB1 = validateShadowingClip(b1Clip);
    expect(resB1.valid).toBe(false);
    expect(resB1.errors.some((e) => e.includes("Word count 10 > max 9"))).toBe(
      true
    );
  });

  it("rejects cues exceeding character limit, duration limit, or sentence count", () => {
    const clip = makeClip({
      cues: [
        {
          id: "c1",
          start: 0.5,
          end: 5.0,
          speaker: "Carl",
          en: "Wait. Everything happens super fast inside this very long subtitle line.",
          ar: "انتظر. كل شيء يحدث بسرعة كبيرة جداً.",
        },
      ],
    });
    expect(countCueSentences(clip.cues[0].en)).toBe(2);
    const res = validateShadowingClip(clip);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("Duration 4.50s > max 3.5s"))).toBe(
      true
    );
    expect(res.errors.some((e) => e.includes("Character count"))).toBe(true);
    expect(res.errors.some((e) => e.includes("Sentence count 2 > max 1"))).toBe(
      true
    );
  });

  it("ignores ellipses, common abbreviations, and numeric decimals when counting sentences", () => {
    expect(countCueSentences("Wait... Mr. Smith is here.")).toBe(1);
    expect(countCueSentences("Well... okay. Dr. Lee left!")).toBe(2);
    expect(countCueSentences("Damon's on-base, .324.")).toBe(1);
    expect(countCueSentences("1.092.")).toBe(1);
  });

  it("rejects multi-speaker labels and dialogue turn dashes", () => {
    const clip = makeClip({
      cues: [
        {
          id: "c1",
          start: 0.5,
          end: 3.0,
          speaker: "Simba & Timon",
          en: "Right. — Wrong!",
          ar: "صحيح. — خطأ!",
        },
      ],
    });
    const res = validateShadowingClip(clip);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("Multi-speaker label"))).toBe(true);
    expect(
      res.errors.some((e) => e.includes("Dialogue turn dash found in English"))
    ).toBe(true);
    expect(
      res.errors.some((e) => e.includes("Dialogue turn dash found in Arabic"))
    ).toBe(true);
  });

  it("rejects impossible speech rates (WPS)", () => {
    const tooFast = makeClip({
      cues: [
        {
          id: "c1",
          start: 1.0,
          end: 2.0,
          speaker: "Woody",
          en: "We have to leave this entire house right now please!",
          ar: "علينا مغادرة هذا المنزل كله الآن من فضلك!",
        },
      ],
    });
    const resFast = validateShadowingClip(tooFast);
    expect(resFast.valid).toBe(false);
    expect(resFast.errors.some((e) => e.includes("Speech rate"))).toBe(true);

    // Authentic rapid-fire short burst (<= 1.6s, <= 9.0 WPS) is permitted
    const rapidShort = makeClip({
      cues: [
        {
          id: "c1",
          start: 1.0,
          end: 1.9,
          speaker: "Dory",
          en: "you know what you gotta do?",
          ar: "هل تعرف ما يجب عليك فعله؟",
        },
      ],
    });
    expect(validateShadowingClip(rapidShort).valid).toBe(true);

    const tooSlow = makeClip({
      cues: [
        {
          id: "c1",
          start: 1.0,
          end: 5.0,
          speaker: "Carl",
          en: "Wait.",
          ar: "انتظر.",
        },
      ],
    });
    const resSlow = validateShadowingClip(tooSlow);
    expect(resSlow.valid).toBe(false);
    expect(resSlow.errors.some((e) => e.includes("Speech rate"))).toBe(true);
  });

  it("rejects durationSeconds mismatch with source window", () => {
    const clip = makeClip({ durationSeconds: 20 });
    const res = validateShadowingClip(clip);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("durationSeconds"))).toBe(true);
  });

  it("rejects clips with startSeconds > 0 and insufficient first-cue lead-in (< 0.30s)", () => {
    const clip = makeClip({
      source: {
        type: "youtube",
        videoId: "abc123",
        startSeconds: 10,
        endSeconds: 20,
      },
      cues: [
        {
          id: "c1",
          start: 10.1,
          end: 13.0,
          speaker: "Alex",
          en: "Good morning, how are you today?",
          ar: "صباح الخير، كيف حالك اليوم؟",
        },
      ],
    });
    const res = validateShadowingClip(clip);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("insufficient lead-in"))).toBe(true);
  });
});

describe("shadowing-sync-audit", () => {
  it("parses YouTube ASR timedtext XML with nested <s> word offsets and strips non-speech tags", () => {
    const xml = `<?xml version="1.0" encoding="utf-8" ?>
      <timedtext format="3">
        <body>
          <p t="1000" d="3000">[Music] <s t="0">Hello</s><s t="600"> there</s><s t="1200"> my</s><s t="1600"> friend</s></p>
          <p t="4500" d="2000">(laughter)</p>
        </body>
      </timedtext>`;
    const parsed = parseYouTubeTimedTextXml(xml);
    expect(parsed.events.length).toBe(1);
    expect(parsed.words.map((w) => w.norm)).toEqual([
      "hello",
      "there",
      "my",
      "friend",
    ]);
    expect(parsed.words[0].start).toBeCloseTo(1.0);
    expect(parsed.words[1].start).toBeCloseTo(1.6);
    expect(parsed.words[3].start).toBeCloseTo(2.6);
  });

  it("parses manual timedtext XML without <s> tags by interpolating words", () => {
    const xml = `<timedtext format="3"><body><p t="2000" d="2000">Turn right &amp; go left</p></body></timedtext>`;
    const parsed = parseYouTubeTimedTextXml(xml);
    expect(parsed.events.length).toBe(1);
    expect(parsed.words.length).toBe(4);
    expect(parsed.words[0].start).toBeCloseTo(2.0);
    expect(parsed.words[3].end).toBeCloseTo(4.0);
  });

  it("disambiguates repeated words monotonically across the clip timeline", () => {
    const timedWords = [
      { text: "Simba", norm: "simba", start: 10.0, end: 10.6 },
      { text: "look", norm: "look", start: 10.7, end: 11.1 },
      { text: "here", norm: "here", start: 11.2, end: 11.6 },
      { text: "okay", norm: "okay", start: 15.0, end: 15.5 },
      { text: "Simba", norm: "simba", start: 22.0, end: 22.6 },
      { text: "remember", norm: "remember", start: 22.8, end: 23.4 },
      { text: "me", norm: "me", start: 23.5, end: 23.9 },
    ];
    const cues = [
      { id: "q1", start: 10.1, end: 11.7, speaker: "Mufasa", en: "Simba, look here.", ar: "سيمبا انظر هنا." },
      { id: "q2", start: 22.0, end: 24.0, speaker: "Mufasa", en: "Simba, remember me.", ar: "سيمبا تذكرني." },
    ];
    const alignment = alignCuesToTimedWords(cues, timedWords, 9, 25);
    expect(alignment.wordCoverage).toBe(1);
    expect(alignment.cues[0].ytStart).toBeCloseTo(10.0);
    expect(alignment.cues[1].ytStart).toBeCloseTo(22.0);
    expect(alignment.maxStartDriftSec).toBeLessThanOrEqual(0.15);
  });

  it("produces deterministic sync hashes sensitive to cue text, speaker, and timing", () => {
    const base = makeClip();
    const h1 = computeClipSyncHash(base);
    const h2 = computeClipSyncHash(base);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{16}$/);

    const shifted = makeClip({
      cues: [{ ...base.cues[0], start: 0.7 }, base.cues[1]],
    });
    expect(computeClipSyncHash(shifted)).not.toBe(h1);
  });

  it("ignores a single leading YouTube ASR boundary-rollover word across a pause", () => {
    const timedWords = [
      { text: "a", norm: "a", start: 54.13, end: 54.3 },
      { text: "king's", norm: "kings", start: 56.61, end: 57.5 },
      { text: "time", norm: "time", start: 57.61, end: 58.0 },
      { text: "rises", norm: "rises", start: 58.8, end: 59.3 },
    ];
    const cues = [
      {
        id: "lk_4",
        start: 56.61,
        end: 59.5,
        speaker: "Mufasa",
        en: "A king's time rises.",
        ar: "عهد الملك يرتفع.",
      },
    ];
    const alignment = alignCuesToTimedWords(cues, timedWords, 50, 62);
    expect(alignment.cues[0].ytStart).toBeCloseTo(56.61);
    expect(alignment.cues[0].startDriftSec).toBeCloseTo(0);
    expect(alignment.cues[0].endDriftSec).toBeCloseTo(0.2);
    expect(alignment.cues[0].trailingSilenceSec).toBeCloseTo(0.2);
  });

  it("detects missing trailing, leading, and mid speech via sourceWordRecall and uncoveredSpans", () => {
    // Regression modeled after finding_nemo_crush_exit_buddy missing Squirt's final line at 36.88-39.6s
    const timedWords = [
      { text: "Hey", norm: "hey", start: 4.5, end: 4.8 },
      { text: "watch", norm: "watch", start: 4.85, end: 5.15 },
      { text: "out", norm: "out", start: 5.2, end: 5.5 },
      { text: "Good", norm: "good", start: 32.72, end: 33.1 },
      { text: "afternoon", norm: "afternoon", start: 33.15, end: 33.8 },
      { text: "wait", norm: "wait", start: 34.0, end: 34.3 },
      { text: "Okay", norm: "okay", start: 36.88, end: 37.2 },
      { text: "crank", norm: "crank", start: 37.3, end: 37.7 },
      { text: "a", norm: "a", start: 37.75, end: 37.85 },
      { text: "hard", norm: "hard", start: 37.9, end: 38.2 },
      { text: "cut", norm: "cut", start: 38.25, end: 38.6 },
    ];
    const cues = [
      {
        id: "c1",
        start: 32.72,
        end: 34.6,
        speaker: "Squirt",
        en: "Good afternoon!",
        ar: "مساء الخير!",
      },
      {
        id: "c2",
        start: 34.8,
        end: 35.8,
        speaker: "Squirt",
        en: "Wait.",
        ar: "انتظر.",
      },
    ];
    const alignment = alignCuesToTimedWords(cues, timedWords, 4, 40);
    expect(alignment.wordCoverage).toBe(1);
    expect(alignment.sourceWordRecall).toBeLessThan(0.5);
    expect(alignment.uncoveredSpans.some((s) => s.position === "leading" && s.wordCount === 3)).toBe(true);
    expect(alignment.uncoveredSpans.some((s) => s.position === "trailing" && s.wordCount === 5)).toBe(true);
  });

  it("detects excessive internal pauses and lingering trailing silence", () => {
    const timedWords = [
      { text: "All", norm: "all", start: 5.2, end: 5.4 },
      { text: "right", norm: "right", start: 5.45, end: 5.8 },
      { text: "Get", norm: "get", start: 7.4, end: 7.7 },
      { text: "ready", norm: "ready", start: 7.75, end: 8.1 },
    ];
    const cues = [
      {
        id: "c1",
        start: 5.2,
        end: 9.2,
        speaker: "Crush",
        en: "All right get ready!",
        ar: "حسناً استعدوا!",
      },
    ];
    const alignment = alignCuesToTimedWords(cues, timedWords, 4, 10);
    expect(alignment.maxInternalPauseSec).toBeCloseTo(1.6);
    expect(alignment.worstPauseCueId).toBe("c1");
    expect(alignment.maxTrailingSilenceSec).toBeCloseTo(1.1);
    expect(alignment.worstTrailingCueId).toBe("c1");
    expect(alignment.maxEndDriftSec).toBeCloseTo(1.1);
  });

  it("matches hyphenated words, woah/whoa, and alright/all right cleanly", () => {
    const timedWords = [
      { text: "Alright", norm: "alright", start: 1.0, end: 1.4 },
      { text: "Woah", norm: "woah", start: 1.5, end: 1.9 },
      { text: "mind", norm: "mind", start: 2.0, end: 2.3 },
      { text: "destroying", norm: "destroying", start: 2.3, end: 2.8 },
    ];
    const cues = [
      {
        id: "c1",
        start: 1.0,
        end: 2.9,
        speaker: "Shifu",
        en: "All right, whoa, mind-destroying!",
        ar: "حسناً، مهلاً، مدمر للعقل!",
      },
    ];
    const alignment = alignCuesToTimedWords(cues, timedWords, 0, 4);
    expect(alignment.wordCoverage).toBe(1);
    expect(alignment.sourceWordRecall).toBe(1);
    expect(alignment.uncoveredSpans).toEqual([]);
  });
});

describe("SHADOWING_CLIPS corpus quality & sync manifest gate", () => {
  it("passes strict sentence-by-sentence quality checks on every clip", () => {
    const allErrors: string[] = [];
    for (const clip of SHADOWING_CLIPS) {
      const res = validateShadowingClip(clip);
      allErrors.push(...res.errors);
    }
    expect(allErrors).toEqual([]);
  });

  it("matches verified YouTube sync hashes in scripts/shadowing-sync-manifest.json with no missing or stale entries", () => {
    const manifestPath = path.resolve(
      process.cwd(),
      "scripts/shadowing-sync-manifest.json"
    );
    expect(fs.existsSync(manifestPath)).toBe(true);

    const manifest = JSON.parse(
      fs.readFileSync(manifestPath, "utf8")
    ) as Record<string, { syncHash: string }>;

    const clipIds = SHADOWING_CLIPS.map((c) => c.id).sort();
    const manifestIds = Object.keys(manifest).sort();
    expect(manifestIds).toEqual(clipIds);

    const mismatches: string[] = [];
    for (const clip of SHADOWING_CLIPS) {
      const expectedHash = computeClipSyncHash(clip);
      const actualHash = manifest[clip.id]?.syncHash;
      if (actualHash !== expectedHash) {
        mismatches.push(
          `${clip.id}: manifest=${actualHash ?? "MISSING"} != current=${expectedHash}`
        );
      }
    }
    expect(mismatches).toEqual([]);
  });
});
