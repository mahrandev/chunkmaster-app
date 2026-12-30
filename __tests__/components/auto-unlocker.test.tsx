// @vitest-environment happy-dom
/**
 * __tests__/components/auto-unlocker.test.tsx
 *
 * Ensures AutoUnlocker is strictly disabled (no-op) so background daily
 * unlocking never runs on page load for either signed-in users or guests.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { AutoUnlocker } from "@/components/shared/auto-unlocker";

const mockUnlockBatch = vi.fn();
vi.mock("@/lib/journey-unlock", () => ({
  unlockBatch: (...args: unknown[]) => mockUnlockBatch(...args),
}));

describe("AutoUnlocker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders nothing and never fetches or unlocks for signed-in users", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const { container } = render(<AutoUnlocker isGuest={false} />);
    await vi.advanceTimersByTimeAsync(5000);

    expect(container.innerHTML).toBe("");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mockUnlockBatch).not.toHaveBeenCalled();
  });

  it("renders nothing and never unlocks for guests", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);

    const { container } = render(<AutoUnlocker isGuest={true} />);
    await vi.advanceTimersByTimeAsync(5000);

    expect(container.innerHTML).toBe("");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(mockUnlockBatch).not.toHaveBeenCalled();
  });
});
