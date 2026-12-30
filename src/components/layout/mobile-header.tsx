"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Brain, LogIn, Search } from "lucide-react";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { useAuthModal } from "@/components/shared/auth-modal-context";
import { LanguageSwitcher } from "@/components/shared/language-switcher";

const LazyQuickDictionaryModal = dynamic(
  () =>
    import("@/components/shared/quick-dictionary-modal").then(
      (mod) => mod.QuickDictionaryModal
    ),
  { ssr: false }
);

/**
 * Thin sticky header shown only on mobile (md:hidden).
 * Contains the hamburger trigger to open the sidebar sheet + logo + quick dictionary search + sign-in CTA.
 */
interface MobileHeaderProps {
  isGuest?: boolean;
}

export function MobileHeader({ isGuest = true }: MobileHeaderProps) {
  const { t } = useTranslation();
  const { openModal } = useAuthModal();
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-40 flex w-full max-w-full min-w-0 items-center justify-between gap-1 overflow-x-clip border-b border-border bg-card/95 dark:bg-background/95 backdrop-blur-md px-2 sm:px-3 h-14 md:hidden">
        <div className="flex items-center gap-1 sm:gap-2.5 min-w-0 shrink">
          {/* Hamburger — opens sidebar sheet on mobile */}
          <SidebarTrigger className="shrink-0" />

          {/* Logo */}
          <Link prefetch={false} href="/" className="flex items-center gap-1.5 sm:gap-2 min-w-0 group">
            <div className="flex size-7 items-center justify-center rounded-md bg-gradient-to-br from-blue-600 via-blue-500 to-sky-500 text-white shadow-sm shrink-0">
              <Brain className="size-4" />
            </div>
            <span className="hidden min-[345px]:inline font-bold text-[12px] min-[390px]:text-sm tracking-tight truncate">
              ChunkMaster
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <LanguageSwitcher size="sm" align="end" />

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t("quickDictionary.triggerLabel")}
            title={t("quickDictionary.triggerLabel")}
            onClick={() => setSearchOpen(true)}
            className="size-8 sm:size-9 rounded-full shrink-0 cursor-pointer text-muted-foreground hover:text-foreground"
          >
            <Search className="size-4" />
          </Button>

          {isGuest && (
            <Button
              variant="outline"
              size="sm"
              className="h-8 sm:h-9 rounded-full px-2 sm:px-3 gap-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border-border hover:bg-accent hover:text-accent-foreground"
              onClick={openModal}
            >
              <LogIn className="hidden min-[400px]:inline-block size-3.5 shrink-0" />
              <span>{t("common.signIn")}</span>
            </Button>
          )}
        </div>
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
