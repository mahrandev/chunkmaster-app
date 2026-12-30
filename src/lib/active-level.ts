import { CEFR_ORDER, type CurriculumLevel } from "@/data/curriculum-levels";

export const ACTIVE_LEVEL_COOKIE = "chunkmaster_active_level";
export const UNLOCKED_LEVEL_COOKIE = "chunkmaster_unlocked_level";

const ACTIVE_LEVEL_MAX_AGE = 31536000;

const LEVEL_RANK: Record<CurriculumLevel, number> = {
  A1: 0,
  A2: 1,
  B1: 2,
  B2: 3,
};

export function resolveActiveCurriculumLevel(
  raw?: string | null
): CurriculumLevel | null {
  if (typeof raw !== "string") return null;
  const normalized = raw.trim().toUpperCase();

  if (normalized === "C1") {
    return "B2";
  }

  if (
    normalized === "A1" ||
    normalized === "A2" ||
    normalized === "B1" ||
    normalized === "B2"
  ) {
    return normalized;
  }

  return null;
}

export function getLevelRank(level: CurriculumLevel): number {
  return LEVEL_RANK[level];
}

export function isLevelUnlocked(
  targetLevel: CurriculumLevel,
  maxUnlockedLevel: CurriculumLevel
): boolean {
  return getLevelRank(targetLevel) <= getLevelRank(maxUnlockedLevel);
}

export function getUnlockedLevels(
  maxUnlockedLevel: CurriculumLevel
): CurriculumLevel[] {
  return CEFR_ORDER.filter((lvl) => isLevelUnlocked(lvl, maxUnlockedLevel));
}

export function clampToUnlockedLevel(
  requested: CurriculumLevel | null | undefined,
  maxUnlockedLevel: CurriculumLevel
): CurriculumLevel {
  if (!requested) return maxUnlockedLevel;
  return isLevelUnlocked(requested, maxUnlockedLevel)
    ? requested
    : maxUnlockedLevel;
}

export function getNextCurriculumLevel(
  level: CurriculumLevel
): CurriculumLevel | null {
  switch (level) {
    case "A1":
      return "A2";
    case "A2":
      return "B1";
    case "B1":
      return "B2";
    case "B2":
      return null;
  }
}

export function computeEffectiveMaxUnlockedLevel(
  baseLevel: CurriculumLevel,
  byLevel?: Partial<
    Record<
      CurriculumLevel,
      { availableTotalCount: number; overallPercent: number }
    >
  >
): CurriculumLevel {
  if (!byLevel) return baseLevel;
  let current: CurriculumLevel = baseLevel;

  while (true) {
    const summary = byLevel[current];
    if (
      !summary ||
      summary.availableTotalCount <= 0 ||
      summary.overallPercent < 100
    ) {
      break;
    }
    const next = getNextCurriculumLevel(current);
    if (!next) break;
    current = next;
  }

  return current;
}

export function buildActiveLevelCookieHeader(level: CurriculumLevel): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${ACTIVE_LEVEL_COOKIE}=${level}; Path=/; Max-Age=${ACTIVE_LEVEL_MAX_AGE}; SameSite=Lax${secure}`;
}

export function buildUnlockedLevelCookieHeader(level: CurriculumLevel): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${UNLOCKED_LEVEL_COOKIE}=${level}; Path=/; Max-Age=${ACTIVE_LEVEL_MAX_AGE}; SameSite=Lax${secure}`;
}

function readClientLevelValue(keyName: string): CurriculumLevel | null {
  if (typeof document !== "undefined") {
    const pairs = document.cookie ? document.cookie.split(";") : [];
    for (const pair of pairs) {
      const idx = pair.indexOf("=");
      if (idx <= 0) continue;
      const key = pair.slice(0, idx).trim();
      if (key === keyName) {
        const value = decodeURIComponent(pair.slice(idx + 1).trim());
        const resolved = resolveActiveCurriculumLevel(value);
        if (resolved) return resolved;
      }
    }
  }

  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(keyName);
      return resolveActiveCurriculumLevel(stored);
    } catch {
      return null;
    }
  }

  return null;
}

function writeClientLevelValue(keyName: string, level: CurriculumLevel): void {
  if (typeof document !== "undefined") {
    document.cookie = `${keyName}=${level}; Path=/; Max-Age=${ACTIVE_LEVEL_MAX_AGE}; SameSite=Lax`;
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(keyName, level);
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }
}

function clearClientLevelValue(keyName: string): void {
  if (typeof document !== "undefined") {
    document.cookie = `${keyName}=; Path=/; Max-Age=0; SameSite=Lax`;
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.removeItem(keyName);
    } catch {
      // Ignore storage quota or private-mode restrictions
    }
  }
}

export function setActiveLevelClient(level: CurriculumLevel): void {
  writeClientLevelValue(ACTIVE_LEVEL_COOKIE, level);
}

export function getActiveLevelClient(): CurriculumLevel | null {
  return readClientLevelValue(ACTIVE_LEVEL_COOKIE);
}

export function clearActiveLevelClient(): void {
  clearClientLevelValue(ACTIVE_LEVEL_COOKIE);
}

export function setUnlockedLevelClient(level: CurriculumLevel): void {
  writeClientLevelValue(UNLOCKED_LEVEL_COOKIE, level);
}

export function getUnlockedLevelClient(): CurriculumLevel | null {
  return (
    readClientLevelValue(UNLOCKED_LEVEL_COOKIE) ??
    readClientLevelValue(ACTIVE_LEVEL_COOKIE)
  );
}

export function clearUnlockedLevelClient(): void {
  clearClientLevelValue(UNLOCKED_LEVEL_COOKIE);
}
