ALTER TABLE "User" ADD COLUMN "speakingDays" INTEGER NOT NULL DEFAULT 0;

UPDATE "User" u SET "speakingDays" = a.days
FROM (SELECT "userId", count(DISTINCT "dedupeKey")::integer AS days
      FROM "XpEvent" WHERE "sourceType" = 'DISCORD_SPEAKING' GROUP BY "userId") a
WHERE u.id = a."userId";

CREATE TABLE "SpeakingRecap" (
  "id" TEXT PRIMARY KEY,
  "guildId" TEXT NOT NULL,
  "topic" TEXT,
  "title" TEXT NOT NULL,
  "grammar" TEXT NOT NULL,
  "sound" TEXT NOT NULL,
  "correction" TEXT,
  "words" TEXT,
  "material" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "SpeakingRecap_guildId_createdAt_id_idx" ON "SpeakingRecap" ("guildId", "createdAt", "id");
