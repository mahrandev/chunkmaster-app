import { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { button, link, message } from "./practice-commands";

type Classroom = { kind: "classroom"; user: string; channel: string };
export type ClassroomJob = Classroom & (
  | { action: "publish"; id: string; lessonTitle: string; announcement: string; path?: string }
  | { action: "attendance" | "page" | "check" | "approve" | "close" | "finish";
      id?: string; selected?: string[]; page?: number }
);

const pageSize = 20;
const checkWindow = 90 * 60_000;
const reviewWindow = 24 * 60 * 60_000;
const expired = () => message("No active session here. Check the latest announcement.");
const synced = { status: "synced", unlinkAt: null };

async function approve(tx: Prisma.TransactionClient, id: string, guildId: string, selected: string[],
  title: string, now: Date) {
  // Lock active links in a stable order. A stale menu must never award a different account.
  const rows = await tx.$queryRaw<{ userId: string }[]>`
    SELECT l."userId" FROM "DiscordLink" l
    INNER JOIN "DiscordCheckIn" c ON c."userId" = l."userId"
    WHERE c."classId" = ${id} AND c."approvedAt" IS NULL
      AND l."guildId" = ${guildId} AND l.status = 'synced' AND l."unlinkAt" IS NULL
      AND l."discordUserId" IN (${Prisma.join(selected)})
    ORDER BY l."userId" FOR UPDATE OF l`;
  if (!rows.length) return "No new approvals. Refresh the list to check pending learners.";
  // Use the same daily key as the manual command, even when the class crosses midnight.
  const dedupeKey = "speaking:" + now.toISOString().slice(0, 10);
  const awarded = await tx.xpEvent.createManyAndReturn({
    data: rows.map(({ userId }) => ({ userId, amount: 5, reason: "Speaking · " + title,
      sourceType: "DISCORD_SPEAKING", sourceId: id, dedupeKey })),
    skipDuplicates: true, select: { userId: true },
  });
  if (awarded.length) await tx.user.updateMany({
    where: { id: { in: awarded.map(r => r.userId) } }, data: { xp: { increment: 5 }, speakingDays: { increment: 1 } },
  });
  await tx.discordCheckIn.updateMany({
    where: { classId: id, userId: { in: rows.map(r => r.userId) } }, data: { approvedAt: now },
  });
  return "Confirmed: " + rows.length + " · +5 XP: " + awarded.length + " · Already counted today (UTC): " +
    (rows.length - awarded.length);
}

export async function classroomReply(job: ClassroomJob, guildId: string, now = new Date(), origin = "") {
  const channelId = job.channel;
  const cutoff = new Date(now.getTime() - reviewWindow);
  const reply = await prisma.$transaction(async tx => {
    if (job.action === "publish") {
      await tx.discordClass.deleteMany({ where: { guildId, openedAt: { lte: cutoff } } });
      const created = await tx.discordClass.createMany({ data: [{
        id: job.id, guildId, channelId, lessonTitle: job.lessonTitle, openedAt: now,
      }], skipDuplicates: true });
      if (!created.count) return message("A session was already published. Ask the instructor to review it.");
      return message(job.announcement + "\n\nCheck in within 90 minutes. Participation requires instructor approval.",
        [button("Check In", "check:" + job.id, 3), ...(origin ? [link("Prepare", origin + (job.path ?? "/speaking"))] : [])], false);
    }

    const [session] = await tx.$queryRaw<{ id: string; lessonTitle: string; openedAt: Date }[]>`
      SELECT id, "lessonTitle", "openedAt" FROM "DiscordClass"
      WHERE "guildId" = ${guildId} AND "channelId" = ${channelId}
        AND "closedAt" IS NULL AND "openedAt" > ${cutoff} FOR UPDATE`;
    if (!session || (job.action !== "attendance" && session.id !== job.id)) return expired();
    const { id, lessonTitle } = session;
    if (job.action === "check") {
      if (now.getTime() - session.openedAt.getTime() >= checkWindow) return message("Check-in has ended.");
      const link = await tx.discordLink.findFirst({
        where: { discordUserId: job.user, guildId, ...synced }, select: { userId: true },
      });
      if (!link) return message("Sync your account in ChunkMaster settings first.");
      const { count } = await tx.discordCheckIn.createMany({
        data: [{ classId: id, userId: link.userId, checkedAt: now }], skipDuplicates: true,
      });
      return message(count ? "Checked in · waiting for instructor approval. No XP awarded yet." :
        "Already checked in for this session.");
    }
    if (job.action === "finish") {
      await tx.discordClass.update({ where: { id }, data: { closedAt: now } });
      await tx.discordCheckIn.deleteMany({ where: { classId: id } });
      return message("Session closed. Recorded XP is preserved.");
    }
    let note = "";
    if (job.action === "approve") {
      const ids = [...new Set(job.selected)];
      if (!ids.length || ids.length > pageSize || ids.includes(job.user)) return message("Choose other learners only.");
      note = await approve(tx, id, guildId, ids, lessonTitle, now);
    }
    const where = { classId: id, approvedAt: null, link: { guildId, ...synced } };
    const count = await tx.discordCheckIn.count({ where });
    if (job.action === "close") {
      return message("Close " + lessonTitle + "? This removes the roster and discards " + count + " pending check-ins.",
        [button("Confirm close", "finish:" + id), button("Back", "page:" + id + ":0")]);
    }
    const page = Math.max(0, Math.min(job.page ?? 0, Math.ceil(count / pageSize) - 1));
    const list = await tx.discordCheckIn.findMany({
      where, orderBy: [{ checkedAt: "asc" }, { userId: "asc" }], skip: page * pageSize, take: pageSize,
      select: { link: { select: { discordUserId: true, user: { select: { name: true } } } } },
    });
    const approved = await tx.discordCheckIn.count({ where: { classId: id, approvedAt: { not: null } } });
    const nav = (label: string, n: number) => button(label, "page:" + id + ":" + n);
    const buttons = [nav("Refresh", page)];
    if (page) buttons.push(nav("Previous", page - 1));
    if (count > (page + 1) * pageSize) buttons.push(nav("Next", page + 1));
    buttons.push(button("Close session", "close:" + id));
    const options = list.map(({ link }, i) => ({
      label: (i + 1) + ". " + (link.user.name || "Learner").slice(0, 55) + " · " + link.discordUserId,
      value: link.discordUserId,
    }));
    return message([note, "**" + lessonTitle + "** · Pending: " + count + " · Confirmed: " + approved,
      ...options.map(({ value }, i) => (i + 1) + ". <@" + value + ">")].filter(Boolean).join("\n"),
      buttons, true, options.length ? {
        type: 3, custom_id: "approve:" + id + ":" + page, placeholder: "Select participants to confirm",
        min_values: 1, max_values: options.length, options,
      } : undefined);
  });
  if (job.action === "approve") {
    try { revalidateTag("leaderboard", "max"); } catch { /* No Next cache in local tests. */ }
  }
  return reply;
}
