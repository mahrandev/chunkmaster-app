import type {
  DailySummaryOverride,
  UpdateItem,
  UpdateSectionList,
} from "@/data/updates";

export type { DailySummaryOverride };

export type UpdateSectionKey = "features" | "improvements" | "fixes";

export interface ConsolidatedRelease {
  date: string; // YYYY-MM-DD
  version: string; // Highest semver released that day
  includedVersions: string[]; // All semver versions on that day, descending
  title: {
    en: string;
    ar: string;
  };
  description: {
    en: string;
    ar: string;
  };
  sections: {
    features?: UpdateSectionList;
    improvements?: UpdateSectionList;
    fixes?: UpdateSectionList;
  };
  counts: {
    features: number;
    improvements: number;
    fixes: number;
    total: number;
  };
}

const SECTION_KEYS: readonly UpdateSectionKey[] = [
  "features",
  "improvements",
  "fixes",
];

const ISO_DATE_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Compares two semantic version strings (`major.minor.patch`).
 * Returns positive when `a > b`, negative when `a < b`, and `0` when equal.
 */
export function compareSemver(a: string, b: string): number {
  const [aMaj = 0, aMin = 0, aPatch = 0] = a.split(".").map(Number);
  const [bMaj = 0, bMin = 0, bPatch = 0] = b.split(".").map(Number);
  if (aMaj !== bMaj) return aMaj - bMaj;
  if (aMin !== bMin) return aMin - bMin;
  return aPatch - bPatch;
}

function mergeSectionLists(
  items: readonly UpdateItem[],
  key: UpdateSectionKey
): UpdateSectionList | undefined {
  const en: string[] = [];
  const ar: string[] = [];
  const seenEn = new Set<string>();

  for (const item of items) {
    const section = item.sections[key];
    if (!section) continue;

    for (let i = 0; i < section.en.length; i += 1) {
      const enText = section.en[i];
      if (!enText || !enText.trim()) continue;
      if (seenEn.has(enText)) continue;

      const arText = section.ar[i] && section.ar[i].trim() ? section.ar[i] : enText;
      seenEn.add(enText);
      en.push(enText);
      ar.push(arText);
    }
  }

  return en.length > 0 ? { en, ar } : undefined;
}

function extractUniqueLeadSegments(
  items: readonly UpdateItem[],
  locale: "en" | "ar"
): string[] {
  const seen = new Set<string>();
  const leads: string[] = [];

  for (const item of items) {
    const rawTitle = item.title[locale] || item.title.en;
    const lead = rawTitle.split(/\s+[—–]\s+/)[0]?.trim();
    if (!lead || seen.has(lead)) continue;
    seen.add(lead);
    leads.push(lead);
  }

  return leads;
}

function buildFallbackTitle(items: readonly UpdateItem[]): {
  en: string;
  ar: string;
} {
  const enLeads = extractUniqueLeadSegments(items, "en");
  const arLeads = extractUniqueLeadSegments(items, "ar");

  const formatEn = (leads: string[]): string => {
    if (leads.length === 0) return "";
    if (leads.length === 1) return leads[0];
    if (leads.length === 2) return `${leads[0]} & ${leads[1]}`;
    if (leads.length === 3) return `${leads[0]}, ${leads[1]} & ${leads[2]}`;
    return `${leads[0]}, ${leads[1]}, ${leads[2]} & more`;
  };

  const formatAr = (leads: string[]): string => {
    if (leads.length === 0) return "";
    if (leads.length === 1) return leads[0];
    if (leads.length === 2) return `${leads[0]}، و${leads[1]}`;
    if (leads.length === 3) return `${leads[0]}، ${leads[1]}، و${leads[2]}`;
    return `${leads[0]}، ${leads[1]}، ${leads[2]} والمزيد`;
  };

  return {
    en: formatEn(enLeads),
    ar: formatAr(arLeads),
  };
}

function buildFallbackDescription(items: readonly UpdateItem[]): {
  en: string;
  ar: string;
} {
  const joinUnique = (locale: "en" | "ar"): string => {
    const seen = new Set<string>();
    const parts: string[] = [];
    for (const item of items) {
      const desc = (item.description[locale] || item.description.en).trim();
      if (!desc || seen.has(desc)) continue;
      seen.add(desc);
      parts.push(desc);
    }
    return parts.join(" ");
  };

  return {
    en: joinUnique("en"),
    ar: joinUnique("ar"),
  };
}

/**
 * Groups individual semver updates released on the same calendar date into one
 * consolidated daily release, sorted by date descending and semver descending within each day.
 */
export function consolidateUpdatesByDate(
  updates: readonly UpdateItem[],
  dailyOverrides?: Readonly<Record<string, DailySummaryOverride>>
): ConsolidatedRelease[] {
  const groups = new Map<string, UpdateItem[]>();

  for (const update of updates) {
    const existing = groups.get(update.date);
    if (existing) {
      existing.push(update);
    } else {
      groups.set(update.date, [update]);
    }
  }

  const sortedDates = Array.from(groups.keys()).sort((a, b) =>
    b.localeCompare(a)
  );

  const groupedByDate = sortedDates.map((date) => {
    const dayItems = [...(groups.get(date) ?? [])].sort((a, b) =>
      compareSemver(b.version, a.version)
    );
    return { date, dayItems };
  });

  const oldestPrimary = groupedByDate[groupedByDate.length - 1]?.dayItems[0];
  const baseMajor = oldestPrimary
    ? Number(oldestPrimary.version.split(".")[0]) || 2
    : 2;

  return groupedByDate.map(({ date, dayItems }, idx) => {
    const minor = groupedByDate.length - 1 - idx;
    const sequentialVersion = `${baseMajor}.${minor}.0`;
    const primary = dayItems[0];
    const override = dailyOverrides?.[date];

    const sections: ConsolidatedRelease["sections"] = {};
    for (const key of SECTION_KEYS) {
      const merged = mergeSectionLists(dayItems, key);
      if (merged) {
        sections[key] = merged;
      }
    }

    const title = override?.title
      ? override.title
      : dayItems.length === 1
        ? primary.title
        : buildFallbackTitle(dayItems);

    const description = override?.description
      ? override.description
      : dayItems.length === 1
        ? primary.description
        : buildFallbackDescription(dayItems);

    const featuresCount = sections.features?.en.length ?? 0;
    const improvementsCount = sections.improvements?.en.length ?? 0;
    const fixesCount = sections.fixes?.en.length ?? 0;

    return {
      date,
      version: sequentialVersion,
      includedVersions: dayItems.map((item) => item.version),
      title,
      description,
      sections,
      counts: {
        features: featuresCount,
        improvements: improvementsCount,
        fixes: fixesCount,
        total: featuresCount + improvementsCount + fixesCount,
      },
    };
  });
}

/**
 * Returns the latest sequential daily version string (e.g. `"2.18.0"`).
 */
export function getLatestDisplayVersion(updates: readonly UpdateItem[]): string {
  return consolidateUpdatesByDate(updates)[0]?.version ?? updates[0]?.version ?? "";
}

/**
 * Formats an ISO `YYYY-MM-DD` date deterministically in UTC for EN or AR (Western digits).
 */
export function formatReleaseDate(
  isoDate: string,
  locale: "en" | "ar"
): string {
  const match = ISO_DATE_REGEX.exec(isoDate);
  if (!match) return isoDate;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));

  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return isoDate;
  }

  const intlLocale = locale === "ar" ? "ar-EG-u-nu-latn" : "en-US";
  return new Intl.DateTimeFormat(intlLocale, {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  }).format(utcDate);
}

/**
 * Splits `"Lead Heading: rest of sentence"` into `{ lead, body }` while ignoring URLs
 * or overly short/long prefixes.
 */
export function splitDetailHighlight(detail: string): {
  lead: string | null;
  body: string;
} {
  const colonIdx = detail.indexOf(": ");
  if (colonIdx >= 3 && colonIdx <= 90) {
    const prefix = detail.slice(0, colonIdx);
    const trimmed = prefix.trim();
    if (!prefix.includes("://") && !/^https?$/i.test(trimmed)) {
      return {
        lead: prefix,
        body: detail.slice(colonIdx + 2),
      };
    }
  }
  return { lead: null, body: detail };
}

/**
 * Returns stable `"YYYY-MM-DD:sectionKey"` identifiers for every non-empty section panel.
 */
export function getAllSectionPanelKeys(
  releases: readonly ConsolidatedRelease[]
): string[] {
  const keys: string[] = [];
  for (const release of releases) {
    for (const key of SECTION_KEYS) {
      if ((release.sections[key]?.en.length ?? 0) > 0) {
        keys.push(`${release.date}:${key}`);
      }
    }
  }
  return keys;
}
