"use client";

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { buildPaginationRange } from "@/lib/pagination";

interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startItem: number;
  endItem: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
}

export function PaginationBar({
  currentPage,
  totalPages,
  totalItems,
  startItem,
  endItem,
  onPageChange,
  disabled = false,
}: PaginationBarProps) {
  const { t, isRTL } = useTranslation();

  if (totalPages <= 1 || totalItems === 0) {
    return null;
  }

  const pages = buildPaginationRange(currentPage, totalPages);

  return (
    <div
      className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-6 border-t border-border/40 font-outfit"
      data-testid="pagination-bar"
    >
      <div className="text-sm text-muted-foreground">
        {t("pagination.showing", {
          start: startItem,
          end: endItem,
          total: totalItems,
        })}
      </div>

      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage <= 1 || disabled}
          className="h-8 gap-1.5 px-3 rounded-lg border-border/50 text-foreground hover:bg-muted font-medium transition-all cursor-pointer"
        >
          {isRTL ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          <span>{t("pagination.prev")}</span>
        </Button>

        <div className="flex items-center gap-1">
          {pages.map((item, idx) => {
            if (item === "...") {
              return (
                <span
                  key={`dots-${idx}`}
                  className="px-2 text-muted-foreground text-sm select-none"
                >
                  ...
                </span>
              );
            }

            const isActive = item === currentPage;

            return (
              <Button
                key={`page-${item}`}
                type="button"
                variant={isActive ? "default" : "ghost"}
                size="sm"
                onClick={() => onPageChange(item)}
                disabled={disabled}
                aria-current={isActive ? "page" : undefined}
                className={`size-8 p-0 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                {item}
              </Button>
            );
          })}
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage >= totalPages || disabled}
          className="h-8 gap-1.5 px-3 rounded-lg border-border/50 text-foreground hover:bg-muted font-medium transition-all cursor-pointer"
        >
          <span>{t("pagination.next")}</span>
          {isRTL ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}
        </Button>
      </div>
    </div>
  );
}
