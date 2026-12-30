// @vitest-environment happy-dom
import React from "react";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const migrateGuestDataMock = vi.fn();
const hasGuestDataMock = vi.fn();
const hasGuestDbTablesDataMock = vi.fn();
const useSessionMock = vi.fn();

vi.mock("next-auth/react", () => ({
  useSession: () => useSessionMock(),
}));

vi.mock("@/lib/db/migrate-guest-data", () => ({
  migrateGuestData: () => migrateGuestDataMock(),
  hasGuestData: () => hasGuestDataMock(),
  hasGuestDbTablesData: () => hasGuestDbTablesDataMock(),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    promise: vi.fn(),
  },
}));

import { AuthSync } from "@/components/shared/auth-sync";

describe("AuthSync", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    window.localStorage.clear();
    hasGuestDataMock.mockResolvedValue(true);
    hasGuestDbTablesDataMock.mockResolvedValue(false);
    migrateGuestDataMock.mockResolvedValue({
      success: true,
      cardsMigrated: 0,
      statsMigrated: 0,
      completionsMigrated: 0,
      activeLevelMigrated: true,
    });
  });

  afterEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it("calls migrateGuestData at most once per userId even when update reference changes and migratedAt remains null", async () => {
    const updateFn1 = vi.fn().mockResolvedValue(undefined);
    const updateFn2 = vi.fn().mockResolvedValue(undefined);

    useSessionMock.mockReturnValue({
      data: { user: { id: "user-123", migratedAt: null } },
      update: updateFn1,
    });

    const { rerender } = render(
      <AuthSync session={{ user: { id: "user-123", migratedAt: null } }} />
    );

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(migrateGuestDataMock).toHaveBeenCalledTimes(1);
    expect(updateFn1).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem("chunkmaster_migration_done:user-123")).toBe("1");

    // Simulate re-render with a new update function identity while migratedAt is still null
    useSessionMock.mockReturnValue({
      data: { user: { id: "user-123", migratedAt: null } },
      update: updateFn2,
    });

    rerender(<AuthSync session={{ user: { id: "user-123", migratedAt: null } }} />);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(migrateGuestDataMock).toHaveBeenCalledTimes(1);
  });

  it("skips migrateGuestData on remount when sessionStorage already marks the userId migrated", async () => {
    window.sessionStorage.setItem("chunkmaster_migration_done:user-456", "1");
    const updateFn = vi.fn().mockResolvedValue(undefined);

    useSessionMock.mockReturnValue({
      data: { user: { id: "user-456", migratedAt: null } },
      update: updateFn,
    });

    render(<AuthSync session={{ user: { id: "user-456", migratedAt: null } }} />);

    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(migrateGuestDataMock).not.toHaveBeenCalled();
  });
});
