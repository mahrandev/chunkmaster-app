import type { DiscordLink } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { CurriculumLevel } from "@/data/curriculum-levels";
import { getLevelRank } from "@/lib/active-level";
import { discordConfig, type DiscordConfig } from "./config";
import { DiscordFailure, guildMember } from "./api";
import { isPilotUserAllowed, readPilotAllowlist } from "./pilot-guard";
import { readPracticeLevel } from "./rank";

const day = 86_400_000;
const later = (seconds: number) => new Date(Date.now() + seconds * 1000);

export type SyncHint = Pick<DiscordLink, "status" | "retryAt" | "unlinkAt" | "appliedLevel" | "leaseUntil" | "failures">;

export function syncDue(link: SyncHint | null, level: CurriculumLevel) {
  if (!link || link.failures >= 3 || (link.retryAt && link.retryAt > new Date()) ||
    (link.leaseUntil && link.leaseUntil > new Date())) return false;
  if (["review", "join"].includes(link.status)) return false;
  return Boolean(link.unlinkAt || link.status !== "synced" || !link.appliedLevel ||
    getLevelRank(level) > getLevelRank(link.appliedLevel as CurriculumLevel));
}

async function acquire(link: DiscordLink) {
  const now = new Date();
  const reset = now.getTime() - link.windowStart.getTime() >= day;
  const attempts = reset ? 1 : link.attempts + 1;
  if (attempts > 20) return null;
  // No transaction spans an outbound call. A crashed worker can be replaced after expiry.
  const rows = await prisma.discordLink.updateManyAndReturn({
    where: {
      userId: link.userId, revision: link.revision, guildId: link.guildId,
      AND: [
        { OR: [{ leaseUntil: null }, { leaseUntil: { lte: now } }] },
        { OR: [{ retryAt: null }, { retryAt: { lte: now } }] },
      ],
    },
    data: {
      revision: { increment: 1 }, leaseUntil: later(45), status: "pending",
      attempts, windowStart: reset ? now : link.windowStart,
      retryAt: attempts === 20 ? new Date(link.windowStart.getTime() + day) : later(60),
    },
  });
  return rows[0];
}

function owner(link: DiscordLink) {
  return { userId: link.userId, discordUserId: link.discordUserId, revision: link.revision,
    leaseUntil: { gt: later(4) }, unlinkAt: link.unlinkAt };
}

async function reconcile(c: DiscordConfig, link: DiscordLink, level: CurriculumLevel | null) {
  const member = guildMember(c, link.discordUserId);
  const before = await member.read();
  const allowed = Object.values(c.roles);
  const owned = new Set(link.managedRoleIds);
  const expected = level ? [c.roles[level], c.roles.Linked] : [];
  if (level && (before.pending || before.user.bot ||
      before.roles.some(id => c.reviewRoles.includes(id) || (allowed.includes(id) && !owned.has(id))) ||
      link.managedRoleIds.some(id => !allowed.includes(id)))) throw new DiscordFailure("review");

  // Persist the intent before PUT so a lost HTTP response can be reconciled on retry.
  for (const role of expected) {
    if (before.roles.includes(role)) continue;
    owned.add(role);
    const saved = await prisma.discordLink.updateMany({
      where: owner(link), data: { managedRoleIds: [...owned] },
    });
    if (!saved.count) throw new DiscordFailure("retry");
    await member.change(role, "PUT");
  }

  // Linked first on removal. Never replace an entire member role list.
  const obsolete = allowed.filter(id => owned.has(id) && !expected.includes(id) && before.roles.includes(id));
  for (const role of obsolete) {
    if (!await prisma.discordLink.count({ where: owner(link) })) throw new DiscordFailure("retry");
    await member.change(role, "DELETE");
  }
  const after = await member.read();
  if (expected.some(id => !after.roles.includes(id)) ||
      after.roles.some(id => (owned.has(id) || id === c.roles.Linked || (level && allowed.includes(id))) &&
        !expected.includes(id))) throw new DiscordFailure("review");
  return expected;
}

async function saveRank(link: DiscordLink, level: CurriculumLevel, managedRoleIds: string[]) {
  await prisma.$transaction(async tx => {
    const saved = await tx.discordLink.updateMany({
      where: owner(link),
      data: { managedRoleIds, appliedLevel: level, syncedAt: new Date(),
        status: "synced", leaseUntil: null, failures: 0 },
    });
    if (!saved.count) throw new DiscordFailure("retry");
    const prior = await tx.practiceRank.findUnique({ where: { userId: link.userId } });
    if (prior && getLevelRank(prior.level as CurriculumLevel) > getLevelRank(level)) {
      throw new DiscordFailure("review");
    }
    await tx.practiceRank.upsert({
      where: { userId: link.userId }, create: { userId: link.userId, level }, update: { level },
    });
  });
}

async function recordFailure(link: DiscordLink, error: unknown) {
  const failure = error instanceof DiscordFailure ? error : new DiscordFailure("retry");
  const delay = Math.max(failure.delay, 60 * 2 ** Math.min(5, link.failures));
  await prisma.discordLink.updateMany({
    where: { userId: link.userId, discordUserId: link.discordUserId, revision: link.revision },
    data: { status: failure.reason, leaseUntil: null, failures: { increment: 1 },
      retryAt: new Date(Math.max(link.retryAt?.getTime() ?? 0, later(delay).getTime())) },
  });
}

export async function runSync(c: DiscordConfig, userId: string, unlink = false) {
  if (unlink) {
    // Persist revocation even while another device is granting a role.
    await prisma.discordLink.updateMany({
      where: { userId, guildId: c.guildId, unlinkAt: null, status: "synced", leaseUntil: null },
      data: { unlinkAt: new Date(), failures: 0, status: "pending", retryAt: null, attempts: 0 },
    });
    await prisma.discordLink.updateMany({
      where: { userId, guildId: c.guildId, unlinkAt: null },
      data: { unlinkAt: new Date(), failures: 0, status: "pending" },
    });
  }
  const existing = await prisma.discordLink.findUnique({ where: { userId } });
  if (!existing || existing.guildId !== c.guildId || (c.drain && !existing.unlinkAt)) return;
  if (!existing.unlinkAt && !isPilotUserAllowed(readPilotAllowlist(), [existing.discordUserId])) return;
  const link = await acquire(existing);
  if (!link) return;
  try {
    if (link.unlinkAt) {
      try {
        await reconcile(c, link, null);
      } catch (error) {
        // Unknown Member is authoritative. Unknown Guild / permission failures are not.
        if (!(error instanceof DiscordFailure && error.reason === "join")) throw error;
      }
      await prisma.discordLink.deleteMany({ where: owner(link) });
      return;
    }
    const level = await readPracticeLevel(userId);
    const roles = await reconcile(c, link, level);
    await saveRank(link, level, roles);
  } catch (error) {
    await recordFailure(link, error);
  }
}

// Called only after a committed placement. A provider outage must not mark grading as failed.
export async function syncAfterPlacement(userId: string, level: CurriculumLevel) {
  try {
    const config = discordConfig();
    if (!config || config.drain) return;
    const link = await prisma.discordLink.findUnique({ where: { userId } });
    if (syncDue(link, level)) await runSync(config, userId);
  } catch {
    // The hub and settings independently re-evaluate eligibility.
  }
}
