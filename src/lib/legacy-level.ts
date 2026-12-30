export interface JourneyProgressLike {
  level: string;
  progress: number;
  dailyTarget: number;
  lastUnlock?: string | null;
  isActive: boolean;
}

export function normalizeLegacyLevel(level?: string | null): string {
  if (!level) return "";
  const trimmed = level.trim();
  return trimmed.toUpperCase() === "C1" ? "B2" : trimmed;
}

export function normalizeLegacyJourneyCategory(category: string): string {
  return /^journey:\s*c1$/i.test(category.trim()) ? "Journey: B2" : category;
}

interface MergedBucket<T extends JourneyProgressLike> {
  hasNative: boolean;
  merged: T;
}

/**
 * Normalizes legacy C1 journey rows to B2 and deduplicates order-independently
 * so migrating `[B2, C1]` or `[C1, B2]` yields a single row without PK/unique conflicts.
 */
export function mergeLegacyJourneyProgress<T extends JourneyProgressLike>(
  rows: readonly T[]
): T[] {
  const buckets = new Map<string, MergedBucket<T>>();

  for (const row of rows) {
    const rawLevel = typeof row.level === "string" ? row.level.trim() : "";
    if (!rawLevel) continue;

    const normalizedLevel = normalizeLegacyLevel(rawLevel);
    if (!normalizedLevel) continue;

    const isLegacyC1 = rawLevel.toUpperCase() === "C1";
    const existing = buckets.get(normalizedLevel);

    if (!existing) {
      buckets.set(normalizedLevel, {
        hasNative: !isLegacyC1,
        merged: isLegacyC1
          ? {
              ...row,
              level: normalizedLevel,
              progress: 0,
            }
          : {
              ...row,
              level: normalizedLevel,
            },
      });
      continue;
    }

    const nextDailyTarget = Math.max(
      existing.merged.dailyTarget ?? 10,
      row.dailyTarget ?? 10
    );
    const nextIsActive = Boolean(existing.merged.isActive || row.isActive);

    if (isLegacyC1) {
      // Preserve native B2 progress/lastUnlock if present; otherwise keep C1 reset to progress: 0
      buckets.set(normalizedLevel, {
        hasNative: existing.hasNative,
        merged: {
          ...existing.merged,
          level: normalizedLevel,
          progress: existing.hasNative ? existing.merged.progress : 0,
          dailyTarget: nextDailyTarget,
          lastUnlock: existing.merged.lastUnlock ?? row.lastUnlock ?? null,
          isActive: nextIsActive,
        },
      });
    } else if (!existing.hasNative) {
      // Incoming native B2 replaces an earlier remapped C1 row while merging active/target flags
      buckets.set(normalizedLevel, {
        hasNative: true,
        merged: {
          ...row,
          level: normalizedLevel,
          dailyTarget: nextDailyTarget,
          lastUnlock: row.lastUnlock ?? existing.merged.lastUnlock ?? null,
          isActive: nextIsActive,
        },
      });
    } else {
      buckets.set(normalizedLevel, {
        hasNative: true,
        merged: {
          ...existing.merged,
          level: normalizedLevel,
          progress: Math.max(existing.merged.progress, row.progress),
          dailyTarget: nextDailyTarget,
          lastUnlock: existing.merged.lastUnlock ?? row.lastUnlock ?? null,
          isActive: nextIsActive,
        },
      });
    }
  }

  return Array.from(buckets.values(), (entry) => entry.merged);
}
