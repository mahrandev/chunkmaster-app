CREATE TABLE "DiscordClass" (
    "id" TEXT PRIMARY KEY,
    "guildId" TEXT NOT NULL,
    "channelId" TEXT NOT NULL,
    "lessonTitle" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3)
);
CREATE INDEX "DiscordClass_guildId_openedAt_idx" ON "DiscordClass" ("guildId", "openedAt");
CREATE UNIQUE INDEX "DiscordClass_open_channel" ON "DiscordClass" ("guildId", "channelId") WHERE "closedAt" IS NULL;

CREATE TABLE "DiscordCheckIn" (
    "classId" TEXT NOT NULL REFERENCES "DiscordClass"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "DiscordLink"("userId") ON DELETE CASCADE ON UPDATE CASCADE,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    PRIMARY KEY ("classId", "userId")
);
CREATE INDEX "DiscordCheckIn_userId_idx" ON "DiscordCheckIn" ("userId");
