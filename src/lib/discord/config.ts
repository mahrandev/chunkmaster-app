import { z } from "zod";

// pg also accepts host overrides in the query string. Use the disposable cluster only.
export function isPilotDatabase(value?: string) {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "postgresql:" && url.hostname === "127.0.0.1" &&
      url.port === "56293" && url.pathname === "/postgres" && !url.search && !url.hash;
  } catch {
    return false;
  }
}

export const snowflake = z.string().regex(/^[1-9]\d{16,19}$/);
const schema = z.object({
  DISCORD_MODE: z.enum(["test", "production"]),
  DISCORD_ORIGIN: z.string().url(),
  DISCORD_CLIENT_ID: snowflake,
  DISCORD_CLIENT_SECRET: z.string().min(1),
  DISCORD_BOT_TOKEN: z.string().min(1),
  DISCORD_GUILD_ID: snowflake,
  DISCORD_INVITE: z.string().regex(/^https:\/\/(?:discord\.gg\/|discord\.com\/invite\/)[\w-]+$/),
  DISCORD_ROLE_LINKED: snowflake,
  DISCORD_ROLE_A1: snowflake,
  DISCORD_ROLE_A2: snowflake,
  DISCORD_ROLE_B1: snowflake,
  DISCORD_ROLE_B2: snowflake,
  DISCORD_REVIEW_ROLES: z.string().transform(value => value.split(",")).pipe(z.array(snowflake).min(1)),
  DISCORD_DRAIN: z.enum(["true", "false"]).optional(),
});

export function discordConfig(env: NodeJS.ProcessEnv = process.env) {
  if (env.DISCORD_MODE !== "test" && env.DISCORD_MODE !== "production") return null;
  const parsed = schema.safeParse(env);
  if (!parsed.success) return null;
  const e = parsed.data;
  const url = new URL(e.DISCORD_ORIGIN);
  const live = e.DISCORD_MODE === "production";
  const liveGuild = env.DISCORD_LIVE_GUILD_ID?.trim() || "";
  const allowLocalLive =
    !live &&
    env.DISCORD_ALLOW_LOCAL_LIVE_GUILD === "true" &&
    !env.VERCEL_ENV &&
    isPilotDatabase(env.DATABASE_URL);
  if (url.origin !== e.DISCORD_ORIGIN) return null;
  if (live && (!liveGuild || e.DISCORD_GUILD_ID !== liveGuild)) return null;
  if (!live && !allowLocalLive && liveGuild && e.DISCORD_GUILD_ID === liveGuild) return null;
  if (live && (env.VERCEL_ENV !== "production" || url.protocol !== "https:")) return null;
  if (!live && (!isPilotDatabase(env.DATABASE_URL) || env.VERCEL_ENV === "production" || env.VERCEL_ENV === "preview" ||
    !["http://localhost", "http://127.0.0.1"].includes(url.protocol + "//" + url.hostname))) return null;

  const roles = {
    Linked: e.DISCORD_ROLE_LINKED,
    A1: e.DISCORD_ROLE_A1, A2: e.DISCORD_ROLE_A2,
    B1: e.DISCORD_ROLE_B1, B2: e.DISCORD_ROLE_B2,
  };
  const ids = [e.DISCORD_GUILD_ID, ...Object.values(roles), ...e.DISCORD_REVIEW_ROLES];
  if (new Set(ids).size !== ids.length) return null;
  return {
    guildId: e.DISCORD_GUILD_ID, roles, reviewRoles: e.DISCORD_REVIEW_ROLES,
    clientId: e.DISCORD_CLIENT_ID, secret: e.DISCORD_CLIENT_SECRET,
    bot: e.DISCORD_BOT_TOKEN, origin: url.origin, secure: live,
    invite: e.DISCORD_INVITE, drain: e.DISCORD_DRAIN === "true",
    callback: url.origin + "/api/discord/callback",
  };
}

export type DiscordConfig = NonNullable<ReturnType<typeof discordConfig>>;

type IdentityOnly = Pick<DiscordConfig, "clientId" | "secret" | "origin" | "callback"> & {
  guildId: null;
  invite: null;
  secure: false;
  drain: false;
};

export type DiscordOAuthConfig = DiscordConfig | IdentityOnly;

// Available only to Settings and OAuth. The hub and all automatic grants use discordConfig.
export function discordOAuthConfig(env: NodeJS.ProcessEnv = process.env): DiscordOAuthConfig | null {
  if (env.DISCORD_MODE !== "identity") return discordConfig(env);
  const origin = env.DISCORD_ORIGIN;
  const id = snowflake.safeParse(env.DISCORD_CLIENT_ID);
  const secret = env.DISCORD_CLIENT_SECRET?.trim();
  if (!isPilotDatabase(env.DATABASE_URL) || env.VERCEL_ENV || env.DISCORD_DRAIN === "true" ||
      origin !== "http://localhost:3000" || !id.success || !secret) return null;
  return {
    clientId: id.data, secret, origin, callback: origin + "/api/discord/callback",
    guildId: null, invite: null, secure: false, drain: false,
  };
}
