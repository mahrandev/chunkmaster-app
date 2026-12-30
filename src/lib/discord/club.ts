import { prisma } from "@/lib/prisma";
import { isPilotUserAllowed, readPilotAllowlist } from "./pilot-guard";
import { snowflake, type DiscordConfig } from "./config";
import { materialWords } from "./material-words";
import { MANUAL_COMPLETED_TOPICS } from "./completed-lessons";

export type ClubLinkStatus = "review" | "join" | "pending" | "removing";

export async function clubMember(userId: string, guildId: string) {
  const member = await prisma.discordLink.findFirst({
    where: { userId, guildId, status: "synced", unlinkAt: null },
    select: { discordUserId: true, appliedLevel: true, user: { select: { speakingDays: true } } },
  });
  if (!member || !isPilotUserAllowed(readPilotAllowlist(), [member.discordUserId])) return null;
  return { level: member.appliedLevel, days: member.user.speakingDays };
}

export async function clubAccess(userId: string, guildId: string): Promise<
  | { member: { level: string | null; days: number }; linkStatus: null }
  | { member: null; linkStatus: ClubLinkStatus | null }
> {
  const link = await prisma.discordLink.findFirst({
    where: { userId, guildId },
    select: {
      discordUserId: true,
      appliedLevel: true,
      status: true,
      unlinkAt: true,
      user: { select: { speakingDays: true } },
    },
  });
  if (!link || !isPilotUserAllowed(readPilotAllowlist(), [link.discordUserId])) {
    return { member: null, linkStatus: null };
  }
  if (link.status === "synced" && !link.unlinkAt) {
    return { member: { level: link.appliedLevel, days: link.user.speakingDays }, linkStatus: null };
  }
  const linkStatus: ClubLinkStatus = link.unlinkAt
    ? "removing"
    : link.status === "review" || link.status === "join"
      ? link.status
      : "pending";
  return { member: null, linkStatus };
}

export function roomUrl(config: DiscordConfig, level: string | null) {
  const id = snowflake.safeParse(process.env["DISCORD_ROOM_" + level]);
  const channel = id.success ? id.data : "@home";
  return "https://discord.com/channels/" + config.guildId + "/" + channel;
}

export async function completedTopics(guildId: string): Promise<Record<string, string>> {
  const rows = await prisma.speakingRecap.findMany({
    where: { guildId, topic: { not: null } },
    select: { topic: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  const map: Record<string, string> = { ...MANUAL_COMPLETED_TOPICS };
  for (const row of rows) {
    if (row.topic) map[row.topic] = row.createdAt.toISOString().slice(0, 10);
  }
  return map;
}

export async function recaps(guildId: string, id?: string, cursor?: string) {
  const rows = await prisma.speakingRecap.findMany({
    where: { guildId, ...(id && { id }) },
    ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 7,
  });
  return {
    next: rows.length > 6 ? rows[5].id : null,
    items: rows.slice(0, 6).map(({ id, title, topic, grammar, sound, words, material, correction, createdAt }) => ({
      id, title, topic, grammar, sound, correction, material, date: createdAt.toISOString().slice(0, 10),
      cards: words ? materialWords(words)?.cards ?? [] : [],
    })),
  };
}

export type Archive = Awaited<ReturnType<typeof recaps>>;
