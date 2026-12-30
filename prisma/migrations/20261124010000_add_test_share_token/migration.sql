-- AlterTable
ALTER TABLE "TestAttempt"
ADD COLUMN IF NOT EXISTS "shareToken" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "TestAttempt_shareToken_key" ON "TestAttempt"("shareToken");
