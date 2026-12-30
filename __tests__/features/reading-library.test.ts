import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getReadingIcon } from "@/components/reading/reading-icons";
import {
  CHAPTERS_FILE_BY_ID,
  READING_LIBRARY_METADATA,
} from "@/data/reading-library";
import { findReadingChapterAudio } from "@/data/reading-audio-manifest";
import {
  toReadingDifficulty,
  toReadingGenre,
  toReadingItemType,
} from "@/features/reading/item-mapping";

const UK_VOICES = new Set(["draco", "pandora", "hyperion"]);

const root = process.cwd();

const NEW_A1_BOOK_IDS = [
  "robinson_crusoe_a1",
  "aesop_fables_a1",
  "morning_coffee_cairo_a1",
  "oliver_london_a1",
  "juha_funny_tales_a1",
] as const;

const NEW_A2_BOOK_IDS = [
  "around_the_world_80_days_a2",
  "treasure_island_a2",
  "oliver_twist_a2",
  "christmas_carol_a2",
  "mystery_silver_clock_a2",
] as const;

const BATCH1_B1_NOVEL_IDS = [
  "call_of_the_wild",
  "white_fang",
  "jekyll_and_hyde",
  "time_machine",
] as const;

const BATCH2_B2_NOVEL_IDS = [
  "great_gatsby",
  "heart_of_darkness",
  "frankenstein",
  "dorian_gray",
  "great_expectations",
  "pride_and_prejudice",
] as const;

const BATCH3_A1_NOVEL_IDS = [
  "new_city_new_start_a1",
  "secret_garden_a1",
] as const;

const BATCH3_A2_NOVEL_IDS = [
  "tom_sawyer_a2",
  "wizard_of_oz_a2",
  "anne_green_gables_a2",
] as const;

const TEXT_ONLY_READING_IDS = new Set<string>([
  "white_fang",
  "time_machine",
  ...BATCH2_B2_NOVEL_IDS.filter(
    (id) => id !== "great_gatsby" && id !== "frankenstein"
  ),
  "secret_garden_a1",
  ...BATCH3_A2_NOVEL_IDS,
]);

describe("reading library metadata & assets", () => {
  it("maps STORY, BOOK, ARTICLE and A1-B2 CEFR levels accurately", () => {
    expect(toReadingItemType("STORY")).toBe("STORY");
    expect(toReadingItemType("BOOK")).toBe("BOOK");
    expect(toReadingItemType("ARTICLE")).toBe("ARTICLE");
    expect(toReadingItemType("OTHER")).toBe("BOOK");

    expect(toReadingDifficulty("A1")).toBe("A1");
    expect(toReadingDifficulty("A2")).toBe("A2");
    expect(toReadingDifficulty("B1")).toBe("B1");
    expect(toReadingDifficulty("B2")).toBe("B2");

    expect(toReadingGenre("Short Stories")).toBe("Short Stories");
    expect(toReadingGenre("Legal")).toBe("Legal");
  });

  it("contains all A1-B2 short stories, graded novels, classics, and articles (34 total) with unique IDs and valid narrator accents", () => {
    const ids = READING_LIBRARY_METADATA.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(READING_LIBRARY_METADATA).toHaveLength(34);

    const stories = READING_LIBRARY_METADATA.filter((item) => item.type === "STORY");
    expect(stories.map((s) => s.id)).toEqual(
      expect.arrayContaining([
        "sherlock_holmes",
        "ali_baba",
        "cinderella",
        "aladdin",
        "sinbad",
      ])
    );

    const a1Items = READING_LIBRARY_METADATA.filter((item) => item.difficulty === "A1");
    const a2Items = READING_LIBRARY_METADATA.filter((item) => item.difficulty === "A2");
    const b1Items = READING_LIBRARY_METADATA.filter((item) => item.difficulty === "B1");
    const b2Items = READING_LIBRARY_METADATA.filter((item) => item.difficulty === "B2");
    const a1Books = a1Items.filter((item) => item.type === "BOOK");
    const a2Books = a2Items.filter((item) => item.type === "BOOK");

    expect(a1Items.length).toBeGreaterThanOrEqual(9);
    expect(a1Books.length).toBeGreaterThanOrEqual(7);
    expect(a2Items.length).toBeGreaterThanOrEqual(11);
    expect(a2Books.length).toBeGreaterThanOrEqual(8);
    expect(b1Items.length).toBe(7);
    expect(b2Items.length).toBe(7);

    for (const item of READING_LIBRARY_METADATA) {
      expect(["US", "UK"], `${item.id} narratorAccent`).toContain(item.narratorAccent);
      const ch0Audio = findReadingChapterAudio(item.id, 0);
      if (ch0Audio) {
        expect(TEXT_ONLY_READING_IDS.has(item.id), `${item.id} should not be text-only`).toBe(false);
        const expectedAccent = UK_VOICES.has(ch0Audio.voice) ? "UK" : "US";
        expect(item.narratorAccent, `${item.id} accent matches voice ${ch0Audio.voice}`).toBe(
          expectedAccent
        );
      } else {
        expect(TEXT_ONLY_READING_IDS.has(item.id), `${item.id} missing audio`).toBe(true);
      }
    }

    for (const id of [...NEW_A1_BOOK_IDS, ...BATCH3_A1_NOVEL_IDS]) {
      const entry = READING_LIBRARY_METADATA.find((item) => item.id === id);
      expect(entry, `Missing A1 book: ${id}`).toBeDefined();
      expect(entry?.type).toBe("BOOK");
      expect(entry?.difficulty).toBe("A1");
    }

    for (const id of [...NEW_A2_BOOK_IDS, ...BATCH3_A2_NOVEL_IDS]) {
      const entry = READING_LIBRARY_METADATA.find((item) => item.id === id);
      expect(entry, `Missing A2 book: ${id}`).toBeDefined();
      expect(entry?.type).toBe("BOOK");
      expect(entry?.difficulty).toBe("A2");
    }

    for (const id of BATCH1_B1_NOVEL_IDS) {
      const entry = READING_LIBRARY_METADATA.find((item) => item.id === id);
      expect(entry, `Missing B1 novel: ${id}`).toBeDefined();
      expect(entry?.type).toBe("BOOK");
      expect(entry?.difficulty).toBe("B1");
    }

    for (const id of BATCH2_B2_NOVEL_IDS) {
      const entry = READING_LIBRARY_METADATA.find((item) => item.id === id);
      expect(entry, `Missing B2 novel: ${id}`).toBeDefined();
      expect(entry?.type).toBe("BOOK");
      expect(entry?.difficulty).toBe("B2");
    }
  });

  it("ensures every item has a valid cover image, registered icon, Arabic fields, and valid sequential chapter JSON", () => {
    for (const item of READING_LIBRARY_METADATA) {
      expect(item.titleAr.trim().length, `${item.id} titleAr`).toBeGreaterThan(0);
      expect(item.descriptionAr?.trim().length, `${item.id} descriptionAr`).toBeGreaterThan(0);
      expect(getReadingIcon(item.iconName), `${item.id} iconName`).toBeTruthy();

      expect(item.coverImage, `${item.id} coverImage`).toBeTruthy();
      const relativeCover = item.coverImage!.replace(/^\/+/, "");
      const coverAbsPath = path.join(root, "public", relativeCover);
      expect(fs.existsSync(coverAbsPath), `Missing cover file: ${coverAbsPath}`).toBe(
        true
      );

      const chaptersFile = CHAPTERS_FILE_BY_ID[item.id];
      expect(chaptersFile, `Missing chapters mapping for ${item.id}`).toBeTruthy();

      const chaptersAbsPath = path.join(root, "src", "data", chaptersFile);
      expect(
        fs.existsSync(chaptersAbsPath),
        `Missing chapters file: ${chaptersAbsPath}`
      ).toBe(true);

      const parsed = JSON.parse(fs.readFileSync(chaptersAbsPath, "utf8")) as Array<{
        index: number;
        title: string;
        titleAr?: string;
        paragraphs: Array<{ index: number; text: string }>;
      }>;
      expect(Array.isArray(parsed)).toBe(true);
      expect(parsed.length).toBeGreaterThan(0);

      parsed.forEach((chapter, chapterIdx) => {
        expect(chapter.index, `${item.id} chapter index`).toBe(chapterIdx);
        expect(chapter.title.trim().length, `${item.id} chapter title`).toBeGreaterThan(0);
        if (
          item.type === "STORY" ||
          (NEW_A1_BOOK_IDS as readonly string[]).includes(item.id) ||
          (NEW_A2_BOOK_IDS as readonly string[]).includes(item.id)
        ) {
          expect(
            chapter.titleAr?.trim().length,
            `${item.id} chapter titleAr`
          ).toBeGreaterThan(0);
        }
        expect(Array.isArray(chapter.paragraphs)).toBe(true);
        expect(chapter.paragraphs.length).toBeGreaterThan(0);

        chapter.paragraphs.forEach((paragraph, paragraphIdx) => {
          expect(paragraph.index, `${item.id} paragraph index`).toBe(paragraphIdx);
          expect(paragraph.text.trim().length, `${item.id} paragraph text`).toBeGreaterThan(0);
        });
      });

      if ((NEW_A1_BOOK_IDS as readonly string[]).includes(item.id)) {
        expect(parsed.length, `${item.id} A1 chapter count`).toBe(6);
        for (const chapter of parsed) {
          expect(chapter.paragraphs.length, `${item.id} A1 paragraphs per chapter`).toBe(4);
        }
      }

      if ((NEW_A2_BOOK_IDS as readonly string[]).includes(item.id)) {
        expect(parsed.length, `${item.id} A2 chapter count`).toBe(8);
        for (const chapter of parsed) {
          expect(chapter.paragraphs.length, `${item.id} A2 paragraphs per chapter`).toBe(4);
        }
      }

      if ((BATCH3_A1_NOVEL_IDS as readonly string[]).includes(item.id)) {
        expect(parsed.length, `${item.id} Batch 3 A1 chapter count`).toBe(14);
        for (const chapter of parsed) {
          expect(chapter.paragraphs.length, `${item.id} Batch 3 A1 paragraphs per chapter`).toBe(5);
        }
      }

      if ((BATCH3_A2_NOVEL_IDS as readonly string[]).includes(item.id)) {
        expect(parsed.length, `${item.id} Batch 3 A2 chapter count`).toBe(16);
        for (const chapter of parsed) {
          expect(chapter.paragraphs.length, `${item.id} Batch 3 A2 paragraphs per chapter`).toBe(5);
        }
      }

      if (item.id === "call_of_the_wild") expect(parsed.length).toBe(7);
      if (item.id === "white_fang") expect(parsed.length).toBe(25);
      if (item.id === "jekyll_and_hyde") expect(parsed.length).toBe(10);
      if (item.id === "time_machine") expect(parsed.length).toBe(17);
      if (item.id === "great_gatsby") expect(parsed.length).toBe(9);
      if (item.id === "heart_of_darkness") expect(parsed.length).toBe(3);
      if (item.id === "frankenstein") expect(parsed.length).toBe(28);
      if (item.id === "dorian_gray") expect(parsed.length).toBe(20);
      if (item.id === "great_expectations") expect(parsed.length).toBe(59);
      if (item.id === "pride_and_prejudice") expect(parsed.length).toBe(61);
    }
  });
});
