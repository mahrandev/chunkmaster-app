-- Add source metadata and idempotency to XP events.
ALTER TABLE "XpEvent" ADD COLUMN "sourceType" TEXT;
ALTER TABLE "XpEvent" ADD COLUMN "sourceId" TEXT;
ALTER TABLE "XpEvent" ADD COLUMN "dedupeKey" TEXT;

-- CreateTable
CREATE TABLE "PracticeChallenge" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "promptFingerprint" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PracticeChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "XpEvent_userId_dedupeKey_key" ON "XpEvent"("userId", "dedupeKey");

-- CreateIndex
CREATE INDEX "XpEvent_userId_sourceType_sourceId_idx" ON "XpEvent"("userId", "sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "PracticeChallenge_userId_createdAt_idx" ON "PracticeChallenge"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PracticeChallenge_userId_status_idx" ON "PracticeChallenge"("userId", "status");

-- CreateIndex
CREATE INDEX "PracticeChallenge_kind_idx" ON "PracticeChallenge"("kind");

-- AddForeignKey
ALTER TABLE "PracticeChallenge" ADD CONSTRAINT "PracticeChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
