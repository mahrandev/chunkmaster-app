"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  ClipboardCheck,
  Home,
  GraduationCap,
  Languages,
  List,
  MessageSquarePlus,
  MessagesSquare,
  Moon,
  MoreHorizontal,
  Settings,
  Sparkles,
  Sun,
  type LucideIcon,
} from "lucide-react";
import { CareerArtIcon, CourseArtIcon, PodcastArtIcon } from "@/components/shared/course-art-icon";
import type { CourseKey } from "@/data/curriculum-levels";
import { useTranslation } from "@/hooks/use-translation";
import { useLiveDueCount } from "@/hooks/use-live-due-count";
import { useFeedbackModal } from "@/components/shared/feedback-modal-context";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

export interface MobileBottomNavProps {
  isGuest?: boolean;
  initialDueCount?: number;
  hasWeeklyExamReady?: boolean;
}

interface MoreSheetItem {
  href: string;
  key: string;
  icon?: LucideIcon;
  course?: CourseKey;
  customIcon?: "podcast" | "career";
}

const MORE_COURSE_ITEMS: MoreSheetItem[] = [
  { href: "/practice/shadowing", key: "nav.shadowing", course: "shadowing" },
  { href: "/listening", key: "nav.listening", course: "listening" },
  { href: "/reading", key: "nav.reading", course: "reading" },
  { href: "/vocabulary", key: "nav.vocabulary", course: "vocab" },
];

const MORE_EXPLORE_ITEMS: MoreSheetItem[] = [
  { href: "/speaking", key: "nav.speakingClub", icon: MessagesSquare },
  { href: "/journey", key: "nav.journey", customIcon: "career" },
  { href: "/podcasts", key: "nav.podcasts", customIcon: "podcast" },
];

const MORE_UTILITY_ITEMS: MoreSheetItem[] = [
  { href: "/whats-new", key: "nav.whatsNew", icon: Sparkles },
  { href: "/settings", key: "nav.settings", icon: Settings },
];

const MORE_SHEET_ITEMS: MoreSheetItem[] = [
  ...MORE_COURSE_ITEMS,
  ...MORE_EXPLORE_ITEMS,
  ...MORE_UTILITY_ITEMS,
];

function isRouteActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Balanced 5-tab mobile bottom navigation bar with a "More" sheet
 * covering secondary learning routes, language/theme toggles, and feedback.
 */
export function MobileBottomNav({
  isGuest = false,
  initialDueCount = 0,
  hasWeeklyExamReady = false,
}: MobileBottomNavProps) {
  const pathname = usePathname();
  const { locale, setLocale, t, isRTL } = useTranslation();
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { openFeedbackModal } = useFeedbackModal();
  const [moreOpen, setMoreOpen] = useState(false);
  const dueCount = useLiveDueCount({
    isGuest,
    initialDueCount,
    pathname,
  });

  const currentTheme = resolvedTheme ?? theme;
  const isDark = currentTheme === "dark";
  const isMoreRouteActive = MORE_SHEET_ITEMS.some((item) =>
    isRouteActive(pathname, item.href)
  );

  const tabBaseClass =
    "relative flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors min-w-0 px-1";

  return (
    <>
      <nav
        aria-label={isRTL ? "التنقل السفلي" : "Mobile Navigation"}
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border/80 bg-card/95 dark:border-border/60 dark:bg-background/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-16">
          <Link
            prefetch={false}
            href="/"
            className={cn(
              tabBaseClass,
              isRouteActive(pathname, "/")
                ? "text-blue-600 dark:text-blue-400"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Home className="size-5 shrink-0" />
            <span className="truncate max-w-full">{t("nav.home")}</span>
          </Link>

          <Link
            prefetch={false}
            href="/study"
            className={cn(
              tabBaseClass,
              isRouteActive(pathname, "/study")
                ? "text-blue-600 dark:text-blue-400"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span className="relative inline-flex items-center justify-center">
              <GraduationCap className="size-5 shrink-0" />
              {dueCount > 0 && (
                <span className="pointer-events-none absolute -top-2 start-2.5 min-w-[1.125rem] h-[1.125rem] px-1 rounded-full bg-[#FF3B30] text-white text-[10px] font-bold leading-none flex items-center justify-center tabular-nums shadow-sm">
                  {dueCount > 99 ? "99+" : String(dueCount)}
                </span>
              )}
            </span>
            <span className="truncate max-w-full">{t("nav.study")}</span>
          </Link>

          <Link
            prefetch={false}
            href="/cards"
            className={cn(
              tabBaseClass,
              isRouteActive(pathname, "/cards")
                ? "text-blue-600 dark:text-blue-400"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <List className="size-5 shrink-0" />
            <span className="truncate max-w-full">{t("nav.cards")}</span>
          </Link>

          <Link
            prefetch={false}
            href="/tests"
            className={cn(
              tabBaseClass,
              isRouteActive(pathname, "/tests")
                ? "text-blue-600 dark:text-blue-400"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <ClipboardCheck className="size-5 shrink-0" />
            <span className="truncate max-w-full">{t("nav.tests")}</span>
            {hasWeeklyExamReady === true && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 end-3 size-2 rounded-full bg-sky-500"
              />
            )}
          </Link>

          <button
            type="button"
            aria-expanded={moreOpen}
            aria-haspopup="dialog"
            onClick={() => setMoreOpen(true)}
            className={cn(
              tabBaseClass,
              "cursor-pointer",
              moreOpen || isMoreRouteActive
                ? "text-blue-600 dark:text-blue-400"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <MoreHorizontal className="size-5 shrink-0" />
            <span className="truncate max-w-full">{t("nav.more")}</span>
          </button>
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          dir={isRTL ? "rtl" : "ltr"}
          className="rounded-t-2xl max-h-[85svh] overflow-y-auto pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        >
          <SheetHeader>
            <SheetTitle>{t("nav.more")}</SheetTitle>
            <SheetDescription className="sr-only">
              {isRTL
                ? "المزيد من الأقسام والإعدادات"
                : "Additional sections and quick settings"}
            </SheetDescription>
          </SheetHeader>

          <div className="px-4 space-y-4">
            <div className="grid grid-cols-2 gap-2.5">
              {MORE_COURSE_ITEMS.map((item) => {
                const active = isRouteActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    prefetch={false}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 p-3 rounded-xl border text-sm font-semibold transition-colors min-w-0",
                      active
                        ? "border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                        : "border-border/60 bg-card/60 text-foreground hover:bg-muted/70"
                    )}
                  >
                    {item.course && (
                      <CourseArtIcon
                        course={item.course}
                        className="size-6 rounded-lg shrink-0"
                      />
                    )}
                    <span className="truncate">{t(item.key)}</span>
                  </Link>
                );
              })}
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                {t("nav.groupExplore")}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {MORE_EXPLORE_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      prefetch={false}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex items-center gap-2.5 p-3 rounded-xl border text-sm font-semibold transition-colors min-w-0",
                        active
                          ? "border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                          : "border-border/60 bg-card/60 text-foreground hover:bg-muted/70"
                      )}
                    >
                      {item.customIcon === "podcast" ? (
                        <PodcastArtIcon className="size-6 rounded-lg shrink-0" />
                      ) : item.customIcon === "career" ? (
                        <CareerArtIcon className="size-6 rounded-lg shrink-0" />
                      ) : Icon ? (
                        <Icon className="size-4 shrink-0 text-blue-500" />
                      ) : null}
                      <span className="truncate">{t(item.key)}</span>
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {MORE_UTILITY_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isRouteActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    prefetch={false}
                    href={item.href}
                    onClick={() => setMoreOpen(false)}
                    className={cn(
                      "flex items-center gap-2.5 p-3 rounded-xl border text-sm font-semibold transition-colors min-w-0",
                      active
                        ? "border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400"
                        : "border-border/60 bg-card/60 text-foreground hover:bg-muted/70"
                    )}
                  >
                    {Icon ? <Icon className="size-4 shrink-0" /> : null}
                    <span className="truncate">{t(item.key)}</span>
                  </Link>
                );
              })}
            </div>

            <div className="pt-3 border-t border-border/50 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-border/60 bg-muted/40 hover:bg-muted text-xs font-semibold text-foreground cursor-pointer transition-colors"
              >
                <Languages className="size-4 shrink-0 text-blue-500" />
                <span>
                  {t("settings.language")}: {locale === "ar" ? "English" : "العربية"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setTheme(isDark ? "light" : "dark")}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-border/60 bg-muted/40 hover:bg-muted text-xs font-semibold text-foreground cursor-pointer transition-colors"
              >
                {isDark ? (
                  <Sun className="size-4 shrink-0 text-amber-500" />
                ) : (
                  <Moon className="size-4 shrink-0 text-blue-500" />
                )}
                <span>
                  {t("settings.theme")}:{" "}
                  {isDark ? t("settings.themeLight") : t("settings.themeDark")}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  openFeedbackModal();
                }}
                className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-border/60 bg-muted/40 hover:bg-muted text-xs font-semibold text-foreground cursor-pointer transition-colors"
              >
                <MessageSquarePlus className="size-4 shrink-0 text-emerald-500" />
                <span>{t("feedback.sidebarBtn")}</span>
              </button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
