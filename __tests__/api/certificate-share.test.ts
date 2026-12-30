import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMock = vi.fn();
const findFirstAttemptMock = vi.fn();
const updateAttemptMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    testAttempt: {
      findFirst: (...args: unknown[]) => findFirstAttemptMock(...args),
      update: (...args: unknown[]) => updateAttemptMock(...args),
    },
  },
}));

import { DELETE, POST } from "@/app/api/tests/attempts/[id]/share/route";

describe("/api/tests/attempts/[id]/share", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when unauthenticated for POST and DELETE", async () => {
    authMock.mockResolvedValueOnce(null);
    const postRes = await POST(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_1/share", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "att_1" }) }
    );
    expect(postRes.status).toBe(401);

    authMock.mockResolvedValueOnce(null);
    const delRes = await DELETE(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_1/share", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "att_1" }) }
    );
    expect(delRes.status).toBe(401);
  });

  it("returns 404 when attempt is not found or belongs to another user", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce(null);
    const postRes = await POST(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_x/share", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "att_x" }) }
    );
    expect(postRes.status).toBe(404);

    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce(null);
    const delRes = await DELETE(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_x/share", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "att_x" }) }
    );
    expect(delRes.status).toBe(404);
  });

  it("rejects POST while grading is still pending or failed", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce({
      id: "att_pending",
      testType: "PLACEMENT",
      shareToken: null,
      details: { gradingStatus: "GRADING" },
    });

    const res = await POST(
      new NextRequest(
        "http://localhost:3000/api/tests/attempts/att_pending/share",
        { method: "POST" }
      ),
      { params: Promise.resolve({ id: "att_pending" }) }
    );
    expect(res.status).toBe(400);
    expect(updateAttemptMock).not.toHaveBeenCalled();
  });

  it("rejects POST with 400 (without minting a token) for non-PLACEMENT testTypes", async () => {
    for (const testType of [
      "JOURNEY_BOOK",
      "SPECIALIZED_TRACK",
      "WEEKLY_AI_PROGRESS",
    ] as const) {
      vi.clearAllMocks();
      authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
      findFirstAttemptMock.mockResolvedValueOnce({
        id: `att_${testType}`,
        testType,
        shareToken: null,
        details: { gradingStatus: "COMPLETED" },
      });

      const res = await POST(
        new NextRequest(
          `http://localhost:3000/api/tests/attempts/att_${testType}/share`,
          { method: "POST" }
        ),
        { params: Promise.resolve({ id: `att_${testType}` }) }
      );

      expect(res.status).toBe(400);
      expect(updateAttemptMock).not.toHaveBeenCalled();
    }
  });

  it("creates and persists a new shareToken once for PLACEMENT, then returns it idempotently", async () => {
    // First share creates a token
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce({
      id: "att_done",
      testType: "PLACEMENT",
      shareToken: null,
      details: { gradingStatus: "COMPLETED" },
    });
    updateAttemptMock.mockResolvedValueOnce({ id: "att_done" });

    const firstRes = await POST(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_done/share", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "att_done" }) }
    );
    const firstJson = await firstRes.json();

    expect(firstRes.status).toBe(200);
    expect(firstJson.shareToken).toMatch(/^[A-Za-z0-9_-]{12}$/);
    expect(firstJson.shareUrl).toContain(`/certificate/${firstJson.shareToken}`);
    expect(updateAttemptMock).toHaveBeenCalledTimes(1);

    // Second share is idempotent and does not overwrite token
    vi.clearAllMocks();
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce({
      id: "att_done",
      testType: "PLACEMENT",
      shareToken: "existingToken",
      details: { gradingStatus: "COMPLETED" },
    });

    const secondRes = await POST(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_done/share", {
        method: "POST",
      }),
      { params: Promise.resolve({ id: "att_done" }) }
    );
    const secondJson = await secondRes.json();

    expect(secondRes.status).toBe(200);
    expect(secondJson.shareToken).toBe("existingToken");
    expect(updateAttemptMock).not.toHaveBeenCalled();
  });

  it("revokes shareToken on DELETE for any owned attempt", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "user_1" } });
    findFirstAttemptMock.mockResolvedValueOnce({
      id: "att_done",
      testType: "JOURNEY_BOOK",
    });
    updateAttemptMock.mockResolvedValueOnce({ id: "att_done", shareToken: null });

    const res = await DELETE(
      new NextRequest("http://localhost:3000/api/tests/attempts/att_done/share", {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: "att_done" }) }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ shared: false });
    expect(updateAttemptMock).toHaveBeenCalledWith({
      where: { id: "att_done" },
      data: { shareToken: null },
    });
  });
});
