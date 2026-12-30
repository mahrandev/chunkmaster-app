/**
 * __tests__/api/cards-id-delete.test.ts
 *
 * Unit tests for DELETE /api/cards/[id] wasDue flag (Prisma-mocked)
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const authMock = vi.fn();
const findUniqueCardMock = vi.fn();
const deleteCardMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    card: {
      findUnique: (...args: unknown[]) => findUniqueCardMock(...args),
      delete: (...args: unknown[]) => deleteCardMock(...args),
    },
  },
}));

import { DELETE } from "@/app/api/cards/[id]/route";

describe("DELETE /api/cards/[id] wasDue reporting", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it.each([
    {
      label: "due card (due in the past)",
      due: new Date(Date.now() - 60_000),
      expectedWasDue: true,
    },
    {
      label: "non-due card (due in the future)",
      due: new Date(Date.now() + 86_400_000),
      expectedWasDue: false,
    },
  ])("returns wasDue=$expectedWasDue when deleting a $label", async ({ due, expectedWasDue }) => {
    authMock.mockResolvedValueOnce({ user: { id: "user-1" } });
    findUniqueCardMock.mockResolvedValueOnce({
      id: "card-1",
      userId: "user-1",
      due,
    });
    deleteCardMock.mockResolvedValueOnce({ id: "card-1" });

    const req = new NextRequest("http://localhost:3000/api/cards/card-1", {
      method: "DELETE",
    });
    const res = await DELETE(req, { params: Promise.resolve({ id: "card-1" }) });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(deleteCardMock).toHaveBeenCalledWith({ where: { id: "card-1" } });
    expect(data).toEqual({ success: true, wasDue: expectedWasDue });
  });
});
