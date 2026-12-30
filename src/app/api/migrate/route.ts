import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
/**
 * POST /api/migrate
 *
 * Receives guest data (cards, stats, journeyProgress) from the client
 * and bulk-inserts them into PostgreSQL for the authenticated user.
 *
 * Called once right after a guest registers and signs in.
 */

import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { updateUserStreak } from "@/lib/streak";
import { awardXP } from "@/lib/xp";
import { normalizeCategory } from "@/lib/category-normalizer";
import { normalizeWordType } from "@/lib/word-type";
import { resolveCompletableContent } from "@/data/curriculum-levels";
import { buildCareerUnitId, parseCareerUnitId } from "@/lib/career-units";
import { resolveActiveCurriculumLevel } from "@/lib/active-level";
import { mergeLegacyJourneyProgress } from "@/lib/legacy-level";

/** Hard limits to prevent a malicious or buggy client from overloading the DB */
const MAX_CARDS = 5000;
const MAX_STATS = 400;   // ~13 months of daily stats
const MAX_JOURNEY = 50;  // all possible journey levels with room to spare
const MAX_READING = 100;
const MAX_COMPLETIONS = 1000;

function clampNumber(value: unknown, min: number, max: number, fallback: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(value, min), max);
}

function clampInt(value: unknown, min: number, max: number, fallback: number) {
  return Math.trunc(clampNumber(value, min, max, fallback));
}

function safeString(value: unknown, fallback = "", maxLen = 1000) {
  return typeof value === "string" ? value.slice(0, maxLen) : fallback;
}

function safeMediaUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  if (
    (trimmed.startsWith("/") && !trimmed.startsWith("//")) ||
    /^https:\/\//i.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

function safeDate(value: unknown, fallback = new Date()) {
  if (typeof value !== "string" && !(value instanceof Date)) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

export async function POST(req: Request) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  // Confirm the user exists before doing any payload work. The atomic migration
  // claim itself happens inside the transaction below.
  const dbUser = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await readApiJson(req);
  } catch {
    return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
  }

  if (!isRecord(body)) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  const cards = Array.isArray(body.cards) ? body.cards : [];
  const stats = Array.isArray(body.stats) ? body.stats : [];
  const journeyProgress = Array.isArray(body.journeyProgress) ? body.journeyProgress : [];
  const readingProgress = Array.isArray(body.readingProgress) ? body.readingProgress : [];
  const lessonCompletions = Array.isArray(body.lessonCompletions) ? body.lessonCompletions : [];
  const activeLevel = body.activeLevel;

  // Guard against oversized payloads
  if (
    cards.length > MAX_CARDS ||
    stats.length > MAX_STATS ||
    journeyProgress.length > MAX_JOURNEY ||
    readingProgress.length > MAX_READING ||
    lessonCompletions.length > MAX_COMPLETIONS
  ) {
    return NextResponse.json(
      {
        error: "Payload too large",
        limits: {
          cards: MAX_CARDS,
          stats: MAX_STATS,
          journeyProgress: MAX_JOURNEY,
          readingProgress: MAX_READING,
          lessonCompletions: MAX_COMPLETIONS,
        },
      },
      { status: 413 }
    );
  }


  try {
    const migrationTxResult = await prisma.$transaction(async (tx) => {
      const migrationClaim = await tx.user.updateMany({
        where: {
          id: userId,
          migratedAt: null,
        },
        data: {
          migratedAt: new Date(),
        },
      });

      if (migrationClaim.count === 0) {
        return {
          alreadyMigrated: true,
          cardsMigrated: 0,
          statsMigrated: 0,
          completionsMigrated: 0,
          activeLevelMigrated: false,
          finalMigrationXp: 0,
        };
      }

      // ── Migrate Cards with LWW ──────────────────────────────────────────────
      let cardsMigrated = 0;
      let reviewRepsMigrated = 0;
      if (cards.length > 0) {
        const existingCards = await tx.card.findMany({
          where: { userId },
          select: { id: true, chunk: true, updatedAt: true }
        });
        const existingCardMap = new Map(existingCards.map(c => [c.chunk, c]));

        for (const c of cards) {
          if (!isRecord(c)) continue;
          const chunk = safeString(c.chunk, "", 300).trim();
          const meaning = safeString(c.meaning, "", 1000).trim();
          if (!chunk || !meaning) continue;

          const dbCard = existingCardMap.get(chunk);
          const guestUpdatedAt = safeDate(c.updatedAt);

          const cardFields = {
            chunk,
            ipa: safeString(c.ipa, "", 300) || null,
            language: safeString(c.language, "en-US", 20) || "en-US",
            meaning,
            meaningAr: safeString(c.meaningAr, "", 500).trim() || null,
            example: safeString(c.example, "", 2000) || null,
            category: normalizeCategory(safeString(c.category, "General", 100)),
            wordType: normalizeWordType(safeString(c.wordType, "N/A", 60)),
            tense: safeString(c.tense, "N/A", 60) || "N/A",
            conclusions: safeString(c.conclusions, "", 4000) || null,
            imageUrl: null,
            audioUrl: safeMediaUrl(c.audioUrl),
            imageRef: null,
            fsrsState: clampInt(c.fsrsState, 0, 3, 0),
            stability: clampNumber(c.stability, 0, 1000, 0),
            difficulty: clampNumber(c.difficulty, 0, 1000, 0),
            elapsedDays: clampInt(c.elapsedDays, 0, 36500, 0),
            scheduledDays: clampInt(c.scheduledDays, 0, 36500, 0),
            reps: clampInt(c.reps, 0, 10000, 0),
            lapses: clampInt(c.lapses, 0, 10000, 0),
            learningSteps: clampInt(c.learningSteps, 0, 10000, 0),
            due: safeDate(c.due),
            lastReview: c.lastReview ? safeDate(c.lastReview) : null,
            createdAt: safeDate(c.createdAt),
            updatedAt: guestUpdatedAt,
          };

          if (!dbCard) {
            await tx.card.create({
              data: {
                ...cardFields,
                userId,
              }
            });
            cardsMigrated++;
            reviewRepsMigrated += cardFields.reps;
          } else if (guestUpdatedAt > dbCard.updatedAt) {
            await tx.card.update({
              where: { id: dbCard.id },
              data: cardFields
            });
            cardsMigrated++;
            reviewRepsMigrated += cardFields.reps;
          }
        }
      }

      // ── Migrate Daily Stats ──────────────────────────────────────────
      let statsMigrated = 0;
      if (stats.length > 0) {
        for (const s of stats) {
          if (!isRecord(s)) continue;
          const date = safeString(s.date).trim();
          if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
          const cardsStudied = clampInt(s.cardsStudied, 0, 10000, 0);
          const correctCount = clampInt(s.correctCount, 0, cardsStudied, 0);
          const sessionMinutes = clampNumber(s.sessionMinutes, 0, 1440, 0);

          await tx.studyStat.upsert({
            where: { userId_date: { userId, date } },
            create: {
              userId,
              date,
              cardsStudied,
              correctCount,
              sessionMinutes,
            },
            update: {
              cardsStudied: { increment: cardsStudied },
              correctCount: { increment: correctCount },
              sessionMinutes: { increment: sessionMinutes },
            },
          });
          statsMigrated++;
        }
      }

      // ── Migrate Journey Progress ──────────────────────────────────────
      if (journeyProgress.length > 0) {
        const mergedJourneyRows = mergeLegacyJourneyProgress(
          journeyProgress
            .filter((jp): jp is Record<string, unknown> => isRecord(jp))
            .map((jp) => ({
              level: safeString(jp.level).trim(),
              progress: clampInt(jp.progress, 0, 100000, 0),
              dailyTarget: clampInt(jp.dailyTarget, 1, 500, 10),
              lastUnlock: safeString(jp.lastUnlock, "") || null,
              isActive: Boolean(jp.isActive),
            }))
            .filter((jp) => jp.level.length > 0)
        );

        for (const jp of mergedJourneyRows) {
          await tx.journeyProgress.upsert({
            where: { userId_level: { userId, level: jp.level } },
            create: {
              userId,
              level: jp.level,
              progress: jp.progress,
              dailyTarget: jp.dailyTarget,
              lastUnlock: jp.lastUnlock,
              isActive: jp.isActive,
            },
            update: {
              progress: { increment: jp.progress },
              dailyTarget: jp.dailyTarget,
              lastUnlock: jp.lastUnlock,
              isActive: jp.isActive,
            },
          });
        }
      }

      // ── Migrate Reading Progress (monotonic maxProgressPercentage) ────
      if (readingProgress.length > 0) {
        const existingProgresses = await tx.readingProgress.findMany({
          where: { userId },
        });
        const existingProgressMap = new Map(
          existingProgresses.map((p) => [p.itemId, p])
        );

        for (const rp of readingProgress) {
          if (!isRecord(rp)) continue;
          const itemId = safeString(rp.itemId).trim();
          const itemType =
            rp.itemType === "BOOK" || rp.itemType === "STORY" || rp.itemType === "ARTICLE"
              ? rp.itemType
              : null;
          if (!itemId || !itemType) continue;

          const progressPercentage = clampNumber(rp.progressPercentage, 0, 100, 0);
          const guestMax = Math.max(
            progressPercentage,
            clampNumber(rp.maxProgressPercentage, 0, 100, progressPercentage)
          );
          const guestUpdatedAt = safeDate(rp.updatedAt);
          const dbProgress = existingProgressMap.get(itemId);

          if (!dbProgress) {
            await tx.readingProgress.create({
              data: {
                userId,
                itemId,
                itemType,
                chapterIndex: clampInt(rp.chapterIndex, 0, 10000, 0),
                paragraphIndex: clampInt(rp.paragraphIndex, 0, 100000, 0),
                progressPercentage,
                maxProgressPercentage: guestMax,
                updatedAt: guestUpdatedAt,
              },
            });
          } else {
            const dbMax = Math.max(
              dbProgress.maxProgressPercentage ?? 0,
              dbProgress.progressPercentage ?? 0
            );
            const nextMax = Math.max(dbMax, guestMax);
            if (guestUpdatedAt > dbProgress.updatedAt) {
              await tx.readingProgress.update({
                where: { userId_itemId: { userId, itemId } },
                data: {
                  chapterIndex: clampInt(rp.chapterIndex, 0, 10000, 0),
                  paragraphIndex: clampInt(rp.paragraphIndex, 0, 100000, 0),
                  progressPercentage,
                  maxProgressPercentage: nextMax,
                  updatedAt: guestUpdatedAt,
                },
              });
            } else if (nextMax > dbProgress.maxProgressPercentage) {
              await tx.readingProgress.update({
                where: { userId_itemId: { userId, itemId } },
                data: {
                  maxProgressPercentage: nextMax,
                },
              });
            }
          }
        }
      }

      // ── Migrate Lesson Completions (100% SSOT) ───────────────────────
      let completionsMigrated = 0;
      if (lessonCompletions.length > 0) {
        const existingCompletions = await tx.userLessonCompletion.findMany({
          where: { userId },
          select: { contentType: true, contentId: true, score: true },
        });
        const existingCompletionMap = new Map(
          existingCompletions.map((c) => [`${c.contentType}:${c.contentId}`, c])
        );

        for (const rawComp of lessonCompletions) {
          if (!isRecord(rawComp)) continue;
          const contentType = rawComp.contentType;
          if (
            contentType !== "VOCAB_UNIT" &&
            contentType !== "SHADOWING" &&
            contentType !== "LISTENING" &&
            contentType !== "READING" &&
            contentType !== "READING_CHAPTER" &&
            contentType !== "CAREER_UNIT"
          ) {
            continue;
          }
          const contentId = safeString(rawComp.contentId, "", 80).trim();
          let resolved: {
            contentType: string;
            contentId: string;
            level: string;
          } | null = null;
          if (contentType === "CAREER_UNIT") {
            const parsedCareer = parseCareerUnitId(contentId);
            if (parsedCareer) {
              resolved = {
                contentType: "CAREER_UNIT",
                contentId: buildCareerUnitId(
                  parsedCareer.trackSlug,
                  parsedCareer.unitNum
                ),
                level: "CAREER",
              };
            }
          } else {
            resolved = resolveCompletableContent(contentType, contentId);
          }
          if (!resolved) continue;

          const parsedScore =
            typeof rawComp.score === "number" && Number.isFinite(rawComp.score)
              ? clampInt(rawComp.score, 0, 100, 0)
              : null;

          if (
            (resolved.contentType === "VOCAB_UNIT" ||
              resolved.contentType === "LISTENING" ||
              resolved.contentType === "READING" ||
              resolved.contentType === "READING_CHAPTER" ||
              resolved.contentType === "CAREER_UNIT") &&
            (parsedScore === null || parsedScore < 80)
          ) {
            continue;
          }

          const key = `${resolved.contentType}:${resolved.contentId}`;
          const existing = existingCompletionMap.get(key);
          const mergedScore =
            parsedScore !== null
              ? existing && typeof existing.score === "number"
                ? Math.max(existing.score, parsedScore)
                : parsedScore
              : existing?.score ?? null;
          const completedAt = safeDate(rawComp.completedAt);

          await tx.userLessonCompletion.upsert({
            where: {
              userId_contentType_contentId: {
                userId,
                contentType: resolved.contentType,
                contentId: resolved.contentId,
              },
            },
            create: {
              userId,
              contentType: resolved.contentType,
              contentId: resolved.contentId,
              level: resolved.level,
              score: mergedScore,
              completedAt,
            },
            update: {
              level: resolved.level,
              score: mergedScore,
            },
          });

          existingCompletionMap.set(key, {
            contentType: resolved.contentType,
            contentId: resolved.contentId,
            score: mergedScore,
          });
          if (!existing) {
            completionsMigrated++;
          }
        }
      }

      // ── Migrate Active Curriculum Level (only when DB cefrLevel is null) ──
      let activeLevelMigrated = false;
      const resolvedActiveLevel = resolveActiveCurriculumLevel(
        safeString(activeLevel, "", 20)
      );
      if (resolvedActiveLevel) {
        const levelUpdate = await tx.user.updateMany({
          where: { id: userId, cefrLevel: null },
          data: {
            cefrLevel: resolvedActiveLevel,
            cefrUpdatedAt: new Date(),
          },
        });
        activeLevelMigrated = levelUpdate.count > 0;
      }

      // ── Calculate and Award Retroactive XP ─────────────────────────────
      const calculatedXp =
        (cardsMigrated * 1) +
        (reviewRepsMigrated * 1) +
        (statsMigrated * 5) +
        (completionsMigrated * 10);

      const finalMigrationXp = Math.min(calculatedXp, 1000);

      if (finalMigrationXp > 0) {
        await awardXP(userId, finalMigrationXp, "guest_migration", tx, {
          sourceType: "guest_migration",
          sourceId: userId,
          dedupeKey: `guest-migration:${userId}`,
        });
      }

      return {
        alreadyMigrated: false,
        cardsMigrated,
        statsMigrated,
        completionsMigrated,
        activeLevelMigrated,
        finalMigrationXp,
      };
    });

    // Update user current and best streaks in the database
    try {
      await updateUserStreak(userId);
    } catch {
      console.error("Failed to update user streak during migration.");
    }

    return NextResponse.json({
      success: true,
      alreadyMigrated: migrationTxResult.alreadyMigrated,
      cardsMigrated: migrationTxResult.cardsMigrated,
      statsMigrated: migrationTxResult.statsMigrated,
      completionsMigrated: migrationTxResult.completionsMigrated,
      activeLevelMigrated: migrationTxResult.activeLevelMigrated,
      xpMigrated: migrationTxResult.finalMigrationXp,
    });
  } catch (err) {
    return handleApiError(err, "Migration failed");
  }
}
