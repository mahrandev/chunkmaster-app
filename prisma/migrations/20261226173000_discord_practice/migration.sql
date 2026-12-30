-- CreateTable
CREATE TABLE "DiscordChallenge" (
    "userId" TEXT NOT NULL,
    "proof" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "discordUserId" TEXT,
    "username" TEXT,

    CONSTRAINT "DiscordChallenge_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "PracticeRank" (
    "userId" TEXT NOT NULL,
    "level" TEXT NOT NULL,

    CONSTRAINT "PracticeRank_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "DiscordLink" (
    "userId" TEXT NOT NULL,
    "discordUserId" TEXT NOT NULL,
    "guildId" TEXT NOT NULL,
    "appliedLevel" TEXT,
    "managedRoleIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" TEXT NOT NULL DEFAULT 'pending',
    "unlinkAt" TIMESTAMP(3),
    "syncedAt" TIMESTAMP(3),
    "leaseUntil" TIMESTAMP(3),
    "retryAt" TIMESTAMP(3),
    "revision" INTEGER NOT NULL DEFAULT 0,
    "windowStart" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "failures" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "DiscordLink_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "DiscordChallenge_expiresAt_idx" ON "DiscordChallenge"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "DiscordLink_discordUserId_key" ON "DiscordLink"("discordUserId");

-- AddForeignKey
ALTER TABLE "DiscordChallenge" ADD CONSTRAINT "DiscordChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PracticeRank" ADD CONSTRAINT "PracticeRank_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DiscordLink" ADD CONSTRAINT "DiscordLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
