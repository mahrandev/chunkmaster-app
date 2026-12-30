import { prisma } from "@/lib/prisma";
import { discordConfig, snowflake } from "@/lib/discord/config";
import { guildMember } from "@/lib/discord/api";

const STAFF_CACHE_TTL_MS = 5 * 60 * 1000;
const STAFF_CACHE_MAX_ENTRIES = 500;

interface StaffCacheEntry {
  isStaff: boolean;
  expiresAt: number;
}

const staffRoleCache = new Map<string, StaffCacheEntry>();

function pruneStaffRoleCache(now: number): void {
  if (staffRoleCache.size < STAFF_CACHE_MAX_ENTRIES) return;
  for (const [key, entry] of staffRoleCache) {
    if (entry.expiresAt <= now) {
      staffRoleCache.delete(key);
    }
  }
  while (staffRoleCache.size >= STAFF_CACHE_MAX_ENTRIES) {
    const oldestKey = staffRoleCache.keys().next().value;
    if (oldestKey === undefined) break;
    staffRoleCache.delete(oldestKey);
  }
}

export function clearStaffAccessCache(): void {
  staffRoleCache.clear();
}

export function parseStaffEmails(raw?: string): Set<string> {
  const result = new Set<string>();
  if (!raw) return result;
  for (const part of raw.split(/[,;\s]+/)) {
    const normalized = part.trim().toLowerCase();
    if (normalized && normalized.includes("@")) {
      result.add(normalized);
    }
  }
  return result;
}

export function parseStaffRoleIds(raw?: string): string[] {
  if (!raw) return [];
  const unique = new Set<string>();
  for (const part of raw.split(",")) {
    const parsed = snowflake.safeParse(part.trim());
    if (parsed.success) {
      unique.add(parsed.data);
    }
  }
  return [...unique];
}

export interface StaffCheckInput {
  userId?: string | null;
  email?: string | null;
}

/**
 * Checks whether an authenticated user has Admin/Instructor (staff) access.
 *
 * 1. Immediate env fallback: `STAFF_EMAILS` (comma/semicolon/whitespace separated).
 * 2. Live Discord role check: matches member's guild roles against `DISCORD_STAFF_ROLES`
 *    for any non-unlinking `DiscordLink` (including `review`), cached for 5 minutes.
 *
 * Fails closed (`false`) on missing config, unlinked users, or transient Discord errors.
 * Server-only — never import into client components.
 */
export async function isStaffUser(
  input: StaffCheckInput,
  env: NodeJS.ProcessEnv = process.env
): Promise<boolean> {
  if (!input.userId) return false;

  const staffEmails = parseStaffEmails(env.STAFF_EMAILS);
  if (staffEmails.size > 0) {
    let resolvedEmail: string | null = null;
    if (typeof input.email === "string") {
      resolvedEmail = input.email;
    } else if (
      input.email === undefined &&
      typeof prisma.user?.findUnique === "function"
    ) {
      const userRow = await prisma.user.findUnique({
        where: { id: input.userId },
        select: { email: true },
      });
      resolvedEmail = userRow?.email ?? null;
    }

    if (resolvedEmail && staffEmails.has(resolvedEmail.trim().toLowerCase())) {
      return true;
    }
  }

  const config = discordConfig(env);
  const staffRoleIds = parseStaffRoleIds(env.DISCORD_STAFF_ROLES);
  if (
    !config ||
    staffRoleIds.length === 0 ||
    typeof prisma.discordLink?.findFirst !== "function"
  ) {
    return false;
  }

  const link = await prisma.discordLink.findFirst({
    where: {
      userId: input.userId,
      guildId: config.guildId,
      unlinkAt: null,
    },
    select: { discordUserId: true },
  });

  if (!link) return false;

  const cacheKey = `${config.guildId}:${link.discordUserId}`;
  const now = Date.now();
  const cached = staffRoleCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.isStaff;
  }

  try {
    const member = await guildMember(config, link.discordUserId).read();
    const matched = member.roles.some((roleId) => staffRoleIds.includes(roleId));
    pruneStaffRoleCache(now);
    staffRoleCache.set(cacheKey, {
      isStaff: matched,
      expiresAt: now + STAFF_CACHE_TTL_MS,
    });
    return matched;
  } catch {
    return false;
  }
}
