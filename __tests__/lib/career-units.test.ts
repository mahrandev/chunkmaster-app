import { describe, expect, it } from "vitest";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import {
  CAREER_UNITS_PER_TRACK,
  CAREER_UNIT_TOPICS,
  CAREER_WORDS_PER_UNIT,
  buildCareerUnitId,
  getCareerUnitTopic,
  parseCareerUnitId,
} from "@/lib/career-units";
import {
  getCareerTrackSummaries,
  getCareerTrackUnitsSummary,
  getCareerUnitWords,
  searchCareerWords,
} from "@/lib/career-server";

describe("career-units & career-server", () => {
  it("builds and parses valid CAREER_UNIT IDs and rejects invalid ones", () => {
    const id = buildCareerUnitId("business-english", 3);
    expect(id).toBe("career:business-english:u3");
    expect(parseCareerUnitId(id)).toEqual({
      trackSlug: "business-english",
      unitNum: 3,
      levelCode: "Business_Book",
    });

    expect(parseCareerUnitId("career:unknown-track:u1")).toBeNull();
    expect(parseCareerUnitId("career:business-english:u0")).toBeNull();
    expect(parseCareerUnitId("career:business-english:u9")).toBeNull();
    expect(parseCareerUnitId("vocab:b1:u1")).toBeNull();
  });

  it("provides context-aware bilingual topic labels for shared tags like emergency and dining", () => {
    expect(getCareerUnitTopic("tourism-travel", 8, "emergency").en).toBe("Travel Emergencies");
    expect(getCareerUnitTopic("medicine-healthcare", 7, "emergency").en).toBe("Medical Emergencies");
    expect(getCareerUnitTopic("customer-service", 7, "emergency").en).toBe("Escalations & Crises");
    expect(getCareerUnitTopic("customer-service", 3, "dining").en).toBe("Hospitality Dining");
    expect(getCareerUnitTopic("tourism-travel", 5, "dining").en).toBe("Dining & Restaurants");

    for (const book of SPECIALIZED_BOOKS) {
      const topics = CAREER_UNIT_TOPICS[book.topicSlug];
      expect(topics, `topics for ${book.topicSlug}`).toHaveLength(CAREER_UNITS_PER_TRACK);
      for (const topic of topics) {
        expect(topic.en.trim().length).toBeGreaterThan(2);
        expect(topic.ar.trim().length).toBeGreaterThan(2);
      }
    }
  });

  it("loads all 8 tracks, 64 thematic units, and 1,600 complete words with zero missing metadata", async () => {
    const summaries = await getCareerTrackSummaries();
    expect(summaries).toHaveLength(8);

    let totalUnits = 0;
    let totalWords = 0;

    for (const track of summaries) {
      expect(track.sampleTopics).toHaveLength(3);
      const units = await getCareerTrackUnitsSummary(track.topicSlug);
      expect(units).toHaveLength(CAREER_UNITS_PER_TRACK);
      totalUnits += units.length;

      for (const unit of units) {
        expect(unit.topicEn.trim().length).toBeGreaterThan(0);
        expect(unit.topicAr.trim().length).toBeGreaterThan(0);
        expect(unit.wordCount).toBe(CAREER_WORDS_PER_UNIT);
        expect(unit.previewWords).toHaveLength(4);

        const words = await getCareerUnitWords(track.topicSlug, unit.unitNum);
        expect(words).toHaveLength(CAREER_WORDS_PER_UNIT);
        totalWords += words.length;

        for (const w of words) {
          expect(w.word.trim().length).toBeGreaterThan(0);
          expect(w.meaning_clean.trim().length).toBeGreaterThan(0);
          expect(w.meaningAr, `missing meaningAr on ${w.id}`).toBeTruthy();
          expect(w.ipa, `missing ipa on ${w.id}`).toBeTruthy();
          expect(w.wordType, `missing wordType on ${w.id}`).toBeTruthy();
        }
      }
    }

    expect(totalUnits).toBe(64);
    expect(totalWords).toBe(1600);
  });

  it("ranks cross-track English and Arabic searches accurately", async () => {
    const exactResults = await searchCareerWords("agenda", 10);
    expect(exactResults.length).toBeGreaterThan(0);
    expect(exactResults[0]).toMatchObject({
      word: "agenda",
      trackSlug: "business-english",
      unitNum: 1,
    });

    const arabicResults = await searchCareerWords("جدول أعمال", 10);
    expect(arabicResults.some((r) => r.word === "agenda")).toBe(true);

    expect(await searchCareerWords("a", 10)).toEqual([]);
  });
});
