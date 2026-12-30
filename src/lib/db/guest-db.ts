/**
 * GuestDB — Dexie.js IndexedDB database for unauthenticated (guest) users.
 *
 * Mirrors the Prisma schema so that data can be migrated to PostgreSQL
 * seamlessly when the guest registers an account.
 *
 * Tables: guestCards, guestStats, guestJourneyProgress
 */

import Dexie, { type Table, type Transaction } from "dexie";

// ─── Guest Card (mirrors Prisma Card model) ──────────────────────────────────

export interface GuestCard {
  id: string; // client-generated cuid-like string
  chunk: string;
  ipa?: string | null;
  meaning: string;
  meaningAr?: string | null;
  example?: string | null;
  category?: string | null;
  wordType: string;
  tense: string;
  conclusions?: string | null;
  language: string;
  imageRef?: string | null;
  imageUrl?: string | null;
  audioUrl?: string | null;
  fsrsState: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  learningSteps: number;
  due: string; // ISO string for IndexedDB compatibility
  lastReview?: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Guest Stat (mirrors Prisma StudyStat model) ─────────────────────────────

export interface GuestStat {
  date: string; // YYYY-MM-DD — primary key
  cardsStudied: number;
  correctCount: number;
  sessionMinutes: number;
}

// ─── Guest Journey Progress ───────────────────────────────────────────────────

export interface GuestJourneyProgress {
  level: string; // e.g. "A1", "4000_Book_1" — primary key
  progress: number;
  dailyTarget: number;
  lastUnlock?: string | null; // YYYY-MM-DD
  isActive: boolean;
}

// ─── Guest Reading Progress ───────────────────────────────────────────────────

export interface GuestReadingProgress {
  itemId: string; // primary key
  itemType: "BOOK" | "STORY" | "ARTICLE";
  chapterIndex: number;
  paragraphIndex: number;
  progressPercentage: number;
  maxProgressPercentage?: number; // Monotonic 100% SSOT added in Dexie v6
  updatedAt: string;
}

// ─── Guest Lesson Completions (100% SSOT) ─────────────────────────────────────

export interface GuestLessonCompletion {
  id: string; // "${contentType}:${contentId}" — primary key
  contentType: "VOCAB_UNIT" | "SHADOWING" | "LISTENING" | "READING" | "READING_CHAPTER" | "CAREER_UNIT";
  contentId: string;
  level: "A1" | "A2" | "B1" | "B2" | "CAREER";
  score?: number | null;
  completedAt: string;
  updatedAt: string;
}

export interface CachedBook {
  id: string; // matches book.id
  data: unknown;  // The full Book object including chapters
  cachedAt: string;
}

export interface CachedTtsAudio {
  key: string; // "${normalizedText}::${gender}::${lang}"
  audioDataUrl: string; // data:audio/wav;base64,...
  createdAt: string;
}

type LegacyGuestCard = Partial<GuestCard> & {
  easeFactor?: unknown;
  interval?: unknown;
  repetitions?: unknown;
  nextReviewDate?: unknown;
  lastReviewDate?: unknown;
};

// ─── Database Class ───────────────────────────────────────────────────────────

export async function upgradeGuestDbV6ToV7(tx: Transaction) {
  const jpTable = tx.table<GuestJourneyProgress, string>("guestJourneyProgress");
  const c1Row = await jpTable.get("C1");
  if (c1Row) {
    const b2Row = await jpTable.get("B2");
    if (b2Row) {
      await jpTable.put({
        ...b2Row,
        isActive: Boolean(b2Row.isActive || c1Row.isActive),
        dailyTarget: Math.max(b2Row.dailyTarget ?? 10, c1Row.dailyTarget ?? 10),
      });
    } else {
      await jpTable.put({
        ...c1Row,
        level: "B2",
        progress: 0,
      });
    }
    await jpTable.delete("C1");
  }
  await tx
    .table<GuestCard, string>("guestCards")
    .where("category")
    .equals("Journey: C1")
    .modify({ category: "Journey: B2" });
}

class GuestDatabase extends Dexie {
  guestCards!: Table<GuestCard, string>;
  guestStats!: Table<GuestStat, string>;
  guestJourneyProgress!: Table<GuestJourneyProgress, string>;
  guestReadingProgress!: Table<GuestReadingProgress, string>;
  cachedBooks!: Table<CachedBook, string>;
  ttsCache!: Table<CachedTtsAudio, string>;
  guestLessonCompletions!: Table<GuestLessonCompletion, string>;

  constructor() {
    super("ChunkMasterGuest");

    this.version(1).stores({
      guestCards: "id, chunk, category, wordType, tense, nextReviewDate, createdAt",
      guestStats: "date",
      guestJourneyProgress: "level",
    });

    this.version(2).stores({
      guestCards: "id, chunk, category, wordType, tense, due, createdAt",
      guestStats: "date",
      guestJourneyProgress: "level",
    }).upgrade(tx => {
      // Destructive migration to FSRS: Reset existing cards to New state
      return tx.table("guestCards").toCollection().modify((card: LegacyGuestCard) => {
        card.fsrsState = 0;
        card.stability = 0;
        card.difficulty = 0;
        card.elapsedDays = 0;
        card.scheduledDays = 0;
        card.reps = 0;
        card.lapses = 0;
        card.learningSteps = 0;
        card.due = new Date().toISOString();
        card.lastReview = null;

        delete card.easeFactor;
        delete card.interval;
        delete card.repetitions;
        delete card.nextReviewDate;
        delete card.lastReviewDate;
      });
    });

    this.version(3).stores({
      guestCards: "id, chunk, category, wordType, tense, due, createdAt",
      guestStats: "date",
      guestJourneyProgress: "level",
      guestReadingProgress: "itemId",
    });

    this.version(4).stores({
      guestCards: "id, chunk, category, wordType, tense, due, createdAt",
      guestStats: "date",
      guestJourneyProgress: "level",
      guestReadingProgress: "itemId",
      cachedBooks: "id",
    });

    this.version(5).stores({
      guestCards: "id, chunk, category, wordType, tense, due, createdAt",
      guestStats: "date",
      guestJourneyProgress: "level",
      guestReadingProgress: "itemId",
      cachedBooks: "id",
      ttsCache: "key, createdAt",
    });

    this.version(6)
      .stores({
        guestCards: "id, chunk, category, wordType, tense, due, createdAt",
        guestStats: "date",
        guestJourneyProgress: "level",
        guestReadingProgress: "itemId",
        cachedBooks: "id",
        ttsCache: "key, createdAt",
        guestLessonCompletions: "id, contentType, level, completedAt",
      })
      .upgrade((tx) =>
        tx
          .table("guestReadingProgress")
          .toCollection()
          .modify((rp: Partial<GuestReadingProgress>) => {
            const current =
              typeof rp.progressPercentage === "number" &&
              Number.isFinite(rp.progressPercentage)
                ? rp.progressPercentage
                : 0;
            const maxVal =
              typeof rp.maxProgressPercentage === "number" &&
              Number.isFinite(rp.maxProgressPercentage)
                ? rp.maxProgressPercentage
                : current;
            rp.maxProgressPercentage = Math.max(current, maxVal);
          })
      );

    this.version(7)
      .stores({
        guestCards: "id, chunk, category, wordType, tense, due, createdAt",
        guestStats: "date",
        guestJourneyProgress: "level",
        guestReadingProgress: "itemId",
        cachedBooks: "id",
        ttsCache: "key, createdAt",
        guestLessonCompletions: "id, contentType, level, completedAt",
      })
      .upgrade(upgradeGuestDbV6ToV7);

    this.version(8).stores({
      guestCards: "id, chunk, category, wordType, tense, due, createdAt",
      guestStats: "date",
      guestJourneyProgress: "level",
      guestReadingProgress: "itemId",
      cachedBooks: "id",
      ttsCache: "key, createdAt",
      guestLessonCompletions: "id, contentType, level, completedAt",
    });
  }
}



// Singleton — only instantiated in the browser
let _db: GuestDatabase | null = null;

export function getGuestDb(): GuestDatabase {
  if (typeof window === "undefined") {
    throw new Error("GuestDB can only be accessed in the browser.");
  }
  if (!_db) {
    _db = new GuestDatabase();
  }
  return _db;
}

// ─── Utility: generate a simple guest ID ─────────────────────────────────────

export function generateGuestId(): string {
  if (typeof window !== "undefined" && typeof window.crypto?.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return `guest_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

// ─── Today's date string ──────────────────────────────────────────────────────

export function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}
