"use client";

import { useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { GUEST_PLACEMENT_STORAGE_KEY } from "@/lib/share-utils";
import { finishPlacementSync } from "@/lib/study-plan/claim";
import { setSessionHintCookie } from "@/lib/session-hint";

interface AuthSyncSession {
  user?: {
    id?: string | null;
    migratedAt?: string | Date | null;
  };
}

interface AuthSyncProps {
  session: AuthSyncSession | null;
}

export function AuthSync({ session: initialSession }: AuthSyncProps) {
  const { data: session, update } = useSession();
  const activeSession = (session ?? initialSession) as AuthSyncSession | null;
  const activeUserId = activeSession?.user?.id;
  const activeMigratedAt = activeSession?.user?.migratedAt;
  const isRunningRef = useRef(false);
  const attemptedMigrationUidRef = useRef<string | null>(null);
  const updateRef = useRef(update);
  useEffect(() => {
    updateRef.current = update;
  }, [update]);

  useEffect(() => {
    // If not authenticated or already running sync, exit
    if (!activeUserId || isRunningRef.current) return;

    setSessionHintCookie();

    const migrationStorageKey = `chunkmaster_migration_done:${activeUserId}`;
    const readMigrationDone = () => {
      try {
        return window.sessionStorage.getItem(migrationStorageKey) === "1";
      } catch {
        return false;
      }
    };
    const markMigrationDone = () => {
      try {
        window.sessionStorage.setItem(migrationStorageKey, "1");
      } catch {
        // Ignore storage errors in restricted/private browsers
      }
    };

    const runSync = async () => {
      isRunningRef.current = true;
      try {
        let claimOutcome: "missing" | "failed" | "saved" = "missing";
        try {
          const rawPlacement = window.localStorage.getItem(
            GUEST_PLACEMENT_STORAGE_KEY
          );
          if (rawPlacement) {
            claimOutcome = "failed";
            const parsedPlacement = JSON.parse(rawPlacement) as {
              guestClaimToken?: unknown;
            } | null;
            const claimToken =
              parsedPlacement &&
              typeof parsedPlacement.guestClaimToken === "string"
                ? parsedPlacement.guestClaimToken
                : null;

            if (claimToken) {
              const claimRes = await fetch("/api/tests/placement/claim", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ guestClaimToken: claimToken }),
              });

              if (claimRes.ok) {
                const claimJson = (await claimRes.json().catch(() => null)) as {
                  saved?: boolean;
                  status?: string;
                  attemptId?: string;
                } | null;
                window.localStorage.removeItem(GUEST_PLACEMENT_STORAGE_KEY);

                if (claimJson?.saved && claimJson.attemptId) {
                  claimOutcome = "saved";
                  const { toast } = await import("sonner");
                  toast.success(
                    claimJson.status === "GRADING"
                      ? "جاري تصحيح إجابات الكتابة بالذكاء الاصطناعي وحفظ نتيجتك (+50 XP)..."
                      : "تم حفظ نتيجة اختبار تحديد المستوى في حسابك (+50 XP)! 🎉"
                  );
                  await updateRef.current();
                  window.dispatchEvent(
                    new CustomEvent("chunkmaster-placement-claimed", {
                      detail: {
                        attemptId: claimJson.attemptId,
                        status: claimJson.status,
                      },
                    })
                  );
                }
              } else if (claimRes.status === 400) {
                // Expired or invalid token — clear so we don't retry on every reload
                window.localStorage.removeItem(GUEST_PLACEMENT_STORAGE_KEY);
              }
            } else {
              window.localStorage.removeItem(GUEST_PLACEMENT_STORAGE_KEY);
            }
          }
        } catch (claimErr) {
          console.warn(
            "[AuthSync] Failed to claim guest placement result:",
            claimErr
          );
        } finally {
          finishPlacementSync(activeUserId, claimOutcome);
        }

        // 2. Migrate any local IndexedDB study cards / stats / completions / activeLevel
        const { hasGuestData, hasGuestDbTablesData, migrateGuestData } = await import(
          "@/lib/db/migrate-guest-data"
        );
        const [hasData, hasDbTables] = await Promise.all([
          hasGuestData(),
          hasGuestDbTablesData(),
        ]);

        const migratedAt = activeMigratedAt;

        if (migratedAt) {
          // Double Migration Protection: only open/clear Dexie when DB tables contain leftover rows
          if (hasDbTables) {
            const { getGuestDb } = await import("@/lib/db/guest-db");
            const db = getGuestDb();
            await Promise.all([
              db.guestCards.clear(),
              db.guestStats.clear(),
              db.guestJourneyProgress.clear(),
              db.guestReadingProgress.clear(),
              db.guestLessonCompletions.clear(),
            ]);
            console.log("[AuthSync] Silent local DB cleanup completed.");
          }
          markMigrationDone();
          return;
        }

        if (!hasData) {
          return;
        }

        if (
          attemptedMigrationUidRef.current === activeUserId ||
          readMigrationDone()
        ) {
          return;
        }

        attemptedMigrationUidRef.current = activeUserId;

        if (!hasDbTables) {
          const levelResult = await migrateGuestData();
          if (levelResult.success) {
            markMigrationDone();
            await updateRef.current();
          }
          return;
        }

        // Trigger migration with a toast promise
        const { toast } = await import("sonner");
        const migrationPromise = migrateGuestData();

        toast.promise(migrationPromise, {
          loading: "Syncing your local learning progress to your cloud account...",
          success: (result) => {
            if (result.success) {
              if (result.cardsMigrated > 0) {
                return `Successfully synced ${result.cardsMigrated} words to your account! 🎉`;
              }
              if ((result.completionsMigrated ?? 0) > 0) {
                return `Successfully synced ${result.completionsMigrated} completed lessons to your account! 🎉`;
              }
              return "Successfully synced your learning progress to your account! 🎉";
            } else {
              throw new Error(result.error || "Failed to sync");
            }
          },
          error: (err) => {
            return err instanceof Error ? err.message : "Failed to sync your local learning progress. Please try again.";
          },
        });

        const result = await migrationPromise;
        if (result.success) {
          markMigrationDone();
          // Await session refresh so migratedAt becomes non-null before releasing the guard
          await updateRef.current();
        }
      } catch (err) {
        console.error("[AuthSync] Error during background synchronization:", err);
      } finally {
        isRunningRef.current = false;
      }
    };

    runSync();
  }, [activeUserId, activeMigratedAt]);

  return null;
}
