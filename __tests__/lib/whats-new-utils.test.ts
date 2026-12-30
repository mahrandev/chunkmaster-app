import { describe, expect, it } from "vitest";
import {
  dailyReleaseSummaries,
  siteUpdates,
  type UpdateItem,
} from "@/data/updates";
import {
  compareSemver,
  consolidateUpdatesByDate,
  formatReleaseDate,
  getAllSectionPanelKeys,
  splitDetailHighlight,
} from "@/lib/whats-new-utils";

function makeUpdate(
  overrides: Partial<UpdateItem> & Pick<UpdateItem, "version" | "date">
): UpdateItem {
  return {
    version: overrides.version,
    date: overrides.date,
    tags: overrides.tags ?? [{ en: "Update", ar: "تحديث", type: "feature" }],
    title: overrides.title ?? {
      en: `Release ${overrides.version} — Details`,
      ar: `الإصدار ${overrides.version} — التفاصيل`,
    },
    description: overrides.description ?? {
      en: `Summary for ${overrides.version}.`,
      ar: `ملخص ${overrides.version}.`,
    },
    sections: overrides.sections ?? {
      features: {
        en: [`Feature ${overrides.version}`],
        ar: [`ميزة ${overrides.version}`],
      },
    },
  };
}

describe("whats-new-utils", () => {
  it("compares semantic versions numerically", () => {
    expect(compareSemver("2.20.3", "2.20.2")).toBeGreaterThan(0);
    expect(compareSemver("2.21.0", "2.20.9")).toBeGreaterThan(0);
    expect(compareSemver("3.0.0", "2.99.99")).toBeGreaterThan(0);
    expect(compareSemver("2.18.0", "2.18.1")).toBeLessThan(0);
    expect(compareSemver("2.20.3", "2.20.3")).toBe(0);
  });

  it("groups out-of-order updates by date, sorts semver descending within a day, and deduplicates repeats", () => {
    const fixture: UpdateItem[] = [
      makeUpdate({
        version: "1.0.0",
        date: "2026-01-05",
        sections: {
          improvements: {
            en: ["Old improvement"],
            ar: ["تحسين قديم"],
          },
        },
      }),
      makeUpdate({
        version: "1.2.0",
        date: "2026-02-10",
        sections: {
          features: {
            en: ["Shared item", "Newer feature"],
            ar: ["عنصر مشترك", "ميزة أحدث"],
          },
          fixes: {
            en: ["Bug fix A"],
            ar: ["إصلاح أ"],
          },
        },
      }),
      makeUpdate({
        version: "1.2.1",
        date: "2026-02-10",
        sections: {
          features: {
            en: ["Shared item"],
            ar: ["عنصر مشترك"],
          },
          improvements: {
            en: ["Speed boost"],
            ar: ["تسريع"],
          },
        },
      }),
    ];

    const result = consolidateUpdatesByDate(fixture, {
      "2026-02-10": {
        title: { en: "Curated Feb 10 Title", ar: "عنوان 10 فبراير" },
        description: { en: "Curated Feb 10 Desc", ar: "وصف 10 فبراير" },
      },
    });

    expect(result).toHaveLength(2);
    expect(result[0].date).toBe("2026-02-10");
    expect(result[0].version).toBe("1.1.0");
    expect(result[0].includedVersions).toEqual(["1.2.1", "1.2.0"]);
    expect(result[0].title.en).toBe("Curated Feb 10 Title");
    expect(result[0].description.ar).toBe("وصف 10 فبراير");

    // Deduplicates "Shared item" while preserving descending semver order and EN/AR length parity
    expect(result[0].sections.features).toEqual({
      en: ["Shared item", "Newer feature"],
      ar: ["عنصر مشترك", "ميزة أحدث"],
    });
    expect(result[0].sections.improvements).toEqual({
      en: ["Speed boost"],
      ar: ["تسريع"],
    });
    expect(result[0].sections.fixes).toEqual({
      en: ["Bug fix A"],
      ar: ["إصلاح أ"],
    });
    expect(result[0].counts).toEqual({
      features: 2,
      improvements: 1,
      fixes: 1,
      total: 4,
    });

    // Single-item day omits empty sections
    expect(result[1].date).toBe("2026-01-05");
    expect(result[1].sections.features).toBeUndefined();
    expect(result[1].sections.fixes).toBeUndefined();
    expect(result[1].counts).toEqual({
      features: 0,
      improvements: 1,
      fixes: 0,
      total: 1,
    });
  });

  it("builds clean automatic fallback titles and descriptions for uncurated multi-release days", () => {
    const fourSameDay: UpdateItem[] = [
      makeUpdate({
        version: "2.1.0",
        date: "2026-09-01",
        title: { en: "First Focus — Details", ar: "المحور الأول — تفاصيل" },
        description: { en: "Desc one.", ar: "وصف ١." },
      }),
      makeUpdate({
        version: "2.1.1",
        date: "2026-09-01",
        title: { en: "Second Focus — Details", ar: "المحور الثاني — تفاصيل" },
        description: { en: "Desc two.", ar: "وصف ٢." },
      }),
      makeUpdate({
        version: "2.1.2",
        date: "2026-09-01",
        title: { en: "Third Focus", ar: "المحور الثالث" },
        description: { en: "Desc three.", ar: "وصف ٣." },
      }),
      makeUpdate({
        version: "2.1.3",
        date: "2026-09-01",
        title: { en: "Fourth Focus", ar: "المحور الرابع" },
        description: { en: "Desc three.", ar: "وصف ٣." },
      }),
    ];

    const twoItems = consolidateUpdatesByDate(fourSameDay.slice(0, 2));
    expect(twoItems[0].title).toEqual({
      en: "Second Focus & First Focus",
      ar: "المحور الثاني، والمحور الأول",
    });

    const threeItems = consolidateUpdatesByDate(fourSameDay.slice(0, 3));
    expect(threeItems[0].title).toEqual({
      en: "Third Focus, Second Focus & First Focus",
      ar: "المحور الثالث، المحور الثاني، والمحور الأول",
    });

    const fourItems = consolidateUpdatesByDate(fourSameDay);
    expect(fourItems[0].title).toEqual({
      en: "Fourth Focus, Third Focus, Second Focus & more",
      ar: "المحور الرابع، المحور الثالث، المحور الثاني والمزيد",
    });
    expect(fourItems[0].description).toEqual({
      en: "Desc three. Desc two. Desc one.",
      ar: "وصف ٣. وصف ٢. وصف ١.",
    });
  });

  it("formats ISO dates in UTC for EN and AR with Western digits and falls back on invalid dates", () => {
    expect(formatReleaseDate("2026-12-08", "en")).toBe("December 8, 2026");
    expect(formatReleaseDate("2026-12-08", "ar")).toBe("8 ديسمبر 2026");
    expect(formatReleaseDate("2026-01-01", "en")).toBe("January 1, 2026");
    expect(formatReleaseDate("2026-12-31", "ar")).toBe("31 ديسمبر 2026");
    expect(formatReleaseDate("2026-02-30", "en")).toBe("2026-02-30");
    expect(formatReleaseDate("not-a-date", "ar")).toBe("not-a-date");
  });

  it("splits lead highlights safely without breaking URLs or overly short/long prefixes", () => {
    expect(
      splitDetailHighlight("Quick Version Index: Jump directly to any release.")
    ).toEqual({
      lead: "Quick Version Index",
      body: "Jump directly to any release.",
    });

    expect(
      splitDetailHighlight(
        "توحيد التحديثات اليومية: جمع كل التحديثات في يوم واحد."
      )
    ).toEqual({
      lead: "توحيد التحديثات اليومية",
      body: "جمع كل التحديثات في يوم واحد.",
    });

    expect(splitDetailHighlight("Plain sentence without colon")).toEqual({
      lead: null,
      body: "Plain sentence without colon",
    });

    expect(splitDetailHighlight("https://chunkmaster.app: link check")).toEqual({
      lead: null,
      body: "https://chunkmaster.app: link check",
    });

    expect(splitDetailHighlight("A: too short")).toEqual({
      lead: null,
      body: "A: too short",
    });
  });

  it("consolidates all live siteUpdates into unique daily releases with zero lost items", () => {
    const consolidated = consolidateUpdatesByDate(
      siteUpdates,
      dailyReleaseSummaries
    );

    expect(consolidated).toHaveLength(33);
    const uniqueDates = new Set(consolidated.map((item) => item.date));
    expect(uniqueDates.size).toBe(33);
    expect(consolidated.map((item) => item.version)).toEqual(
      Array.from({ length: 33 }, (_, idx) => `2.${32 - idx}.0`)
    );

    const rawItemTotal = siteUpdates.reduce(
      (sum, item) =>
        sum +
        (item.sections.features?.en.length ?? 0) +
        (item.sections.improvements?.en.length ?? 0) +
        (item.sections.fixes?.en.length ?? 0),
      0
    );

    const consolidatedItemTotal = consolidated.reduce(
      (sum, item) => sum + item.counts.total,
      0
    );

    expect(consolidatedItemTotal).toBe(rawItemTotal);

    const panelKeys = getAllSectionPanelKeys(consolidated);
    expect(panelKeys.length).toBeGreaterThan(0);
    expect(new Set(panelKeys).size).toBe(panelKeys.length);
  });
});
