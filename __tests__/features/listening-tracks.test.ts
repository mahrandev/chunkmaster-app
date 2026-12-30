import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { findListeningTrack, LISTENING_TRACKS } from "@/data/listening-tracks";
import { prepareListeningQuiz } from "@/lib/listening-quiz";

const EXPECTED_COUNTS = {
  A1: 24,
  A2: 24,
  B1: 24,
  B2: 24,
} as const;

describe("Phase 5B Listening Tracks registry & MP3 assets (96 tracks A1-B2)", () => {
  it("prevents passing any lesson by choosing one position while preserving the correct answer", () => {
    for (const track of LISTENING_TRACKS) {
      const source = structuredClone(track.comprehensionQuestions);
      const quiz = prepareListeningQuiz(track.comprehensionQuestions);
      const counts = [0, 0, 0, 0];
      quiz.forEach(({ options, correctIndex }, i) => {
        const original = source[i];
        expect(options[correctIndex]).toBe(original.options[original.correctIndex]);
        expect([...options].sort()).toEqual([...original.options].sort());
        counts[correctIndex]++;
      });
      expect(track.comprehensionQuestions).toEqual(source);
      expect(Math.max(...counts), track.id).toBeLessThanOrEqual(Math.ceil(source.length / 4));
      expect(Math.max(...counts) / source.length, track.id).toBeLessThan(0.8);
    }
  });

  it("contains exactly 96 ordered tracks across A1-B2 (24 A1, 24 A2, 24 B1, 24 B2) with zero C1 tracks", () => {
    expect(LISTENING_TRACKS).toHaveLength(96);

    for (const [level, count] of Object.entries(EXPECTED_COUNTS)) {
      const levelTracks = LISTENING_TRACKS.filter((item) => item.level === level);
      expect(levelTracks, `Unexpected track count for ${level}`).toHaveLength(count);

      for (let idx = 0; idx < count; idx += 1) {
        const expectedId = `${level.toLowerCase()}-listening-${String(idx + 1).padStart(2, "0")}`;
        const found = levelTracks.find((item) => item.id === expectedId);
        expect(found, `Missing track: ${expectedId}`).toBeDefined();
        expect(found?.orderInLevel).toBe(idx + 1);
      }
    }

    expect(
      LISTENING_TRACKS.every((item) => ["A1", "A2", "B1", "B2"].includes(item.level))
    ).toBe(true);

    expect(findListeningTrack("a1-listening-01")?.id).toBe("a1-listening-01");
    expect(findListeningTrack("a1-listening-24")?.id).toBe("a1-listening-24");
    expect(findListeningTrack("b1-listening-24")?.id).toBe("b1-listening-24");
    expect(findListeningTrack("b2-listening-08")?.id).toBe("b2-listening-08");
    expect(findListeningTrack("b2-listening-24")?.id).toBe("b2-listening-24");
    expect(findListeningTrack("nonexistent")).toBeUndefined();

    const track01 = findListeningTrack("a1-listening-01");
    const q5 = track01?.comprehensionQuestions.find((q) => q.id === "a1-01-q5");
    expect(q5?.questionEn).toContain("How does Adam form a question about Nora's sister?");
    expect(q5?.questionEn).not.toContain("How does Nora form a question about Adam's sister?");

    const track06 = findListeningTrack("a1-listening-06");
    expect(track06?.segments.some((s) => /\ba group of boys are\b/i.test(s.text))).toBe(false);

    const b208 = findListeningTrack("b2-listening-08");
    expect(b208?.segments[1]?.translationAr).toContain("نورا");
  });

  it("ensures every track has a valid MP3 asset, monotonic dialogue segments, grammar focus, keyChunks, and quiz", () => {
    for (const track of LISTENING_TRACKS) {
      expect(track.audioUrl).toBe(`/audio/listening/${track.id}.mp3`);

      const mp3Path = path.join(
        process.cwd(),
        "public",
        "audio",
        "listening",
        `${track.id}.mp3`
      );
      expect(fs.existsSync(mp3Path), `Missing MP3 file: ${mp3Path}`).toBe(true);
      expect(
        fs.statSync(mp3Path).size,
        `MP3 file too small: ${mp3Path}`
      ).toBeGreaterThan(10_000);

      expect(track.durationSec).toBeGreaterThanOrEqual(30);
      expect(track.durationSec).toBeLessThanOrEqual(180);

      expect(track.speakers.length).toBeGreaterThanOrEqual(2);
      expect(track.speakers.length).toBeLessThanOrEqual(4);
      const speakerIds = new Set(track.speakers.map((s) => s.id));
      for (const speaker of track.speakers) {
        expect(speaker.voice.trim().length).toBeGreaterThan(0);
        expect(speaker.name.trim().length).toBeGreaterThan(0);
        expect(speaker.roleEn.trim().length).toBeGreaterThan(0);
        expect(speaker.roleAr.trim().length).toBeGreaterThan(0);
      }

      expect(track.segments.length).toBeGreaterThanOrEqual(6);
      track.segments.forEach((seg, segIdx) => {
        expect(speakerIds.has(seg.speaker), `${track.id} unknown speaker ${seg.speaker}`).toBe(true);
        expect(seg.startSec).toBeLessThan(seg.endSec);
        if (segIdx > 0) {
          expect(seg.startSec).toBeGreaterThanOrEqual(
            track.segments[segIdx - 1].endSec
          );
        }
        expect(seg.text.trim().length).toBeGreaterThan(0);
        expect(seg.translationAr.trim().length).toBeGreaterThan(0);
      });

      expect(track.keyChunks.length).toBeGreaterThanOrEqual(6);
      expect(track.keyChunks.length).toBeLessThanOrEqual(12);
      for (const item of track.keyChunks) {
        expect(item.chunk.trim().length).toBeGreaterThan(0);
        expect(item.ipa.trim().length).toBeGreaterThan(0);
        expect(item.meaningEn.trim().length).toBeGreaterThan(0);
        expect(item.meaningAr.trim().length).toBeGreaterThan(0);
        expect(item.example.trim().length).toBeGreaterThan(0);
      }

      expect(track.grammarFocus.examplesFromDialogue.length).toBeGreaterThanOrEqual(1);
      expect(track.grammarFocus.roleEn.trim().length).toBeGreaterThan(10);
      expect(track.grammarFocus.roleEn).not.toMatch(/[\u0600-\u06FF]/);
      expect(track.grammarFocus.roleAr.trim().length).toBeGreaterThan(10);
      expect(track.grammarFocus.roleAr).toMatch(/[\u0600-\u06FF]/);
      expect(track.grammarFocus.explanationEn?.trim().length).toBeGreaterThan(10);
      expect(track.grammarFocus.explanationEn).not.toMatch(/[\u0600-\u06FF]/);
      for (const ex of track.grammarFocus.examplesFromDialogue) {
        expect(ex.noteEn?.trim().length).toBeGreaterThan(5);
        expect(ex.noteEn).not.toMatch(/[\u0600-\u06FF]/);
        expect(Number.isInteger(ex.segmentIndex)).toBe(true);
        expect(ex.segmentIndex).toBeGreaterThanOrEqual(0);
        expect(ex.segmentIndex).toBeLessThan(track.segments.length);

        const segTextLower = track.segments[ex.segmentIndex].text.toLowerCase();
        const highlightParts = ex.highlight
          .split(/\.{3}|…/)
          .map((part) => part.trim().toLowerCase())
          .filter(Boolean);
        expect(highlightParts.length).toBeGreaterThanOrEqual(1);
        for (const part of highlightParts) {
          expect(
            segTextLower.includes(part),
            `${track.id} seg[${ex.segmentIndex}] missing highlight fragment "${part}" in "${track.segments[ex.segmentIndex].text}"`
          ).toBe(true);
        }
      }

      // Titles must remain purely situational without parenthetical grammar tags or Q1 spoilers
      expect(track.titleEn).not.toMatch(/[()]/);
      expect(track.titleAr).not.toMatch(/[()]/);
      expect(track.titleAr).not.toContain("كان القطار قد غادر");

      // Card metadata: concise rule-only title and a short situation summary (not the long grammar formula)
      expect(track.shortTopicEn.trim().length).toBeGreaterThan(0);
      expect(track.shortTopicAr.trim().length).toBeGreaterThan(0);
      expect(track.shortScenarioEn.trim().length).toBeGreaterThan(0);
      expect(track.shortScenarioAr.trim().length).toBeGreaterThan(0);
      expect(track.shortTopicEn.length).toBeLessThanOrEqual(40);
      expect(track.shortTopicAr.length).toBeLessThanOrEqual(40);
      expect(track.shortScenarioEn.length).toBeLessThanOrEqual(95);
      expect(track.shortScenarioAr.length).toBeLessThanOrEqual(85);
      expect(track.shortTopicEn).not.toMatch(/[()]/);
      expect(track.shortTopicAr).not.toMatch(/[()]/);
      expect(track.shortTopicEn).not.toMatch(/[\u0600-\u06FF]/);
      expect(track.shortScenarioEn).not.toMatch(/[\u0600-\u06FF]/);
      expect(track.shortTopicAr).not.toMatch(/[A-Za-z]/);
      expect(track.shortScenarioAr).not.toMatch(/[A-Za-z]/);

      expect(track.comprehensionQuestions.length).toBeGreaterThanOrEqual(4);
      expect(track.comprehensionQuestions.length).toBeLessThanOrEqual(7);
      for (const question of track.comprehensionQuestions) {
        expect(question.explanationEn?.trim().length).toBeGreaterThan(5);
        expect(question.explanationEn).not.toMatch(/[\u0600-\u06FF]/);
        expect(question.options).toHaveLength(4);
        const trimmedOptions = question.options.map((opt) => opt.trim());
        for (const opt of trimmedOptions) {
          expect(opt.length).toBeGreaterThan(0);
        }
        expect(new Set(trimmedOptions).size).toBe(4);
        expect(Number.isInteger(question.correctIndex)).toBe(true);
        expect(question.correctIndex).toBeGreaterThanOrEqual(0);
        expect(question.correctIndex).toBeLessThanOrEqual(3);
      }
      expect(
        track.comprehensionQuestions.some((question) => question.testsGrammar === true)
      ).toBe(true);

      expect("dictationSentences" in track).toBe(false);
    }
  });

  it("gives every track a unique concise situation summary so gallery cards never repeat one generic hint", () => {
    expect(new Set(LISTENING_TRACKS.map((track) => track.shortScenarioEn)).size).toBe(
      LISTENING_TRACKS.length
    );
    expect(new Set(LISTENING_TRACKS.map((track) => track.shortScenarioAr)).size).toBe(
      LISTENING_TRACKS.length
    );

    for (const track of LISTENING_TRACKS) {
      expect(track.shortScenarioEn).not.toMatch(/Listen carefully first/i);
      expect(track.shortScenarioAr).not.toMatch(/استمع للحوار أولاً/);
    }
  });
});
