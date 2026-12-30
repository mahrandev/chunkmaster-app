import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMock = vi.fn();
const userFindUniqueMock = vi.fn();
const userUpdateMock = vi.fn();
const lessonFindManyMock = vi.fn();
const readingFindManyMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => userFindUniqueMock(...args),
      update: (...args: unknown[]) => userUpdateMock(...args),
    },
    userLessonCompletion: {
      findMany: (...args: unknown[]) => lessonFindManyMock(...args),
    },
    readingProgress: {
      findMany: (...args: unknown[]) => readingFindManyMock(...args),
    },
  },
}));

import { PATCH } from "@/app/api/user/level/route";

describe("PATCH /api/user/level", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lessonFindManyMock.mockResolvedValue([]);
    readingFindManyMock.mockResolvedValue([]);
  });

  it("returns 401 when unauthenticated", async () => {
    authMock.mockResolvedValueOnce(null);

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/user/level", {
        method: "PATCH",
        body: JSON.stringify({ level: "A1" }),
      })
    );

    expect(res.status).toBe(401);
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it("returns 400 on malformed JSON", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/user/level", {
        method: "PATCH",
        body: "{malformed",
      })
    );

    expect(res.status).toBe(400);
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it.each(["C1", "D1", "", 123])(
    "returns 400 for invalid curriculum level %j",
    async (invalidLevel) => {
      authMock.mockResolvedValueOnce({ user: { id: "u1" } });

      const res = await PATCH(
        new NextRequest("http://localhost:3000/api/user/level", {
          method: "PATCH",
          body: JSON.stringify({ level: invalidLevel }),
        })
      );

      expect(res.status).toBe(400);
      expect(userUpdateMock).not.toHaveBeenCalled();
    }
  );

  it("initializes DB cefrLevel to A1 when user has no cefrLevel yet", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    userFindUniqueMock.mockResolvedValueOnce({ cefrLevel: null });
    userUpdateMock.mockResolvedValueOnce({ id: "u1", cefrLevel: "A1" });

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/user/level", {
        method: "PATCH",
        body: JSON.stringify({ level: "A1" }),
      })
    );
    const json = (await res.json()) as { level: string; maxUnlockedLevel: string };

    expect(res.status).toBe(200);
    expect(json).toEqual({ level: "A1", maxUnlockedLevel: "A1" });
    expect(userUpdateMock).toHaveBeenCalledWith({
      where: { id: "u1" },
      data: {
        cefrLevel: "A1",
        cefrUpdatedAt: expect.any(Date),
      },
    });
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("chunkmaster_active_level=A1");
    expect(setCookie).toContain("chunkmaster_unlocked_level=A1");
  });

  it("allows A2 user to browse A1 without downgrading User.cefrLevel in DB", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    userFindUniqueMock.mockResolvedValueOnce({ cefrLevel: "A2" });

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/user/level", {
        method: "PATCH",
        body: JSON.stringify({ level: "A1" }),
      })
    );
    const json = (await res.json()) as { level: string; maxUnlockedLevel: string };

    expect(res.status).toBe(200);
    expect(json).toEqual({ level: "A1", maxUnlockedLevel: "A2" });
    expect(userUpdateMock).not.toHaveBeenCalled();

    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("chunkmaster_active_level=A1");
    expect(setCookie).toContain("chunkmaster_unlocked_level=A2");
  });

  it("returns 403 when an A2 user attempts to switch to locked B1 or B2 without completing A2", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    userFindUniqueMock.mockResolvedValueOnce({ cefrLevel: "A2" });

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/user/level", {
        method: "PATCH",
        body: JSON.stringify({ level: "B1" }),
      })
    );
    const json = (await res.json()) as { error: string; maxUnlockedLevel: string };

    expect(res.status).toBe(403);
    expect(json).toEqual({ error: "Level locked", maxUnlockedLevel: "A2" });
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it("treats C1 placement ceiling as B2 unlocked and allows switching to B2", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "u1" } });
    userFindUniqueMock.mockResolvedValueOnce({ cefrLevel: "C1" });

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/user/level", {
        method: "PATCH",
        body: JSON.stringify({ level: "B2" }),
      })
    );
    const json = (await res.json()) as { level: string; maxUnlockedLevel: string };

    expect(res.status).toBe(200);
    expect(json).toEqual({ level: "B2", maxUnlockedLevel: "B2" });
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it("allows staff user to switch to B2 without mutating User.cefrLevel or setting unlocked cookie", async () => {
    vi.stubEnv("STAFF_EMAILS", "instructor@chunkmaster.test");
    authMock.mockResolvedValueOnce({
      user: { id: "staff-1", email: "instructor@chunkmaster.test" },
    });

    const res = await PATCH(
      new NextRequest("http://localhost:3000/api/user/level", {
        method: "PATCH",
        body: JSON.stringify({ level: "B2" }),
      })
    );
    const json = (await res.json()) as {
      level: string;
      maxUnlockedLevel: string;
      isStaff?: boolean;
    };

    expect(res.status).toBe(200);
    expect(json).toEqual({ level: "B2", maxUnlockedLevel: "B2", isStaff: true });
    expect(userUpdateMock).not.toHaveBeenCalled();

    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("chunkmaster_active_level=B2");
    expect(setCookie).not.toContain("chunkmaster_unlocked_level");
  });
});
