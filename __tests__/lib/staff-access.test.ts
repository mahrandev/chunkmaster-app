import { beforeEach, describe, expect, it, vi } from "vitest";

const userFindUniqueMock = vi.fn();
const discordLinkFindFirstMock = vi.fn();
const guildMemberReadMock = vi.fn();
const discordConfigMock = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => userFindUniqueMock(...args),
    },
    discordLink: {
      findFirst: (...args: unknown[]) => discordLinkFindFirstMock(...args),
    },
  },
}));

vi.mock("@/lib/discord/config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/discord/config")>();
  return {
    ...actual,
    discordConfig: (...args: unknown[]) => discordConfigMock(...args),
  };
});

vi.mock("@/lib/discord/api", () => ({
  guildMember: () => ({
    read: () => guildMemberReadMock(),
  }),
}));

import {
  clearStaffAccessCache,
  isStaffUser,
  parseStaffEmails,
  parseStaffRoleIds,
} from "@/lib/staff-access";

const GUILD_ID = "100000000000000099";
const STAFF_ROLE_ID = "200000000000000001";
const LEARNER_ROLE_ID = "200000000000000002";
const DISCORD_USER_ID = "300000000000000001";
const makeEnv = (overrides: Record<string, string>): NodeJS.ProcessEnv =>
  ({ NODE_ENV: "test", ...overrides });

describe("staff-access", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearStaffAccessCache();
    discordConfigMock.mockReturnValue(null);
  });

  it("parses STAFF_EMAILS across commas, semicolons, and whitespace case-insensitively", () => {
    const parsed = parseStaffEmails(
      " Admin@Example.com, invalid ;teacher@example.com\nLEAD@example.com "
    );
    expect([...parsed]).toEqual([
      "admin@example.com",
      "teacher@example.com",
      "lead@example.com",
    ]);
  });

  it("parses DISCORD_STAFF_ROLES keeping only valid snowflakes", () => {
    expect(
      parseStaffRoleIds(` ${STAFF_ROLE_ID}, bad, ${LEARNER_ROLE_ID}, ${STAFF_ROLE_ID}`)
    ).toEqual([STAFF_ROLE_ID, LEARNER_ROLE_ID]);
  });

  it("returns false for guests without querying Prisma or Discord", async () => {
    const result = await isStaffUser(
      { userId: null, email: "admin@example.com" },
      makeEnv({ STAFF_EMAILS: "admin@example.com" })
    );
    expect(result).toBe(false);
    expect(userFindUniqueMock).not.toHaveBeenCalled();
    expect(discordLinkFindFirstMock).not.toHaveBeenCalled();
  });

  it("matches STAFF_EMAILS case-insensitively using provided email without DB lookup", async () => {
    const result = await isStaffUser(
      { userId: "u1", email: "Admin@Example.com" },
      makeEnv({ STAFF_EMAILS: "admin@example.com" })
    );
    expect(result).toBe(true);
    expect(userFindUniqueMock).not.toHaveBeenCalled();
  });

  it("queries user email only when email is undefined and STAFF_EMAILS is configured", async () => {
    userFindUniqueMock.mockResolvedValueOnce({ email: "teacher@example.com" });
    const result = await isStaffUser(
      { userId: "u2" },
      makeEnv({ STAFF_EMAILS: "teacher@example.com" })
    );
    expect(result).toBe(true);
    expect(userFindUniqueMock).toHaveBeenCalledWith({
      where: { id: "u2" },
      select: { email: true },
    });
  });

  it("grants staff access when Discord member has a configured staff role (synced or review) and caches for 5 minutes", async () => {
    discordConfigMock.mockReturnValue({ guildId: GUILD_ID, bot: "bot" });
    discordLinkFindFirstMock.mockResolvedValue({ discordUserId: DISCORD_USER_ID });
    guildMemberReadMock.mockResolvedValue({
      roles: [LEARNER_ROLE_ID, STAFF_ROLE_ID],
    });

    const env = makeEnv({ DISCORD_STAFF_ROLES: STAFF_ROLE_ID });
    const first = await isStaffUser({ userId: "u3", email: "user@example.com" }, env);
    const second = await isStaffUser({ userId: "u3", email: "user@example.com" }, env);

    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(discordLinkFindFirstMock).toHaveBeenCalledWith({
      where: { userId: "u3", guildId: GUILD_ID, unlinkAt: null },
      select: { discordUserId: true },
    });
    expect(guildMemberReadMock).toHaveBeenCalledTimes(1);
  });

  it("returns false for linked users without staff roles or with no active link", async () => {
    discordConfigMock.mockReturnValue({ guildId: GUILD_ID, bot: "bot" });
    const env = makeEnv({ DISCORD_STAFF_ROLES: STAFF_ROLE_ID });

    discordLinkFindFirstMock.mockResolvedValueOnce(null);
    expect(await isStaffUser({ userId: "u4", email: "a@b.com" }, env)).toBe(false);
    expect(guildMemberReadMock).not.toHaveBeenCalled();

    discordLinkFindFirstMock.mockResolvedValueOnce({ discordUserId: DISCORD_USER_ID });
    guildMemberReadMock.mockResolvedValueOnce({ roles: [LEARNER_ROLE_ID] });
    expect(await isStaffUser({ userId: "u5", email: "a@b.com" }, env)).toBe(false);
  });

  it("fails closed without caching when Discord API throws a transient error", async () => {
    discordConfigMock.mockReturnValue({ guildId: GUILD_ID, bot: "bot" });
    discordLinkFindFirstMock.mockResolvedValue({ discordUserId: DISCORD_USER_ID });
    guildMemberReadMock
      .mockRejectedValueOnce(new Error("429"))
      .mockResolvedValueOnce({ roles: [STAFF_ROLE_ID] });

    const env = makeEnv({ DISCORD_STAFF_ROLES: STAFF_ROLE_ID });
    expect(await isStaffUser({ userId: "u6", email: "a@b.com" }, env)).toBe(false);
    expect(await isStaffUser({ userId: "u6", email: "a@b.com" }, env)).toBe(true);
    expect(guildMemberReadMock).toHaveBeenCalledTimes(2);
  });
});
