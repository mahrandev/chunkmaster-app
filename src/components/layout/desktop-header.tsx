"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useTheme } from "next-themes";
import { useSession } from "next-auth/react";
import { Moon, Search, Sun } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { LanguageSwitcher } from "@/components/shared/language-switcher";

const LazyQuickDictionaryModal = dynamic(
  () =>
    import("@/components/shared/quick-dictionary-modal").then(
      (mod) => mod.QuickDictionaryModal
    ),
  { ssr: false }
);

const subscribeNoop = () => () => {};

interface DesktopHeaderProps {
  isGuest?: boolean;
}

/**
 * Slim desktop-only sticky utility bar housing quick search, theme & language switchers.
 */
export function DesktopHeader({ isGuest = true }: DesktopHeaderProps) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { status } = useSession();
  const { t, isRTL } = useTranslation();
  const [searchOpen, setSearchOpen] = useState(false);
  const isMounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const isDark = isMounted && (resolvedTheme ?? theme) === "dark";

  const handleToggleTheme = () => {
    const nextTheme = isDark ? "light" : "dark";
    setTheme(nextTheme);
    if (status === "authenticated") {
      fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: nextTheme }),
      }).catch(() => {});
    }
  };

  return (
    <>
      <header
        data-testid="desktop-header"
        className="hidden md:flex sticky top-0 z-30 h-14 items-center justify-end gap-2 border-b border-border/80 bg-card/90 dark:border-border/50 dark:bg-background/85 backdrop-blur-md px-6 lg:px-8"
      >
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          data-testid="desktop-quick-search"
          aria-label={t("quickDictionary.triggerLabel")}
          title={`${t("quickDictionary.triggerLabel")} (Ctrl+K)`}
          className="inline-flex items-center justify-center h-9 px-3.5 gap-2 rounded-full border border-border/80 bg-muted/60 dark:border-border/70 dark:bg-muted/45 hover:bg-accent hover:text-accent-foreground text-foreground text-xs font-semibold transition-colors cursor-pointer shrink-0 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Search className="size-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
          <span>{isRTL ? "بحث سريع" : "Quick Search"}</span>
          <kbd
            dir="ltr"
            className="hidden lg:inline-flex items-center rounded border border-border/70 bg-card dark:bg-background/80 px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground"
          >
            Ctrl+K
          </kbd>
        </button>

        <button
          type="button"
          onClick={handleToggleTheme}
          data-testid="desktop-theme-toggle"
          aria-label={isDark ? t("settings.themeLight") : t("settings.themeDark")}
          title={isDark ? t("settings.themeLight") : t("settings.themeDark")}
          className="inline-flex items-center justify-center h-9 px-3 gap-1.5 rounded-full border border-border/80 bg-muted/60 dark:border-border/70 dark:bg-muted/45 hover:bg-accent hover:text-accent-foreground text-foreground text-xs font-semibold transition-colors cursor-pointer shrink-0 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {isDark ? (
            <Sun className="size-3.5 text-amber-500 shrink-0" aria-hidden="true" />
          ) : (
            <Moon
              className="size-3.5 text-blue-600 dark:text-blue-400 shrink-0"
              aria-hidden="true"
            />
          )}
          <span>{isDark ? t("settings.themeLight") : t("settings.themeDark")}</span>
        </button>

        <LanguageSwitcher align="end" />
      </header>

      {searchOpen && (
        <LazyQuickDictionaryModal
          open={searchOpen}
          onOpenChange={setSearchOpen}
          isGuest={isGuest}
        />
      )}
    </>
  );
}
