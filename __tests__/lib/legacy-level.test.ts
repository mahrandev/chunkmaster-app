import type { Transaction } from "dexie";
import { describe, expect, it } from "vitest";
import {
  mergeLegacyJourneyProgress,
  normalizeLegacyJourneyCategory,
  normalizeLegacyLevel,
} from "@/lib/legacy-level";
import {
  upgradeGuestDbV6ToV7,
  type GuestCard,
  type GuestJourneyProgress,
} from "@/lib/db/guest-db";

describe("legacy-level helpers", () => {
  it("normalizes legacy C1 strings to B2 while preserving valid levels", () => {
    expect(normalizeLegacyLevel("C1")).toBe("B2");
    expect(normalizeLegacyLevel("  c1 ")).toBe("B2");
    expect(normalizeLegacyLevel("B2")).toBe("B2");
    expect(normalizeLegacyLevel("A1")).toBe("A1");
    expect(normalizeLegacyLevel("4000_Book_6")).toBe("4000_Book_6");
    expect(normalizeLegacyLevel("")).toBe("");
    expect(normalizeLegacyLevel(null)).toBe("");
    expect(normalizeLegacyLevel(undefined)).toBe("");
  });

  it("normalizes Journey: C1 categories to Journey: B2 case-insensitively", () => {
    expect(normalizeLegacyJourneyCategory("Journey: C1")).toBe("Journey: B2");
    expect(normalizeLegacyJourneyCategory("journey: c1")).toBe("Journey: B2");
    expect(normalizeLegacyJourneyCategory("  Journey:  C1  ")).toBe("Journey: B2");
    expect(normalizeLegacyJourneyCategory("Journey: B1")).toBe("Journey: B1");
    expect(normalizeLegacyJourneyCategory("Legal English")).toBe("Legal English");
  });

  it("merges legacy C1-only and B2+C1 journey progress records order-independently", () => {
    // 1. C1-only resets progress to 0 so learner starts at the beginning of merged B2
    expect(
      mergeLegacyJourneyProgress([
        { level: "C1", progress: 75, dailyTarget: 15, lastUnlock: "2026-11-01", isActive: true },
        { level: "4000_Book_1", progress: 40, dailyTarget: 10, lastUnlock: null, isActive: false },
      ])
    ).toEqual([
      { level: "B2", progress: 0, dailyTarget: 15, lastUnlock: "2026-11-01", isActive: true },
      { level: "4000_Book_1", progress: 40, dailyTarget: 10, lastUnlock: null, isActive: false },
    ]);

    // 2. B2 before C1 keeps B2 progress, ORs isActive, and takes max dailyTarget
    expect(
      mergeLegacyJourneyProgress([
        { level: "B2", progress: 210, dailyTarget: 10, lastUnlock: "2026-11-10", isActive: false },
        { level: "C1", progress: 80, dailyTarget: 25, lastUnlock: "2026-11-11", isActive: true },
      ])
    ).toEqual([
      { level: "B2", progress: 210, dailyTarget: 25, lastUnlock: "2026-11-10", isActive: true },
    ]);

    // 3. C1 before B2 produces the identical B2 progress and merged flags
    expect(
      mergeLegacyJourneyProgress([
        { level: "C1", progress: 80, dailyTarget: 25, lastUnlock: "2026-11-11", isActive: true },
        { level: "B2", progress: 210, dailyTarget: 10, lastUnlock: "2026-11-10", isActive: false },
      ])
    ).toEqual([
      { level: "B2", progress: 210, dailyTarget: 25, lastUnlock: "2026-11-10", isActive: true },
    ]);
  });
});

function createMockUpgradeTx(
  initialProgress: GuestJourneyProgress[],
  initialCards: Array<Pick<GuestCard, "id" | "chunk" | "category">>
) {
  const jpStore = new Map(initialProgress.map((row) => [row.level, { ...row }]));
  const cards = initialCards.map((c) => ({ ...c }));

  const tx = {
    table: (name: string) => {
      if (name === "guestJourneyProgress") {
        return {
          get: async (level: string) => jpStore.get(level),
          put: async (row: GuestJourneyProgress) => {
            jpStore.set(row.level, { ...row });
            return row.level;
          },
          delete: async (level: string) => {
            jpStore.delete(level);
          },
        };
      }
      if (name === "guestCards") {
        return {
          where: (field: string) => ({
            equals: (value: string) => ({
              modify: async (patch: Partial<GuestCard>) => {
                let count = 0;
                for (const card of cards) {
                  if (field === "category" && card.category === value) {
                    Object.assign(card, patch);
                    count += 1;
                  }
                }
                return count;
              },
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${name}`);
    },
  };

  return { tx: tx as unknown as Transaction, jpStore, cards };
}

describe("upgradeGuestDbV6ToV7 (Dexie v7 PK-safe migration)", () => {
  it("converts C1-only guest progress to B2 with progress: 0 and rewrites Journey: C1 cards", async () => {
    const { tx, jpStore, cards } = createMockUpgradeTx(
      [{ level: "C1", progress: 55, dailyTarget: 15, lastUnlock: "2026-11-20", isActive: true }],
      [
        { id: "c1", chunk: "albeit", category: "Journey: C1" },
        { id: "c2", chunk: "breach", category: "Legal English" },
      ]
    );

    await upgradeGuestDbV6ToV7(tx);

    expect(jpStore.get("C1")).toBeUndefined();
    expect(jpStore.get("B2")).toEqual({
      level: "B2",
      progress: 0,
      dailyTarget: 15,
      lastUnlock: "2026-11-20",
      isActive: true,
    });
    expect(cards).toEqual([
      { id: "c1", chunk: "albeit", category: "Journey: B2" },
      { id: "c2", chunk: "breach", category: "Legal English" },
    ]);
  });

  it("merges B2 + C1 guest progress safely via put/delete without PK collision", async () => {
    const { tx, jpStore, cards } = createMockUpgradeTx(
      [
        { level: "B2", progress: 300, dailyTarget: 10, lastUnlock: "2026-11-18", isActive: false },
        { level: "C1", progress: 45, dailyTarget: 20, lastUnlock: "2026-11-19", isActive: true },
      ],
      [{ id: "c1", chunk: "nuanced", category: "Journey: C1" }]
    );

    await upgradeGuestDbV6ToV7(tx);

    expect(jpStore.get("C1")).toBeUndefined();
    expect(jpStore.get("B2")).toEqual({
      level: "B2",
      progress: 300,
      dailyTarget: 20,
      lastUnlock: "2026-11-18",
      isActive: true,
    });
    expect(cards[0].category).toBe("Journey: B2");
  });
});
