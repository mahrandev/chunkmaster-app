import { auth } from "@/lib/auth";
import { discordConfig, snowflake } from "@/lib/discord/config";
import { clubAccess, completedTopics, recaps, roomUrl } from "@/lib/discord/club";
import { MANUAL_COMPLETED_TOPICS } from "@/lib/discord/completed-lessons";
import { isStaffUser } from "@/lib/staff-access";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const id = params.get("recap") ?? undefined;
  const cursor = params.get("cursor") ?? undefined;
  if ((id && cursor) || [id, cursor].some(v => v !== undefined && !snowflake.safeParse(v).success)) {
    return Response.json(null, { status: 400, headers });
  }
  const session = await auth();
  const userId = session?.user?.id;
  const isStaff = userId ? await isStaffUser({ userId, email: session?.user?.email }) : false;
  const c = discordConfig();
  if (!c || c.drain) {
    if (!isStaff) return Response.json(null, { headers });
    return Response.json(
      {
        discordEnabled: false,
        isStaff: true,
        member: null,
        linkStatus: null,
        completedTopics: { ...MANUAL_COMPLETED_TOPICS },
      },
      { headers }
    );
  }
  const [access, done] = await Promise.all([
    userId ? clubAccess(userId, c.guildId) : Promise.resolve({ member: null, linkStatus: null }),
    completedTopics(c.guildId),
  ]);
  const schedule = process.env.DISCORD_SCHEDULE?.trim().slice(0, 1500);
  if (!access.member) {
    const archive =
      isStaff && process.env.DISCORD_ACCOUNT_COMMANDS === "true"
        ? await recaps(c.guildId, id, cursor)
        : undefined;
    return Response.json(
      {
        discordEnabled: true,
        isStaff,
        schedule,
        member: null,
        linkStatus: access.linkStatus,
        ...(archive ? { archive } : {}),
        completedTopics: done,
      },
      { headers }
    );
  }
  const archive =
    process.env.DISCORD_ACCOUNT_COMMANDS === "true"
      ? await recaps(c.guildId, id, cursor)
      : null;
  return Response.json(
    {
      discordEnabled: true,
      isStaff,
      schedule,
      member: access.member,
      room: roomUrl(c, access.member.level),
      archive,
      completedTopics: done,
    },
    { headers }
  );
}
