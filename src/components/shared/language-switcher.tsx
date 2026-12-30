"use client";

import { Check, ChevronDown, Languages } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface LanguageSwitcherProps {
  size?: "sm" | "default";
  align?: "start" | "center" | "end";
  className?: string;
  dataTestId?: string;
}

/**
 * Standout external language selector (`EN` / `AR`) allowing instant one-click
 * locale switching from any page header without opening Settings.
 */
export function LanguageSwitcher({
  size = "default",
  align = "end",
  className,
  dataTestId = "language-switcher-trigger",
}: LanguageSwitcherProps) {
  const { locale, setLocale } = useTranslation();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          dir="ltr"
          data-testid={dataTestId}
          aria-label={
            locale === "ar"
              ? "تغيير اللغة (العربية / English)"
              : "Change language (English / العربية)"
          }
          title={locale === "ar" ? "اللغة / Language" : "Language / اللغة"}
          className={cn(
            "group inline-flex items-center justify-center rounded-full border border-border/80 bg-muted/60 dark:border-border/70 dark:bg-muted/45 hover:bg-accent hover:text-accent-foreground text-foreground font-bold transition-colors cursor-pointer shrink-0 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            size === "sm" ? "h-8 px-1.5 gap-0.5 text-[11px]" : "h-9 px-3 gap-1.5 text-xs",
            className
          )}
        >
          <Languages
            className={cn(
              "text-blue-600 dark:text-blue-400 shrink-0",
              size === "sm" ? "size-3.5" : "size-4"
            )}
            aria-hidden="true"
          />
          <span className="tracking-wide uppercase">
            {locale === "ar" ? "AR" : "EN"}
          </span>
          <ChevronDown
            className="size-3.5 text-muted-foreground shrink-0 transition-transform duration-150 group-data-[state=open]:rotate-180"
            aria-hidden="true"
          />
        </button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align={align}
        sideOffset={6}
        className="w-44 min-w-44 rounded-xl p-1.5"
      >
        <DropdownMenuLabel className="px-2 py-1 text-[11px] font-semibold text-muted-foreground">
          Language · اللغة
        </DropdownMenuLabel>

        <DropdownMenuItem
          data-testid="language-option-en"
          onSelect={() => setLocale("en")}
          className={cn(
            "flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs cursor-pointer",
            locale === "en" &&
              "bg-blue-500/10 text-blue-700 dark:text-blue-300 font-semibold"
          )}
        >
          <span className="flex items-center gap-2">
            <span>English</span>
            <span className="text-[10px] font-bold uppercase text-muted-foreground">
              EN
            </span>
          </span>
          {locale === "en" && (
            <Check
              className="size-4 text-blue-600 dark:text-blue-400 shrink-0"
              aria-hidden="true"
            />
          )}
        </DropdownMenuItem>

        <DropdownMenuItem
          data-testid="language-option-ar"
          onSelect={() => setLocale("ar")}
          className={cn(
            "flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs cursor-pointer",
            locale === "ar" &&
              "bg-blue-500/10 text-blue-700 dark:text-blue-300 font-semibold"
          )}
        >
          <span className="flex items-center gap-2">
            <span dir="rtl" lang="ar">
              العربية
            </span>
            <span className="text-[10px] font-bold uppercase text-muted-foreground">
              AR
            </span>
          </span>
          {locale === "ar" && (
            <Check
              className="size-4 text-blue-600 dark:text-blue-400 shrink-0"
              aria-hidden="true"
            />
          )}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
