"use client";

import React, { useState } from "react";
import { Lock, SlidersHorizontal, X } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export interface FilterOption {
  value: string;
  label: string;
  count?: number;
  locked?: boolean;
  lockedTitle?: string;
}

export interface FilterGroup {
  id: string;
  label: string;
  options: FilterOption[];
  value: string;
  defaultValue: string;
  onChange: (value: string) => void;
}

export interface FilterBarProps {
  groups: FilterGroup[];
  resultsCount?: number;
  trailing?: React.ReactNode;
  dialogTitle?: string;
  onResetAll?: () => void;
  className?: string;
}

export function FilterBar({
  groups,
  resultsCount,
  trailing,
  dialogTitle,
  onResetAll,
  className,
}: FilterBarProps) {
  const { t, isRTL } = useTranslation();
  const [open, setOpen] = useState(false);

  const activeGroups = groups.filter(
    (group) => group.value !== group.defaultValue
  );
  const activeCount = activeGroups.length;

  const handleResetAll = () => {
    if (onResetAll) {
      onResetAll();
      return;
    }
    for (const group of activeGroups) {
      group.onChange(group.defaultValue);
    }
  };

  return (
    <div
      className={cn(
        "flex flex-wrap items-center justify-between gap-2.5",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          data-testid="filter-bar-trigger"
          onClick={() => setOpen(true)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer shrink-0",
            activeCount > 0
              ? "border-blue-500/40 bg-blue-500/10 text-blue-700 dark:text-blue-300 hover:bg-blue-500/15"
              : "border-border/70 bg-card text-foreground hover:bg-muted/60"
          )}
        >
          <SlidersHorizontal className="size-3.5 shrink-0" />
          <span>{t("filters.filter")}</span>
          {activeCount > 0 && (
            <span
              dir="ltr"
              className="inline-flex items-center gap-1 font-extrabold tabular-nums"
            >
              <span aria-hidden="true">·</span>
              <span>{activeCount}</span>
            </span>
          )}
        </button>

        {activeGroups.map((group) => {
          const activeOption = group.options.find(
            (opt) => opt.value === group.value
          );
          const activeLabel = activeOption?.label ?? group.value;
          return (
            <span
              key={group.id}
              className="inline-flex items-center gap-1 rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 max-w-full"
            >
              <span className="truncate max-w-[180px]">{activeLabel}</span>
              <button
                type="button"
                onClick={() => group.onChange(group.defaultValue)}
                aria-label={t("filters.removeFilter", { label: activeLabel })}
                className="rounded-full p-0.5 hover:bg-blue-500/20 transition-colors cursor-pointer shrink-0"
              >
                <X className="size-3" />
              </button>
            </span>
          );
        })}

        {activeCount > 0 && (
          <button
            type="button"
            onClick={handleResetAll}
            className="text-xs font-semibold text-muted-foreground hover:text-foreground underline-offset-4 hover:underline px-1.5 py-1 cursor-pointer shrink-0"
          >
            {t("filters.reset")}
          </button>
        )}
      </div>

      {trailing && (
        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
          {trailing}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          dir={isRTL ? "rtl" : "ltr"}
          showCloseButton={false}
          className="sm:max-w-lg max-h-[85vh] flex flex-col gap-0 p-0 overflow-hidden rounded-2xl bg-card border border-border/60"
        >
          <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-border/60">
            <DialogTitle className="text-base font-bold text-foreground flex items-center gap-2">
              <SlidersHorizontal className="size-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>{dialogTitle ?? t("filters.title")}</span>
            </DialogTitle>
            <DialogDescription className="sr-only">
              {t("filters.description")}
            </DialogDescription>
            <DialogClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t("exam.close")}
                className="cursor-pointer"
              >
                <X className="size-4" />
              </Button>
            </DialogClose>
          </div>

          <div className="overflow-y-auto px-5 py-4 space-y-5">
            {groups.map((group) => (
              <div key={group.id}>
                <div className="text-xs font-bold text-muted-foreground mb-2">
                  {group.label}
                </div>
                <div
                  className="flex flex-wrap gap-2"
                  role="group"
                  aria-label={group.label}
                >
                  {group.options.map((opt) => {
                    if (opt.locked) {
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled
                          aria-disabled="true"
                          title={opt.lockedTitle}
                          className="px-3 py-1.5 rounded-full text-xs font-bold border border-border/50 bg-muted/40 text-muted-foreground/60 cursor-not-allowed inline-flex items-center gap-1.5"
                        >
                          <Lock className="size-3 shrink-0" />
                          <span>{opt.label}</span>
                          {typeof opt.count === "number" && (
                            <span
                              dir="ltr"
                              className="text-[10px] px-1.5 py-0.5 rounded-md font-semibold tabular-nums bg-muted text-muted-foreground/70"
                            >
                              {opt.count}
                            </span>
                          )}
                        </button>
                      );
                    }

                    const isSelected = group.value === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => group.onChange(opt.value)}
                        className={cn(
                          "px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5",
                          isSelected
                            ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                            : "bg-transparent text-muted-foreground border-border/60 hover:border-border hover:bg-muted/60 hover:text-foreground"
                        )}
                      >
                        <span>{opt.label}</span>
                        {typeof opt.count === "number" && (
                          <span
                            dir="ltr"
                            className={cn(
                              "text-[10px] px-1.5 py-0.5 rounded-md font-semibold tabular-nums",
                              isSelected
                                ? "bg-white/20 text-white"
                                : "bg-muted text-muted-foreground"
                            )}
                          >
                            {opt.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-t border-border/60 bg-muted/30">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={activeCount === 0}
              onClick={handleResetAll}
              className="text-xs font-semibold cursor-pointer"
            >
              {t("filters.resetAll")}
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setOpen(false)}
              className="bg-blue-600 text-white hover:bg-blue-500 rounded-xl text-xs font-bold px-4 cursor-pointer"
            >
              {typeof resultsCount === "number"
                ? t("filters.showResultsCount", { count: resultsCount })
                : t("filters.showResults")}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
