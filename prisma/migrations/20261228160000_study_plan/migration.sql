CREATE TABLE "StudyPlan" (
    "userId" TEXT NOT NULL PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "content" JSONB,
    "generatedAt" TIMESTAMP(3),
    "renewAt" TIMESTAMP(3),
    "placementId" TEXT,
    "completedKey" TEXT,
    "leaseId" TEXT,
    "leaseUntil" TIMESTAMP(3),
    "windowStart" TIMESTAMP(3),
    "attempts" INTEGER NOT NULL DEFAULT 0
);
