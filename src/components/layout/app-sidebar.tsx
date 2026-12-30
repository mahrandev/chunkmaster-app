"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useAuthModal } from "@/components/shared/auth-modal-context";
import { useFeedbackModal } from "@/components/shared/feedback-modal-context";
import { cn } from "@/lib/utils";
import {
  Home,
  MessagesSquare,
  GraduationCap,
  List,
  ClipboardCheck,
  Sparkles,
  Settings,
  Brain,
  LogOut,
  LogIn,
  ChevronsUpDown,
  PanelLeft,
  PanelLeftClose,
  PanelRight,
  PanelRightClose,
  MessageSquarePlus,
  MoreHorizontal,
  type LucideIcon,
} from "lucide-react";
import { CareerArtIcon, CourseArtIcon, PodcastArtIcon } from "@/components/shared/course-art-icon";
import { getDisplayNameInitials } from "@/lib/profile-name";
import type { CourseKey } from "@/data/curriculum-levels";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { useLiveDueCount } from "@/hooks/use-live-due-count";
import { siteUpdates } from "@/data/updates";
import { getLatestDisplayVersion } from "@/lib/whats-new-utils";
import { getCachedPreferences } from "@/components/shared/help-preferences";
import { clearKnownGuestFlag } from "@/components/shared/smart-session-provider";
import { invalidateUserSettingsCache } from "@/lib/settings-client-cache";

interface NavItemConfig {
  href: string;
  key: string;
  icon?: LucideIcon;
  course?: CourseKey;
  customIcon?: "podcast" | "career";
}

interface NavGroupConfig {
  labelKey: string;
  items: NavItemConfig[];
}

const NAV_GROUPS: NavGroupConfig[] = [
  {
    labelKey: "nav.groupDaily",
    items: [
      { href: "/", key: "home", icon: Home },
      { href: "/study", key: "study", icon: GraduationCap },
      { href: "/cards", key: "cards", icon: List },
    ],
  },
  {
    labelKey: "nav.groupCourses",
    items: [
      { href: "/practice/shadowing", key: "shadowing", course: "shadowing" },
      { href: "/listening", key: "listening", course: "listening" },
      { href: "/reading", key: "reading", course: "reading" },
      { href: "/vocabulary", key: "vocabulary", course: "vocab" },
    ],
  },
  {
    labelKey: "nav.groupExplore",
    items: [
      { href: "/speaking", key: "speakingClub", icon: MessagesSquare },
      { href: "/journey", key: "journey", customIcon: "career" },
      { href: "/podcasts", key: "podcasts", customIcon: "podcast" },
      { href: "/tests", key: "tests", icon: ClipboardCheck },
    ],
  },
];

function isNavItemActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/cards") return pathname === "/cards" || pathname.startsWith("/cards/");
  return pathname === href || pathname.startsWith(`${href}/`);
}

interface AppSidebarProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  } | null;
  initialDueCount?: number;
}

export function AppSidebar({ user, initialDueCount = 0 }: AppSidebarProps) {
  const pathname = usePathname();
  const isGuest = !user;
  const { setOpenMobile, toggleSidebar, state } = useSidebar();
  const isCollapsed = state === "collapsed";
  const { t, isRTL } = useTranslation();
  const { openFeedbackModal } = useFeedbackModal();
  const [hasNewUpdate, setHasNewUpdate] = useState(false);
  const dueCount = useLiveDueCount({
    isGuest,
    initialDueCount,
    pathname,
  });

  useEffect(() => {
    let active = true;
    const latestVersion = getLatestDisplayVersion(siteUpdates);
    if (!latestVersion) return;

    getCachedPreferences(!isGuest).then((prefs) => {
      if (!active) return;
      let hasSeen = false;
      if (prefs.isGuest) {
        hasSeen = localStorage.getItem("chunkmaster_last_seen_update") === latestVersion;
      } else {
        hasSeen = prefs.seenHelpKeys.includes(`whats_new_v${latestVersion}`);
      }
      setHasNewUpdate(!hasSeen);
    });

    return () => {
      active = false;
    };
  }, [pathname, isGuest]);

  const initials = user?.name
    ? getDisplayNameInitials(user.name)
    : user?.email?.[0]?.toUpperCase() ?? "U";

  return (
    <Sidebar collapsible="icon" variant="sidebar" side={isRTL ? "right" : "left"}>
      {/* ── Header: Logo & Toggle ───────────────────────── */}
      <SidebarHeader className="py-3 flex flex-row items-center justify-between border-b-0 border-transparent relative overflow-hidden h-14 select-none shrink-0 px-2">
        {/* Unified Logo & Toggle Container */}
        <div className="relative size-8 flex items-center justify-center group/logo shrink-0">
          {/* Logo Link */}
          <Link
            prefetch={false}
            href="/"
            className="flex items-center justify-center absolute inset-0 hover:opacity-85 transition-opacity"
            onClick={() => setOpenMobile(false)}
            aria-label={t("nav.home") || "ChunkMaster"}
          >
            <div
              className={cn(
                "flex aspect-square size-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-600 via-blue-500 to-sky-500 text-white shrink-0 shadow-md transition-all duration-300",
                isCollapsed && "group-hover/logo:scale-75 group-hover/logo:opacity-0"
              )}
            >
              <Brain className="size-4" />
            </div>
          </Link>

          {/* Open Toggle Button (Visible only when collapsed & hovered) */}
          {isCollapsed && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleSidebar}
                  aria-label={t("common.openSidebar") || "Open Sidebar"}
                  className="absolute inset-0 size-8 flex items-center justify-center cursor-pointer hover:bg-sidebar-accent group-hover/logo:bg-sidebar-accent rounded-xl transition-all duration-300 opacity-0 scale-75 group-hover/logo:opacity-100 group-hover/logo:scale-100"
                >
                  {isRTL ? (
                    <PanelRight className="size-4.5 text-muted-foreground" />
                  ) : (
                    <PanelLeft className="size-4.5 text-muted-foreground" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side={isRTL ? "left" : "right"}>
                {t("common.openSidebar")}
              </TooltipContent>
            </Tooltip>
          )}
        </div>

        {/* ChunkMaster text & Close button (Visible when expanded) */}
        {!isCollapsed && (
          <div className="flex items-center justify-between flex-1 min-w-0 ml-2.5 rtl:ml-0 rtl:mr-2.5">
            <Link
              prefetch={false}
              href="/"
              className="font-bold text-base tracking-tight truncate hover:opacity-85 transition-opacity"
              onClick={() => setOpenMobile(false)}
              aria-label={t("nav.home") || "ChunkMaster"}
            >
              ChunkMaster
            </Link>

            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleSidebar}
                  aria-label={t("common.closeSidebar") || "Close Sidebar"}
                  className="size-8 text-muted-foreground hover:text-foreground hover:bg-sidebar-accent cursor-pointer shrink-0 rounded-lg transition-colors"
                >
                  {isRTL ? (
                    <PanelRightClose className="size-4.5" />
                  ) : (
                    <PanelLeftClose className="size-4.5" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                {t("common.closeSidebar")}
              </TooltipContent>
            </Tooltip>
          </div>
        )}
      </SidebarHeader>

      {/* ── Nav Groups ───────────────────────────────────── */}
      <SidebarContent>
        {NAV_GROUPS.map((group) => (
          <SidebarGroup key={group.labelKey} className="py-1.5">
            <SidebarGroupLabel className="h-7">{t(group.labelKey)}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu className="gap-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const label = t(`nav.${item.key}`);
                  const isActive = isNavItemActive(pathname, item.href);

                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={{
                          children:
                            item.key === "study" && dueCount > 0
                              ? `${label} (${dueCount > 99 ? "99+" : dueCount})`
                              : label,
                          side: isRTL ? "left" : "right",
                        }}
                        size="default"
                        className="rounded-xl"
                      >
                        <Link
                          prefetch={false}
                          href={item.href}
                          onClick={() => setOpenMobile(false)}
                        >
                          {item.course ? (
                            <CourseArtIcon
                              course={item.course}
                              className="size-5! rounded-md"
                            />
                          ) : item.customIcon === "podcast" ? (
                            <PodcastArtIcon className="size-5! rounded-md" />
                          ) : item.customIcon === "career" ? (
                            <CareerArtIcon className="size-5! rounded-md" />
                          ) : Icon ? (
                            <Icon />
                          ) : null}
                          <span className="flex items-center justify-between w-full gap-2 min-w-0">
                            <span className="truncate">{label}</span>
                            {item.key === "study" && dueCount > 0 && (
                              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF3B30] px-1.5 text-[11px] font-bold leading-none text-white tabular-nums shadow-xs shrink-0">
                                {dueCount > 99 ? "99+" : dueCount}
                              </span>
                            )}
                          </span>
                        </Link>
                      </SidebarMenuButton>
                      {isCollapsed && item.key === "study" && dueCount > 0 && (
                        <span
                          aria-hidden="true"
                          data-testid="collapsed-due-badge"
                          className="pointer-events-none absolute -top-1.5 -end-1.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#FF3B30] px-1 text-[10px] font-bold leading-none text-white tabular-nums shadow-sm"
                        >
                          {dueCount > 99 ? "99+" : dueCount}
                        </span>
                      )}
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarSeparator />

      {/* ── Footer: User Menu or compact Guest auth + utility menu ── */}
      <SidebarFooter className="px-2 py-2.5">
        {isGuest ? (
          <GuestFooter
            hasNewUpdate={hasNewUpdate}
            pathname={pathname}
            onOpenFeedback={() => {
              setOpenMobile(false);
              openFeedbackModal();
            }}
          />
        ) : (
          <UserFooter
            user={user}
            initials={initials}
            hasNewUpdate={hasNewUpdate}
            pathname={pathname}
            onOpenFeedback={() => {
              setOpenMobile(false);
              openFeedbackModal();
            }}
          />
        )}
      </SidebarFooter>
    </Sidebar>
  );
}

/* ── Shared footer utility popover items ─────────────────── */
function FooterUtilityMenuItems({
  pathname,
  hasNewUpdate,
  onNavigate,
  onOpenFeedback,
}: {
  pathname: string;
  hasNewUpdate: boolean;
  onNavigate: () => void;
  onOpenFeedback: () => void;
}) {
  const { t } = useTranslation();

  return (
    <>
      <DropdownMenuItem
        asChild
        className={cn(
          "cursor-pointer rounded-lg px-2.5 py-2",
          isNavItemActive(pathname, "/whats-new") &&
            "bg-accent text-accent-foreground font-medium"
        )}
      >
        <Link
          prefetch={false}
          href="/whats-new"
          onClick={onNavigate}
          className="flex items-center justify-between w-full gap-2"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <Sparkles className="size-4 text-blue-500 shrink-0" />
            <span className="truncate">{t("nav.whatsNew")}</span>
          </span>
          {hasNewUpdate && (
            <span
              data-testid="menu-update-dot"
              className="relative flex h-2 w-2 shrink-0"
            >
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
            </span>
          )}
        </Link>
      </DropdownMenuItem>

      <DropdownMenuItem
        asChild
        className={cn(
          "cursor-pointer rounded-lg px-2.5 py-2",
          isNavItemActive(pathname, "/settings") &&
            "bg-accent text-accent-foreground font-medium"
        )}
      >
        <Link
          prefetch={false}
          href="/settings"
          onClick={onNavigate}
          className="flex items-center gap-2.5"
        >
          <Settings className="size-4 text-muted-foreground shrink-0" />
          <span className="truncate">{t("nav.settings")}</span>
        </Link>
      </DropdownMenuItem>

      <DropdownMenuItem
        className="cursor-pointer rounded-lg px-2.5 py-2 gap-2.5"
        onClick={onOpenFeedback}
      >
        <MessageSquarePlus className="size-4 text-muted-foreground shrink-0" />
        <span className="truncate">{t("feedback.sidebarBtn")}</span>
      </DropdownMenuItem>
    </>
  );
}

/* ── Guest footer: Login + utility menu ──────────────────── */
function GuestFooter({
  hasNewUpdate,
  pathname,
  onOpenFeedback,
}: {
  hasNewUpdate: boolean;
  pathname: string;
  onOpenFeedback: () => void;
}) {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const { t, isRTL } = useTranslation();
  const { openModal } = useAuthModal();
  const isCollapsed = state === "collapsed";

  if (isCollapsed) {
    return (
      <SidebarMenu className="gap-1.5">
        <SidebarMenuItem>
          <SidebarMenuButton
            tooltip={{ children: t("common.signIn"), side: isRTL ? "left" : "right" }}
            size="default"
            className="rounded-xl cursor-pointer"
            onClick={() => {
              setOpenMobile(false);
              openModal();
            }}
          >
            <LogIn className="size-4" />
            <span>{t("common.signIn")}</span>
          </SidebarMenuButton>
        </SidebarMenuItem>

        <SidebarMenuItem>
          <DropdownMenu dir={isRTL ? "rtl" : "ltr"}>
            <DropdownMenuTrigger asChild>
              <SidebarMenuButton
                tooltip={{ children: t("nav.more"), side: isRTL ? "left" : "right" }}
                size="default"
                aria-label={t("nav.more")}
                data-testid="guest-utility-menu-trigger"
                className="rounded-xl cursor-pointer"
              >
                <MoreHorizontal className="size-4" />
                <span>{t("nav.more")}</span>
              </SidebarMenuButton>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="w-60 rounded-xl p-1.5"
              side={isMobile ? "top" : isRTL ? "left" : "right"}
              align="end"
              sideOffset={6}
            >
              <FooterUtilityMenuItems
                pathname={pathname}
                hasNewUpdate={hasNewUpdate}
                onNavigate={() => setOpenMobile(false)}
                onOpenFeedback={onOpenFeedback}
              />
            </DropdownMenuContent>
          </DropdownMenu>
          {hasNewUpdate && (
            <span
              aria-hidden="true"
              data-testid="sidebar-update-dot"
              className="pointer-events-none absolute -top-0.5 -end-0.5 flex size-2.5"
            >
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
              <span className="relative inline-flex rounded-full size-2.5 bg-blue-500 ring-2 ring-sidebar" />
            </span>
          )}
        </SidebarMenuItem>
      </SidebarMenu>
    );
  }

  return (
    <div className="flex items-center gap-1.5 w-full">
      <Button
        size="sm"
        className="flex-1 h-9 bg-foreground text-background hover:bg-foreground/90 font-semibold rounded-xl gap-2 cursor-pointer"
        onClick={() => {
          setOpenMobile(false);
          openModal();
        }}
      >
        <LogIn className="size-4 shrink-0" />
        <span className="truncate">{t("common.signIn")}</span>
      </Button>

      <DropdownMenu dir={isRTL ? "rtl" : "ltr"}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            aria-label={t("nav.more")}
            data-testid="guest-utility-menu-trigger"
            className="relative size-9 rounded-xl shrink-0 cursor-pointer"
          >
            <MoreHorizontal className="size-4 text-muted-foreground" />
            {hasNewUpdate && (
              <span
                aria-hidden="true"
                data-testid="sidebar-update-dot"
                className="pointer-events-none absolute -top-0.5 -end-0.5 flex size-2.5"
              >
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                <span className="relative inline-flex rounded-full size-2.5 bg-blue-500 ring-2 ring-sidebar" />
              </span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          className="w-60 rounded-xl p-1.5"
          side={isMobile ? "top" : isRTL ? "left" : "right"}
          align="end"
          sideOffset={6}
        >
          <FooterUtilityMenuItems
            pathname={pathname}
            hasNewUpdate={hasNewUpdate}
            onNavigate={() => setOpenMobile(false)}
            onOpenFeedback={onOpenFeedback}
          />
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/* ── Authenticated user footer ──────────────────────────── */
function UserFooter({
  user,
  initials,
  hasNewUpdate,
  pathname,
  onOpenFeedback,
}: {
  user: { name?: string | null; email?: string | null; image?: string | null };
  initials: string;
  hasNewUpdate: boolean;
  pathname: string;
  onOpenFeedback: () => void;
}) {
  const { isMobile, setOpenMobile, state } = useSidebar();
  const isCollapsed = state === "collapsed";
  const { t, isRTL } = useTranslation();

  return (
    <SidebarMenu className="gap-1.5">
      <SidebarMenuItem>
        <DropdownMenu dir={isRTL ? "rtl" : "ltr"}>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground rounded-xl cursor-pointer"
              tooltip={{
                children: user.name ?? user.email ?? t("settings.title"),
                side: isRTL ? "left" : "right",
              }}
            >
              <span className="relative shrink-0">
                <Avatar className="size-8 rounded-lg shrink-0 border border-border">
                  <AvatarImage
                    key={user.image ?? "no-avatar"}
                    src={user.image ?? undefined}
                    alt={user.name ?? "User"}
                  />
                  <AvatarFallback className="rounded-lg bg-muted text-muted-foreground text-xs font-semibold">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                {!isCollapsed && hasNewUpdate && (
                  <span
                    aria-hidden="true"
                    data-testid="sidebar-update-dot"
                    className="pointer-events-none absolute -top-0.5 -end-0.5 flex size-2.5"
                  >
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                    <span className="relative inline-flex rounded-full size-2.5 bg-blue-500 ring-2 ring-sidebar" />
                  </span>
                )}
              </span>
              <div className="grid flex-1 text-left text-sm leading-tight" dir="ltr">
                <span className="truncate font-semibold text-left">{user.name ?? "User"}</span>
                <span className="truncate text-xs text-muted-foreground text-left">{user.email}</span>
              </div>
              <ChevronsUpDown className="ml-auto size-4 shrink-0 text-muted-foreground" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>

          <DropdownMenuContent
            className="w-60 rounded-xl p-1.5"
            side={isMobile ? "top" : isRTL ? "left" : "right"}
            align="end"
            sideOffset={6}
          >
            <DropdownMenuLabel className="font-normal px-2.5 py-1.5">
              <div className="flex flex-col gap-0.5 min-w-0">
                <p className="text-sm font-semibold truncate">{user.name ?? "User"}</p>
                <p className="text-xs text-muted-foreground truncate">{user.email}</p>
              </div>
            </DropdownMenuLabel>

            <DropdownMenuSeparator />

            <FooterUtilityMenuItems
              pathname={pathname}
              hasNewUpdate={hasNewUpdate}
              onNavigate={() => setOpenMobile(false)}
              onOpenFeedback={onOpenFeedback}
            />

            <DropdownMenuSeparator />

            <DropdownMenuItem
              variant="destructive"
              className="cursor-pointer rounded-lg px-2.5 py-2 gap-2.5"
              onClick={() => {
                setOpenMobile(false);
                clearKnownGuestFlag();
                invalidateUserSettingsCache();
                signOut({ callbackUrl: "/" });
              }}
            >
              <LogOut className="size-4 shrink-0" />
              <span className="truncate">{t("common.signOut")}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        {isCollapsed && hasNewUpdate && (
          <span
            aria-hidden="true"
            data-testid="sidebar-update-dot"
            className="pointer-events-none absolute -top-0.5 -end-0.5 flex size-2.5"
          >
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
            <span className="relative inline-flex rounded-full size-2.5 bg-blue-500 ring-2 ring-sidebar" />
          </span>
        )}
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

/* ── Mobile hamburger trigger (used in the mobile header) ── */
export function SidebarToggle({
  className,
}: {
  className?: string;
}) {
  return <SidebarTrigger className={cn("", className)} />;
}
