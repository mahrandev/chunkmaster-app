// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import {
  clampToUnlockedLevel,
  clearActiveLevelClient,
  clearUnlockedLevelClient,
  computeEffectiveMaxUnlockedLevel,
  getActiveLevelClient,
  getUnlockedLevelClient,
  getUnlockedLevels,
  isLevelUnlocked,
  resolveActiveCurriculumLevel,
  setActiveLevelClient,
  setUnlockedLevelClient,
} from "@/lib/active-level";

describe("active-level & level access gating helpers", () => {
  afterEach(() => {
    clearActiveLevelClient();
    clearUnlockedLevelClient();
  });

  it("resolves A1..B2 and clamps C1 -> B2 while rejecting unknown strings", () => {
    expect(resolveActiveCurriculumLevel("a1")).toBe("A1");
    expect(resolveActiveCurriculumLevel("A2")).toBe("A2");
    expect(resolveActiveCurriculumLevel("b1")).toBe("B1");
    expect(resolveActiveCurriculumLevel("B2")).toBe("B2");
    expect(resolveActiveCurriculumLevel("C1")).toBe("B2");
    expect(resolveActiveCurriculumLevel("D1")).toBeNull();
    expect(resolveActiveCurriculumLevel(null)).toBeNull();
  });

  it("gates levels so A2 unlocks only A1 and A2, and locks B1 and B2", () => {
    expect(getUnlockedLevels("A1")).toEqual(["A1"]);
    expect(getUnlockedLevels("A2")).toEqual(["A1", "A2"]);
    expect(getUnlockedLevels("B1")).toEqual(["A1", "A2", "B1"]);
    expect(getUnlockedLevels("B2")).toEqual(["A1", "A2", "B1", "B2"]);

    expect(isLevelUnlocked("A1", "A2")).toBe(true);
    expect(isLevelUnlocked("A2", "A2")).toBe(true);
    expect(isLevelUnlocked("B1", "A2")).toBe(false);
    expect(isLevelUnlocked("B2", "A2")).toBe(false);

    expect(clampToUnlockedLevel("B1", "A2")).toBe("A2");
    expect(clampToUnlockedLevel("A1", "A2")).toBe("A1");
    expect(clampToUnlockedLevel(null, "A2")).toBe("A2");
  });

  it("promotes maxUnlockedLevel organically when current level reaches 100%", () => {
    const promotedToA2 = computeEffectiveMaxUnlockedLevel("A1", {
      A1: { availableTotalCount: 10, overallPercent: 100 },
      A2: { availableTotalCount: 10, overallPercent: 40 },
    });
    expect(promotedToA2).toBe("A2");

    const promotedToB2 = computeEffectiveMaxUnlockedLevel("A1", {
      A1: { availableTotalCount: 10, overallPercent: 100 },
      A2: { availableTotalCount: 10, overallPercent: 100 },
      B1: { availableTotalCount: 10, overallPercent: 100 },
      B2: { availableTotalCount: 10, overallPercent: 100 },
    });
    expect(promotedToB2).toBe("B2");

    // Zero-total guard never advances
    expect(
      computeEffectiveMaxUnlockedLevel("A1", {
        A1: { availableTotalCount: 0, overallPercent: 100 },
      })
    ).toBe("A1");
  });

  it("stores active and unlocked levels separately in cookies/localStorage with backward-compatible fallback", () => {
    setActiveLevelClient("A2");
    // Falls back to active level when unlocked level has never been set
    expect(getUnlockedLevelClient()).toBe("A2");

    setUnlockedLevelClient("A2");
    setActiveLevelClient("A1");
    expect(getActiveLevelClient()).toBe("A1");
    expect(getUnlockedLevelClient()).toBe("A2");
  });
});
