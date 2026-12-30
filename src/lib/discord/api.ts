import { z } from "zod";
import { snowflake, type DiscordConfig, type DiscordOAuthConfig } from "./config";

const api = "https://discord.com/api/v10";
export class DiscordFailure extends Error {
  constructor(readonly reason: "join" | "review" | "limited" | "retry", readonly delay = 60) {
    super(reason);
  }
}

async function request(path: string, init: RequestInit) {
  const res = await fetch(api + path, {
    ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(3000),
  });
  if (res.ok) return res;
  if (res.status === 429) {
    const body = await res.json().catch(() => null);
    const seconds = Math.max(Number(res.headers.get("Retry-After")) || 0, Number(body?.retry_after) || 0);
    throw new DiscordFailure("limited", Math.ceil(seconds || 60));
  }
  if (res.status === 404 && (await res.json().catch(() => null))?.code === 10007) {
    throw new DiscordFailure("join");
  }
  throw new DiscordFailure(res.status >= 500 ? "retry" : "review");
}

export function authorizeUrl(c: DiscordOAuthConfig, state: string) {
  return "https://discord.com/oauth2/authorize?" + new URLSearchParams({
    client_id: c.clientId, redirect_uri: c.callback, response_type: "code",
    scope: "identify", state, prompt: "consent",
  });
}

export async function identify(c: DiscordOAuthConfig, code: string) {
  const credentials = { client_id: c.clientId, client_secret: c.secret };
  const token = await request("/oauth2/token", {
    method: "POST",
    body: new URLSearchParams({
      ...credentials, grant_type: "authorization_code", redirect_uri: c.callback, code,
    }),
  });
  const { access_token } = z.object({ access_token: z.string().min(1) }).parse(await token.json());
  try {
    const me = await request("/users/@me", { headers: { Authorization: "Bearer " + access_token } });
    return z.object({ id: snowflake, username: z.string().min(1).max(64) }).parse(await me.json());
  } finally {
    // Never keep a token for later retries, even if revocation is unavailable.
    await request("/oauth2/token/revoke", {
      method: "POST", body: new URLSearchParams({ ...credentials, token: access_token }),
    }).catch(() => undefined);
  }
}

export function guildMember(c: DiscordConfig, id: string) {
  const memberPath = "/guilds/" + c.guildId + "/members/" + snowflake.parse(id);
  const headers = { Authorization: "Bot " + c.bot };
  return {
    async read() {
      const res = await request(memberPath, { headers });
      return z.object({
        roles: z.array(snowflake), pending: z.boolean().optional(),
        user: z.object({ id: z.literal(id), bot: z.boolean().optional() }),
      }).parse(await res.json());
    },
    async change(role: string, method: "PUT" | "DELETE") {
      if (!Object.values(c.roles).includes(role) || (c.drain && method === "PUT")) {
        throw new DiscordFailure("review");
      }
      await request(memberPath + "/roles/" + role, { headers, method });
    },
  };
}
