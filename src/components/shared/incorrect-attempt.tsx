"use client";

import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface IncorrectAttemptProps {
  attempt: string;
  className?: string;
  iconClassName?: string;
  iconSize?: number;
}

export function IncorrectAttempt({
  attempt,
  className,
  iconClassName,
  iconSize = 14,
}: IncorrectAttemptProps) {
  if (!attempt) return null;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-red-500 dark:text-red-400 font-semibold select-text",
        className
      )}
    >
      <X
        size={iconSize}
        className={cn(
          "text-red-500 dark:text-red-400 shrink-0 inline-block",
          iconClassName
        )}
      />
      <span>{attempt}</span>
    </span>
  );
}
