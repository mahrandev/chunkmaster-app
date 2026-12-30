import { describe, expect, it } from "vitest";
import { buildPaginationRange, paginateItems } from "@/lib/pagination";

describe("buildPaginationRange", () => {
  it("returns full list when totalPages <= 5", () => {
    expect(buildPaginationRange(1, 0)).toEqual([]);
    expect(buildPaginationRange(1, 1)).toEqual([1]);
    expect(buildPaginationRange(2, 3)).toEqual([1, 2, 3]);
    expect(buildPaginationRange(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("uses ellipsis around active pages when totalPages > 5", () => {
    expect(buildPaginationRange(1, 10)).toEqual([1, 2, "...", 10]);
    expect(buildPaginationRange(3, 10)).toEqual([1, 2, 3, 4, "...", 10]);
    expect(buildPaginationRange(5, 10)).toEqual([1, "...", 4, 5, 6, "...", 10]);
    expect(buildPaginationRange(10, 10)).toEqual([1, "...", 9, 10]);
  });
});

describe("paginateItems", () => {
  const sample20 = Array.from({ length: 20 }, (_, i) => i + 1);

  it("slices 9 items per page across 20 items cleanly", () => {
    const p1 = paginateItems(sample20, 1, 9);
    expect(p1.items).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(p1.safePage).toBe(1);
    expect(p1.totalPages).toBe(3);
    expect(p1.startItem).toBe(1);
    expect(p1.endItem).toBe(9);

    const p2 = paginateItems(sample20, 2, 9);
    expect(p2.items).toEqual([10, 11, 12, 13, 14, 15, 16, 17, 18]);
    expect(p2.startItem).toBe(10);
    expect(p2.endItem).toBe(18);

    const p3 = paginateItems(sample20, 3, 9);
    expect(p3.items).toEqual([19, 20]);
    expect(p3.startItem).toBe(19);
    expect(p3.endItem).toBe(20);
  });

  it("clamps out-of-range page numbers and handles empty arrays", () => {
    const high = paginateItems(sample20, 99, 9);
    expect(high.safePage).toBe(3);
    expect(high.items).toEqual([19, 20]);

    const low = paginateItems(sample20, -4, 9);
    expect(low.safePage).toBe(1);
    expect(low.items).toHaveLength(9);

    const empty = paginateItems([], 2, 9);
    expect(empty).toEqual({
      items: [],
      safePage: 1,
      totalPages: 1,
      totalItems: 0,
      startItem: 0,
      endItem: 0,
    });
  });
});
