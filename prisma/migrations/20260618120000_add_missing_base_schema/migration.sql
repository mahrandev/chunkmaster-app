-- Migration: add_missing_base_schema
--
-- This migration backfills schema objects that were created during development
-- with prisma db push but were never captured in migrations. It must run before
-- 20260618130000_practice_challenge_xp_idempotency, because that later
-- migration expects the base XpEvent table to already exist.

-- User columns added after the initial migration.
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "migratedAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "currentStreak" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "bestStreak" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "xp" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lastLoginDate" TEXT;
CREATE INDEX IF NOT EXISTS "User_xp_idx" ON "User"("xp");

-- The schema no longer uses password auth. Drop the legacy column after the
-- auth migration has moved the app to external providers.
ALTER TABLE "User" DROP COLUMN IF EXISTS "password";

-- Card FSRS columns. Preserve useful SM-2 data before dropping legacy columns.
ALTER TABLE "Card" ADD COLUMN IF NOT EXISTS "fsrsState" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Card" ADD COLUMN IF NOT EXISTS "stability" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Card" ADD COLUMN IF NOT EXISTS "difficulty" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Card" ADD COLUMN IF NOT EXISTS "elapsedDays" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Card" ADD COLUMN IF NOT EXISTS "scheduledDays" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Card" ADD COLUMN IF NOT EXISTS "reps" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Card" ADD COLUMN IF NOT EXISTS "lapses" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Card" ADD COLUMN IF NOT EXISTS "learningSteps" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Card" ADD COLUMN IF NOT EXISTS "due" TIMESTAMP(3);
ALTER TABLE "Card" ADD COLUMN IF NOT EXISTS "lastReview" TIMESTAMP(3);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'Card' AND column_name = 'repetitions'
  ) THEN
    UPDATE "Card"
    SET "reps" = "repetitions"
    WHERE "reps" = 0 AND "repetitions" IS NOT NULL AND "repetitions" > 0;

    UPDATE "Card"
    SET "fsrsState" = 2
    WHERE "fsrsState" = 0 AND "repetitions" IS NOT NULL AND "repetitions" > 0;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'Card' AND column_name = 'interval'
  ) THEN
    UPDATE "Card"
    SET "scheduledDays" = GREATEST("interval", 0)
    WHERE "scheduledDays" = 0 AND "interval" IS NOT NULL AND "interval" > 0;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'Card' AND column_name = 'nextReviewDate'
  ) THEN
    UPDATE "Card"
    SET "due" = "nextReviewDate"
    WHERE "due" IS NULL AND "nextReviewDate" IS NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'Card' AND column_name = 'lastReviewDate'
  ) THEN
    UPDATE "Card"
    SET "lastReview" = "lastReviewDate"
    WHERE "lastReview" IS NULL AND "lastReviewDate" IS NOT NULL;
  END IF;
END $$;

UPDATE "Card" SET "due" = CURRENT_TIMESTAMP WHERE "due" IS NULL;
ALTER TABLE "Card" ALTER COLUMN "due" SET DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Card" ALTER COLUMN "due" SET NOT NULL;

DROP INDEX IF EXISTS "Card_userId_nextReviewDate_idx";
CREATE INDEX IF NOT EXISTS "Card_userId_due_idx" ON "Card"("userId", "due");
CREATE UNIQUE INDEX IF NOT EXISTS "Card_userId_chunk_key" ON "Card"("userId", "chunk");

ALTER TABLE "Card" DROP COLUMN IF EXISTS "easeFactor";
ALTER TABLE "Card" DROP COLUMN IF EXISTS "interval";
ALTER TABLE "Card" DROP COLUMN IF EXISTS "repetitions";
ALTER TABLE "Card" DROP COLUMN IF EXISTS "nextReviewDate";
ALTER TABLE "Card" DROP COLUMN IF EXISTS "lastReviewDate";

-- Study and preferences additions.
ALTER TABLE "StudyStat" ADD COLUMN IF NOT EXISTS "cleanBonusAwarded" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "UserPreference" ADD COLUMN IF NOT EXISTS "language" TEXT NOT NULL DEFAULT 'en';
ALTER TABLE "UserPreference" ADD COLUMN IF NOT EXISTS "seenHelpKeys" TEXT NOT NULL DEFAULT '[]';

-- Achievements.
CREATE TABLE IF NOT EXISTS "Achievement" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "nameEn" TEXT NOT NULL,
    "nameAr" TEXT NOT NULL,
    "descriptionEn" TEXT NOT NULL,
    "descriptionAr" TEXT NOT NULL,
    "icon" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "targetValue" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Achievement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Achievement_key_key" ON "Achievement"("key");

CREATE TABLE IF NOT EXISTS "UserAchievement" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "achievementId" TEXT NOT NULL,
    "unlockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserAchievement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "UserAchievement_userId_achievementId_key" ON "UserAchievement"("userId", "achievementId");
CREATE INDEX IF NOT EXISTS "UserAchievement_userId_idx" ON "UserAchievement"("userId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'UserAchievement_userId_fkey' AND n.nspname = current_schema()
  ) THEN
    ALTER TABLE "UserAchievement"
    ADD CONSTRAINT "UserAchievement_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'UserAchievement_achievementId_fkey' AND n.nspname = current_schema()
  ) THEN
    ALTER TABLE "UserAchievement"
    ADD CONSTRAINT "UserAchievement_achievementId_fkey"
    FOREIGN KEY ("achievementId") REFERENCES "Achievement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- AI explanation cache.
CREATE TABLE IF NOT EXISTS "AiExplanation" (
    "id" TEXT NOT NULL,
    "chunk" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "response" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AiExplanation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AiExplanation_chunk_action_key" ON "AiExplanation"("chunk", "action");
CREATE INDEX IF NOT EXISTS "AiExplanation_chunk_idx" ON "AiExplanation"("chunk");

-- Reading library.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'ReadingItemType' AND n.nspname = current_schema()
  ) THEN
    CREATE TYPE "ReadingItemType" AS ENUM ('BOOK', 'ARTICLE');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "ReadingProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "itemType" "ReadingItemType" NOT NULL,
    "chapterIndex" INTEGER NOT NULL DEFAULT 0,
    "paragraphIndex" INTEGER NOT NULL DEFAULT 0,
    "progressPercentage" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "maxProgressPercentage" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReadingProgress_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ReadingProgress_userId_itemId_key" ON "ReadingProgress"("userId", "itemId");
CREATE INDEX IF NOT EXISTS "ReadingProgress_userId_idx" ON "ReadingProgress"("userId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'ReadingProgress_userId_fkey' AND n.nspname = current_schema()
  ) THEN
    ALTER TABLE "ReadingProgress"
    ADD CONSTRAINT "ReadingProgress_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- Base XP event table. The following migration adds sourceType/sourceId/dedupeKey.
CREATE TABLE IF NOT EXISTS "XpEvent" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "XpEvent_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "XpEvent_userId_createdAt_idx" ON "XpEvent"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "XpEvent_createdAt_idx" ON "XpEvent"("createdAt");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'XpEvent_userId_fkey' AND n.nspname = current_schema()
  ) THEN
    ALTER TABLE "XpEvent"
    ADD CONSTRAINT "XpEvent_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "Book" (
    "id" TEXT NOT NULL,
    "titleEn" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "genre" TEXT NOT NULL,
    "genreAr" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "coverGradient" JSONB,
    "iconName" TEXT,
    "coverImage" TEXT,
    "pagesCount" INTEGER NOT NULL DEFAULT 1,
    "descriptionEn" TEXT NOT NULL,
    "descriptionAr" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'BOOK',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Book_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Chapter" (
    "id" TEXT NOT NULL,
    "bookId" TEXT NOT NULL,
    "chapterIndex" INTEGER NOT NULL,
    "titleEn" TEXT NOT NULL,
    "titleAr" TEXT NOT NULL,
    "paragraphs" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Chapter_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Chapter_bookId_chapterIndex_key" ON "Chapter"("bookId", "chapterIndex");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint c
    JOIN pg_namespace n ON n.oid = c.connamespace
    WHERE c.conname = 'Chapter_bookId_fkey' AND n.nspname = current_schema()
  ) THEN
    ALTER TABLE "Chapter"
    ADD CONSTRAINT "Chapter_bookId_fkey"
    FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
