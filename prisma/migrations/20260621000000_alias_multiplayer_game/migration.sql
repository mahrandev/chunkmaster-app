-- CreateTable
CREATE TABLE "AliasRoom" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'LOBBY',
    "activeTeam" TEXT NOT NULL DEFAULT 'A',
    "roundNumber" INTEGER NOT NULL DEFAULT 0,
    "roundDurationSec" INTEGER NOT NULL DEFAULT 60,
    "targetScore" INTEGER NOT NULL DEFAULT 30,
    "teamAScore" INTEGER NOT NULL DEFAULT 0,
    "teamBScore" INTEGER NOT NULL DEFAULT 0,
    "currentRoundCorrect" INTEGER NOT NULL DEFAULT 0,
    "currentRoundWrong" INTEGER NOT NULL DEFAULT 0,
    "currentSpyPlayerId" TEXT,
    "previousSpyPlayerId" TEXT,
    "lastTeamASpyPlayerId" TEXT,
    "lastTeamBSpyPlayerId" TEXT,
    "currentCardId" TEXT,
    "usedCardIds" TEXT NOT NULL DEFAULT '[]',
    "roundStartedAt" TIMESTAMP(3),
    "roundEndsAt" TIMESTAMP(3),
    "winnerTeam" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AliasRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AliasPlayer" (
    "id" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "nickname" TEXT NOT NULL,
    "team" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "isHost" BOOLEAN NOT NULL DEFAULT false,
    "turnOrder" INTEGER NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AliasPlayer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AliasRoom_code_key" ON "AliasRoom"("code");

-- CreateIndex
CREATE INDEX "AliasRoom_code_idx" ON "AliasRoom"("code");

-- CreateIndex
CREATE INDEX "AliasRoom_expiresAt_idx" ON "AliasRoom"("expiresAt");

-- CreateIndex
CREATE INDEX "AliasRoom_status_idx" ON "AliasRoom"("status");

-- CreateIndex
CREATE INDEX "AliasPlayer_roomId_team_turnOrder_idx" ON "AliasPlayer"("roomId", "team", "turnOrder");

-- CreateIndex
CREATE INDEX "AliasPlayer_roomId_tokenHash_idx" ON "AliasPlayer"("roomId", "tokenHash");

-- AddForeignKey
ALTER TABLE "AliasPlayer" ADD CONSTRAINT "AliasPlayer_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "AliasRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;
