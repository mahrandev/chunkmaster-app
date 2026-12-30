import { describe, expect, it } from "vitest";
import {
  ACHIEVEMENT_CATALOG,
  ACHIEVEMENT_TIER_XP,
  getAchievementXpReward,
} from "@/data/achievements-catalog";
import {
  getIsoWeekBounds,
  getWeeklyChallengeDedupeKey,
  getWeeklyChallengesForWeek,
} from "@/lib/weekly-challenges";

describe("weekly-challenges helpers", () => {
  it("computes UTC ISO-8601 week bounds starting Monday 00:00Z with valid weekId and daysRemaining", () => {
    // Wednesday 2026-12-23T12:00:00Z -> Monday is 2026-12-21T00:00:00Z, week 52
    const wednesday = new Date("2026-12-23T12:00:00.000Z");
    const bounds = getIsoWeekBounds(wednesday);

    expect(bounds.weekStart.getUTCDay()).toBe(1);
    expect(bounds.weekStart.toISOString()).toBe("2026-12-21T00:00:00.000Z");
    expect(bounds.weekEnd.toISOString()).toBe("2026-12-28T00:00:00.000Z");
    expect(bounds.weekStartDateStr).toBe("2026-12-21");
    expect(bounds.weekId).toMatch(/^\d{4}-W\d{2}$/);
    expect(bounds.weekId).toBe("2026-W52");
    expect(bounds.daysRemaining).toBeGreaterThanOrEqual(1);
    expect(bounds.daysRemaining).toBeLessThanOrEqual(7);

    // Sunday 2026-12-27T23:30:00Z still belongs to ISO week 2026-W52 with 1 day remaining
    const sunday = new Date("2026-12-27T23:30:00.000Z");
    const sunBounds = getIsoWeekBounds(sunday);
    expect(sunBounds.weekId).toBe("2026-W52");
    expect(sunBounds.daysRemaining).toBe(1);
  });

  it("returns 3 distinct weekly challenges per week and rotates across consecutive weeks", () => {
    const seenRotations = new Set<string>();

    for (let week = 1; week <= 6; week += 1) {
      const items = getWeeklyChallengesForWeek(week);
      expect(items).toHaveLength(3);
      const ids = items.map((i) => i.id);
      expect(new Set(ids).size).toBe(3);
      seenRotations.add(ids.join(","));
    }

    expect(seenRotations.size).toBeGreaterThan(1);
  });

  it("formats dedupe keys deterministically", () => {
    expect(getWeeklyChallengeDedupeKey("2026-W52", "weekly_reviews_60")).toBe(
      "weekly_challenge:2026-W52:weekly_reviews_60"
    );
  });
});

describe("ACHIEVEMENT_CATALOG phase 2 invariants", () => {
  it("contains 50 unique achievement keys and 4 secret achievements with bilingual hints", () => {
    expect(ACHIEVEMENT_CATALOG).toHaveLength(50);
    const keys = ACHIEVEMENT_CATALOG.map((a) => a.key);
    expect(new Set(keys).size).toBe(50);

    const secrets = ACHIEVEMENT_CATALOG.filter((a) => a.secret);
    expect(secrets).toHaveLength(4);
    for (const secret of secrets) {
      expect(secret.hintEn?.trim().length).toBeGreaterThan(0);
      expect(secret.hintAr?.trim().length).toBeGreaterThan(0);
    }
  });

  it("maps each achievement tier to its expected XP reward", () => {
    expect(ACHIEVEMENT_TIER_XP).toEqual({
      bronze: 25,
      silver: 50,
      gold: 100,
      diamond: 250,
    });

    expect(getAchievementXpReward("streak_7")).toBe(25); // bronze
    expect(getAchievementXpReward("streak_14")).toBe(50); // silver
    expect(getAchievementXpReward("streak_30")).toBe(100); // gold
    expect(getAchievementXpReward("streak_100")).toBe(250); // diamond
    expect(getAchievementXpReward("unknown_key")).toBe(25); // bronze fallback
  });
});
