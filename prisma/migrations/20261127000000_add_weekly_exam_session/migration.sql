-- CreateTable
CREATE TABLE "WeeklyExamSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "cefrLevel" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "groundedScope" JSONB NOT NULL,
    "examPayload" JSONB NOT NULL,
    "attemptId" TEXT,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "submittedAt" TIMESTAMP(3),

    CONSTRAINT "WeeklyExamSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyExamSession_attemptId_key" ON "WeeklyExamSession"("attemptId");

-- CreateIndex
CREATE INDEX "WeeklyExamSession_userId_generatedAt_idx" ON "WeeklyExamSession"("userId", "generatedAt");

-- CreateIndex
CREATE INDEX "WeeklyExamSession_userId_status_idx" ON "WeeklyExamSession"("userId", "status");

-- AddForeignKey
ALTER TABLE "WeeklyExamSession" ADD CONSTRAINT "WeeklyExamSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
