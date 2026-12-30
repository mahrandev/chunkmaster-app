import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CHAPTERS_FILE_BY_ID,
  READING_LIBRARY_METADATA,
} from "@/data/reading-library";
import {
  findReadingChapterAudio,
  READING_AUDIO_MANIFEST,
  resolveReadingAudioUrl,
} from "@/data/reading-audio-manifest";

const CDN_BOOKS = new Set([
  "alice_wonderland",
  "jekyll_and_hyde",
  "call_of_the_wild",
  "great_gatsby",
  "frankenstein",
]);
const TEXT_ONLY_BOOKS = new Set([
  "white_fang",
  "time_machine",
  "heart_of_darkness",
  "dorian_gray",
  "great_expectations",
  "pride_and_prejudice",
  "secret_garden_a1",
  "tom_sawyer_a2",
  "wizard_of_oz_a2",
  "anne_green_gables_a2",
]);

describe("Pre-generated reading audiobook manifest (24/34 recorded works — 173 chapters)", () => {
  it("provides valid static MP3s (local) and CDN .m4a entries for the 24 recorded works and omits the 10 text-only novels", () => {
    expect(READING_LIBRARY_METADATA).toHaveLength(34);
    const recordedBooks = READING_LIBRARY_METADATA.filter(
      (book) => !TEXT_ONLY_BOOKS.has(book.id)
    );
    expect(recordedBooks).toHaveLength(24);

    for (const textOnlyId of TEXT_ONLY_BOOKS) {
      expect(
        READING_LIBRARY_METADATA.some((b) => b.id === textOnlyId),
        `Missing text-only book metadata: ${textOnlyId}`
      ).toBe(true);
      expect(
        findReadingChapterAudio(textOnlyId, 0),
        `Text-only book ${textOnlyId} should not have audio manifest entries`
      ).toBeUndefined();
    }

    let localChapters = 0;
    let cdnChapters = 0;

    for (const book of recordedBooks) {
      const chaptersFile = CHAPTERS_FILE_BY_ID[book.id];
      expect(chaptersFile, `Missing chapters file for ${book.id}`).toBeTruthy();
      const chapters = JSON.parse(
        fs.readFileSync(path.join(process.cwd(), "src", "data", chaptersFile), "utf8")
      ) as Array<{
        index: number;
        paragraphs: Array<{ index: number; text: string }>;
      }>;

      const isCdnBook = CDN_BOOKS.has(book.id);

      for (const ch of chapters) {
        const entry = findReadingChapterAudio(book.id, ch.index);
        expect(entry, `Missing audio manifest for ${book.id}:${ch.index}`).toBeDefined();
        if (!entry) continue;

        const chPad = String(ch.index).padStart(2, "0");
        if (isCdnBook) {
          expect(entry.storage).toBe("cdn");
          expect(entry.audioUrl).toBe(`/reading/${book.id}/ch-${chPad}.m4a`);
          const localLegacyPath = path.join(
            process.cwd(),
            "public",
            "audio",
            "reading",
            book.id,
            `ch-${chPad}.m4a`
          );
          expect(fs.existsSync(localLegacyPath)).toBe(false);
          cdnChapters += 1;
        } else {
          expect(entry.storage ?? "local").toBe("local");
          expect(entry.audioUrl).toBe(`/audio/reading/${book.id}/ch-${chPad}.mp3`);
          const mp3Path = path.join(
            process.cwd(),
            "public",
            entry.audioUrl.replace(/^\//, "")
          );
          expect(fs.existsSync(mp3Path), `Missing MP3 file: ${mp3Path}`).toBe(true);
          expect(
            fs.statSync(mp3Path).size,
            `MP3 file too small: ${mp3Path}`
          ).toBeGreaterThan(2_000);
          localChapters += 1;
        }

        expect(entry.durationSec).toBeGreaterThanOrEqual(3);
        expect(["deepgram", "cloudflare"]).toContain(entry.provider);
        expect(entry.voice.trim().length).toBeGreaterThan(0);

        const nonEmptyIndices = ch.paragraphs
          .filter((p) => p.text.trim().length > 0)
          .map((p) => p.index);
        expect(entry.paragraphs.map((p) => p.index)).toEqual(nonEmptyIndices);

        entry.paragraphs.forEach((cue, idx) => {
          expect(cue.startSec).toBeLessThan(cue.endSec);
          if (idx > 0) {
            expect(cue.startSec).toBeGreaterThanOrEqual(
              entry.paragraphs[idx - 1].endSec
            );
          }
        });
      }
    }

    expect(localChapters).toBe(107);
    expect(cdnChapters).toBe(66);
    expect(Object.keys(READING_AUDIO_MANIFEST)).toHaveLength(173);
  });

  it("resolves local, CDN, and absolute reading audio URLs cleanly", () => {
    expect(
      resolveReadingAudioUrl({ audioUrl: "/audio/reading/ali_baba/ch-00.mp3", storage: "local" })
    ).toBe("/audio/reading/ali_baba/ch-00.mp3");

    expect(
      resolveReadingAudioUrl(
        { audioUrl: "/reading/alice_wonderland/ch-00.m4a", storage: "cdn" },
        "https://chunkmaster-audio.pages.dev/"
      )
    ).toBe("https://chunkmaster-audio.pages.dev/reading/alice_wonderland/ch-00.m4a");

    expect(
      resolveReadingAudioUrl(
        { audioUrl: "reading/the_great_gatsby/ch-00.m4a", storage: "cdn" },
        "https://chunkmaster-audio.pages.dev"
      )
    ).toBe("https://chunkmaster-audio.pages.dev/reading/the_great_gatsby/ch-00.m4a");

    expect(
      resolveReadingAudioUrl(
        { audioUrl: "https://cdn.example.com/custom.m4a", storage: "cdn" },
        "https://ignored.pages.dev"
      )
    ).toBe("https://cdn.example.com/custom.m4a");
  });
});
