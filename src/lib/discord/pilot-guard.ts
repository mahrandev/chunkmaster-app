// Server-side allowlist for staged Discord pilots (e.g., 3-5 participants).
// Unset/empty means normal open behavior. Status and unlink/role-removal always stay open.

const SNOWFLAKE_RE = /^[1-9]\d{16,19}$/;

function parseIdList(raw?: string): Set<string> | null {
  if (!raw?.trim()) return null;
  const ids = raw
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
  return new Set(ids);
}

export interface DiscordPilotAllowlist {
  userIds: Set<string> | null;
  channelIds: Set<string> | null;
}

export function readPilotAllowlist(
  env: Record<string, string | undefined> = process.env
): DiscordPilotAllowlist {
  return {
    userIds: parseIdList(env.DISCORD_PILOT_USER_IDS),
    channelIds: parseIdList(env.DISCORD_PILOT_CHANNEL_IDS),
  };
}

export function isPilotUserAllowed(
  allowlist: DiscordPilotAllowlist,
  candidateIds: Array<string | undefined | null>
): boolean {
  if (!allowlist.userIds) return true;
  return candidateIds.some((id) => Boolean(id && allowlist.userIds!.has(id)));
}

export function isPilotChannelAllowed(
  allowlist: DiscordPilotAllowlist,
  channelId?: string | null
): boolean {
  if (!allowlist.channelIds) return true;
  if (!channelId || !SNOWFLAKE_RE.test(channelId)) return false;
  return allowlist.channelIds.has(channelId);
}
