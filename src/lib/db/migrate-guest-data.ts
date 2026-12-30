/**
 * migrate-guest-data.ts
 *
 * Migrates all locally-stored guest data (IndexedDB/Dexie) to the cloud
 * (PostgreSQL via the /api/migrate endpoint) after a guest registers.
 *
 * Called from AuthSync / register page after successful sign-in.
 */

import { getActiveLevelClient, getUnlockedLevelClient } from "@/lib/active-level";
import { getGuestDb } from "./guest-db";

export interface MigrationResult {
  success: boolean;
  cardsMigrated: number;
  statsMigrated: number;
  completionsMigrated?: number;
  activeLevelMigrated?: boolean;
  error?: string;
}

/**
 * Reads all local guest data and POSTs it to /api/migrate.
 * Clears local Dexie data on success (while preserving the user's active level cookie).
 */
export async function migrateGuestData(
  onProgress?: (status: "migrating" | "done" | "error", message: string) => void
): Promise<MigrationResult> {
  try {
    onProgress?.("migrating", "Migrating your data...");

    const db = getGuestDb();

    const [cards, stats, journeyProgress, readingProgress, lessonCompletions] =
      await Promise.all([
        db.guestCards.toArray(),
        db.guestStats.toArray(),
        db.guestJourneyProgress.toArray(),
        db.guestReadingProgress.toArray(),
        db.guestLessonCompletions.toArray(),
      ]);
    const activeLevel = getUnlockedLevelClient() ?? getActiveLevelClient();

    // Nothing to migrate
    if (
      cards.length === 0 &&
      stats.length === 0 &&
      journeyProgress.length === 0 &&
      readingProgress.length === 0 &&
      lessonCompletions.length === 0 &&
      !activeLevel
    ) {
      onProgress?.("done", "Ready to continue! 🎉");
      return {
        success: true,
        cardsMigrated: 0,
        statsMigrated: 0,
        completionsMigrated: 0,
        activeLevelMigrated: false,
      };
    }

    const res = await fetch("/api/migrate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        cards,
        stats,
        journeyProgress,
        readingProgress,
        lessonCompletions,
        activeLevel,
      }),
    });

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      if (data.error === "Migration has already completed") {
        // Treat as success, clear local DB
        await Promise.all([
          db.guestCards.clear(),
          db.guestStats.clear(),
          db.guestJourneyProgress.clear(),
          db.guestReadingProgress.clear(),
          db.guestLessonCompletions.clear(),
        ]);
        onProgress?.("done", "Ready to continue! 🎉");
        return {
          success: true,
          cardsMigrated: 0,
          statsMigrated: 0,
          completionsMigrated: 0,
          activeLevelMigrated: false,
        };
      }
      onProgress?.("error", "Migration failed");
      return {
        success: false,
        cardsMigrated: 0,
        statsMigrated: 0,
        error: data.error ?? "Migration failed",
      };
    }

    const result = (await res.json()) as {
      cardsMigrated?: number;
      statsMigrated?: number;
      completionsMigrated?: number;
      activeLevelMigrated?: boolean;
    };

    // Clear all 5 local Dexie tables after successful migration
    await Promise.all([
      db.guestCards.clear(),
      db.guestStats.clear(),
      db.guestJourneyProgress.clear(),
      db.guestReadingProgress.clear(),
      db.guestLessonCompletions.clear(),
    ]);

    onProgress?.(
      "done",
      `Success! Migrated ${result.cardsMigrated ?? cards.length} cards 🎉`
    );

    return {
      success: true,
      cardsMigrated: result.cardsMigrated ?? cards.length,
      statsMigrated: result.statsMigrated ?? stats.length,
      completionsMigrated: result.completionsMigrated ?? 0,
      activeLevelMigrated: result.activeLevelMigrated ?? false,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    onProgress?.("error", "Migration failed");
    return { success: false, cardsMigrated: 0, statsMigrated: 0, error: message };
  }
}

/**
 * Returns true if any of the 5 local IndexedDB guest tables contain rows.
 */
export async function hasGuestDbTablesData(): Promise<boolean> {
  try {
    const db = getGuestDb();
    const counts = await Promise.all([
      db.guestCards.count(),
      db.guestStats.count(),
      db.guestJourneyProgress.count(),
      db.guestReadingProgress.count(),
      db.guestLessonCompletions.count(),
    ]);
    return counts.some((count) => count > 0);
  } catch {
    return false;
  }
}

/**
 * Returns true if the guest has any local data worth migrating (across all 5 tables or activeLevel).
 */
export async function hasGuestData(): Promise<boolean> {
  try {
    const db = getGuestDb();
    const counts = await Promise.all([
      db.guestCards.count(),
      db.guestStats.count(),
      db.guestJourneyProgress.count(),
      db.guestReadingProgress.count(),
      db.guestLessonCompletions.count(),
    ]);
    if (counts.some((count) => count > 0)) {
      return true;
    }
    return Boolean(getActiveLevelClient());
  } catch {
    return false;
  }
}
