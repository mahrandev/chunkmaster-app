import { auth } from "@/lib/auth";
import { discordConfig } from "@/lib/discord/config";
import { clubMember, roomUrl } from "@/lib/discord/club";

// Read membership only on the learner's click, never on each listening or plan view.
export async function GET() {
  const c = discordConfig();
  const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
  if (!c || c.drain) return new Response(null, { status: 404, headers });
  const id = (await auth())?.user?.id;
  const member = id && await clubMember(id, c.guildId);
  const location = member ? roomUrl(c, member.level) : c.origin + "/settings#discord";
  return new Response(null, { status: 303, headers: { ...headers, Location: location } });
}
