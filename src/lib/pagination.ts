export type PaginationItem = number | "...";

/**
 * Generates compact pagination controls matching ChunkMaster's Cards gallery pattern
 * (e.g., [1, "...", 4, 5, 6, "...", 10]).
 */
export function buildPaginationRange(currentPage: number, totalPages: number): PaginationItem[] {
  if (totalPages <= 0) return [];
  const safeCurrent = Math.min(Math.max(Math.floor(currentPage), 1), totalPages);
  const maxVisiblePages = 5;

  if (totalPages <= maxVisiblePages) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const pages: PaginationItem[] = [1];
  const start = Math.max(2, safeCurrent - 1);
  const end = Math.min(totalPages - 1, safeCurrent + 1);

  if (start > 2) {
    pages.push("...");
  }

  for (let i = start; i <= end; i++) {
    pages.push(i);
  }

  if (end < totalPages - 1) {
    pages.push("...");
  }

  pages.push(totalPages);
  return pages;
}

export interface PaginatedResult<T> {
  items: T[];
  safePage: number;
  totalPages: number;
  totalItems: number;
  startItem: number;
  endItem: number;
}

/**
 * Slices a list for the requested page, clamping out-of-range page numbers safely.
 */
export function paginateItems<T>(
  items: readonly T[],
  currentPage: number,
  pageSize: number
): PaginatedResult<T> {
  const safeSize = Math.max(1, Math.floor(pageSize));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(Math.max(Math.floor(currentPage) || 1, 1), totalPages);

  if (totalItems === 0) {
    return {
      items: [],
      safePage: 1,
      totalPages: 1,
      totalItems: 0,
      startItem: 0,
      endItem: 0,
    };
  }

  const startIndex = (safePage - 1) * safeSize;
  const sliced = items.slice(startIndex, startIndex + safeSize);

  return {
    items: sliced,
    safePage,
    totalPages,
    totalItems,
    startItem: startIndex + 1,
    endItem: Math.min(startIndex + safeSize, totalItems),
  };
}
