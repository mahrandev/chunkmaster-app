-- CreateTable
CREATE TABLE IF NOT EXISTS "UserLessonCompletion" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "contentType" TEXT NOT NULL,
    "contentId" TEXT NOT NULL,
    "level" TEXT NOT NULL,
    "score" INTEGER,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserLessonCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "UserLessonCompletion_userId_contentType_contentId_key"
ON "UserLessonCompletion"("userId", "contentType", "contentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "UserLessonCompletion_userId_level_idx"
ON "UserLessonCompletion"("userId", "level");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "UserLessonCompletion_userId_completedAt_idx"
ON "UserLessonCompletion"("userId", "completedAt");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'UserLessonCompletion_userId_fkey'
  ) THEN
    ALTER TABLE "UserLessonCompletion"
    ADD CONSTRAINT "UserLessonCompletion_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;
