"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  Info,
  Sparkles,
  Wrench,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { markUpdateAsSeen } from "@/components/shared/help-preferences";
import { dailyReleaseSummaries, siteUpdates } from "@/data/updates";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";
import {
  consolidateUpdatesByDate,
  formatReleaseDate,
  getAllSectionPanelKeys,
  splitDetailHighlight,
  type UpdateSectionKey,
} from "@/lib/whats-new-utils";

interface AccordionSectionConfig {
  key: UpdateSectionKey;
  labelKey: string;
  iconBadgeClass: string;
  dotClass: string;
  Icon: LucideIcon;
}

const SECTION_CONFIGS: readonly AccordionSectionConfig[] = [
  {
    key: "features",
    labelKey: "whatsNew.sectionFeatures",
    iconBadgeClass:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    dotClass: "bg-emerald-500/80 dark:bg-emerald-400/80",
    Icon: Sparkles,
  },
  {
    key: "improvements",
    labelKey: "whatsNew.sectionImprovements",
    iconBadgeClass:
      "border-blue-500/25 bg-blue-500/10 text-blue-700 dark:text-blue-300",
    dotClass: "bg-blue-500/80 dark:bg-blue-400/80",
    Icon: Zap,
  },
  {
    key: "fixes",
    labelKey: "whatsNew.sectionFixes",
    iconBadgeClass:
      "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    dotClass: "bg-amber-500/80 dark:bg-amber-400/80",
    Icon: Wrench,
  },
];

export function WhatsNewClient() {
  const { t, locale, isRTL } = useTranslation();

  const consolidatedReleases = useMemo(
    () => consolidateUpdatesByDate(siteUpdates, dailyReleaseSummaries),
    []
  );

  const allPanelKeys = useMemo(
    () => getAllSectionPanelKeys(consolidatedReleases),
    [consolidatedReleases]
  );

  const [expandedPanels, setExpandedPanels] = useState<Set<string>>(
    () => new Set()
  );
  const [activeDate, setActiveDate] = useState<string>(
    () => consolidatedReleases[0]?.date ?? ""
  );

  const latestVersion = consolidatedReleases[0]?.version ?? "";

  useEffect(() => {
    if (latestVersion) {
      markUpdateAsSeen(latestVersion);
    }
  }, [latestVersion]);

  useEffect(() => {
    if (
      typeof IntersectionObserver === "undefined" ||
      consolidatedReleases.length === 0
    ) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => a.boundingClientRect.top - b.boundingClientRect.top
          );

        const topEntry = visible[0];
        if (!topEntry) return;

        const dateAttr = topEntry.target.getAttribute("data-date");
        if (dateAttr) {
          setActiveDate(dateAttr);
        }
      },
      { rootMargin: "-15% 0px -70% 0px" }
    );

    for (const release of consolidatedReleases) {
      const element = document.getElementById(`release-${release.date}`);
      if (element) {
        observer.observe(element);
      }
    }

    return () => observer.disconnect();
  }, [consolidatedReleases]);

  const areAllExpanded =
    allPanelKeys.length > 0 &&
    allPanelKeys.every((key) => expandedPanels.has(key));

  const handleToggleAll = useCallback(() => {
    setExpandedPanels((prev) => {
      const allOpen =
        allPanelKeys.length > 0 && allPanelKeys.every((key) => prev.has(key));
      return allOpen ? new Set() : new Set(allPanelKeys);
    });
  }, [allPanelKeys]);

  const togglePanel = useCallback((panelKey: string) => {
    setExpandedPanels((prev) => {
      const next = new Set(prev);
      if (next.has(panelKey)) {
        next.delete(panelKey);
      } else {
        next.add(panelKey);
      }
      return next;
    });
  }, []);

  const handleJumpToRelease = useCallback((date: string) => {
    setActiveDate(date);
    const target = document.getElementById(`release-${date}`);
    if (!target) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    target.scrollIntoView?.({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }, []);

  return (
    <div
      dir={isRTL ? "rtl" : "ltr"}
      className="min-h-screen bg-transparent py-2 sm:py-4 text-foreground font-outfit"
    >
      <div className="max-w-6xl mx-auto space-y-6 sm:space-y-8">
        {/* Back Link & Page Header */}
        <div className="space-y-4">
          <Link
            prefetch={false}
            href="/"
            className="inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors motion-reduce:transition-none text-sm font-medium"
          >
            <ArrowLeft
              className={cn("size-4", isRTL && "rotate-180")}
              aria-hidden="true"
            />
            {t("whatsNew.backToDashboard")}
          </Link>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2 text-start">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
                  {t("whatsNew.title")}
                </h1>
                {latestVersion && (
                  <Badge className="bg-blue-500/10 text-blue-700 dark:text-blue-300 border border-blue-500/25 px-2.5 py-0.5 text-[11px] font-bold">
                    {t("whatsNew.latestVersion")}:{" "}
                    <span dir="ltr">v{latestVersion}</span>
                  </Badge>
                )}
              </div>
              <p className="text-muted-foreground text-sm max-w-2xl leading-relaxed">
                {t("whatsNew.subtitle")}
              </p>
            </div>
          </div>
        </div>

        {/* Daily Consolidation Note & Expand All Bar */}
        {consolidatedReleases.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border/60">
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Info
                className="size-3.5 text-muted-foreground/80 shrink-0"
                aria-hidden="true"
              />
              <span>{t("whatsNew.dailyGroupingNote")}</span>
            </p>

            <Button
              type="button"
              variant="outline"
              size="sm"
              data-testid="whats-new-toggle-all"
              aria-pressed={areAllExpanded}
              onClick={handleToggleAll}
              className="gap-1.5 rounded-lg text-xs font-medium cursor-pointer"
            >
              <ChevronDown
                className={cn(
                  "size-3.5 transition-transform duration-200 motion-reduce:transition-none",
                  areAllExpanded && "rotate-180"
                )}
                aria-hidden="true"
              />
              <span>
                {areAllExpanded
                  ? t("whatsNew.collapseAll")
                  : t("whatsNew.expandAll")}
              </span>
            </Button>
          </div>
        )}

        {/* Release Feed + Version Sidebar */}
        {consolidatedReleases.length === 0 ? (
          <div className="text-center p-12 border border-dashed border-border rounded-xl">
            <AlertCircle
              className="size-8 text-muted-foreground mx-auto mb-3"
              aria-hidden="true"
            />
            <p className="text-muted-foreground text-sm">
              {t("whatsNew.noUpdates")}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Mobile Horizontal Version Strip */}
            <nav
              aria-label={t("whatsNew.versionIndexLabel")}
              className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
            >
              {consolidatedReleases.map((release) => {
                const isActive = activeDate === release.date;
                return (
                  <button
                    key={release.date}
                    type="button"
                    aria-current={isActive ? "true" : undefined}
                    onClick={() => handleJumpToRelease(release.date)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-xs font-mono shrink-0 border transition-colors motion-reduce:transition-none cursor-pointer",
                      isActive
                        ? "bg-secondary text-foreground border-border font-semibold"
                        : "bg-transparent text-muted-foreground border-border/50 hover:text-foreground hover:bg-muted/50"
                    )}
                  >
                    <span dir="ltr">v{release.version}</span>
                  </button>
                );
              })}
            </nav>

            {/* Two-Column Desktop Layout */}
            <div className="flex flex-col lg:flex-row gap-8 xl:gap-10 items-start">
              {/* Daily Release Feed */}
              <div className="flex-1 min-w-0 w-full space-y-7 sm:space-y-9">
                {consolidatedReleases.map((release, idx) => {
                  const itemTitle = release.title[locale] || release.title.en;
                  const itemDesc =
                    release.description[locale] || release.description.en;
                  const formattedDate = formatReleaseDate(release.date, locale);

                  return (
                    <article
                      key={release.date}
                      id={`release-${release.date}`}
                      data-testid="release-card"
                      data-date={release.date}
                      data-version={release.version}
                      data-versions={release.includedVersions.join(",")}
                      className="scroll-mt-20 grid grid-cols-1 md:grid-cols-[156px_minmax(0,1fr)] gap-3 md:gap-7 items-start"
                    >
                      {/* Sticky Left/Start Metadata Column */}
                      <div className="md:sticky md:top-20 pt-1 text-start">
                        <div className="flex flex-wrap items-center justify-between gap-2 md:flex-col md:items-start md:gap-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              dir="ltr"
                              className="font-mono text-sm font-bold tracking-tight text-foreground"
                            >
                              v{release.version}
                            </span>
                            {idx === 0 && (
                              <Badge
                                data-testid="latest-badge"
                                className="bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/25 px-1.5 py-0 text-[10px] font-bold uppercase tracking-wider"
                              >
                                {t("whatsNew.latestBadge")}
                              </Badge>
                            )}
                          </div>

                          <time
                            dateTime={release.date}
                            className="text-xs text-muted-foreground"
                          >
                            {formattedDate}
                          </time>
                        </div>
                      </div>

                      {/* Release Card */}
                      <div className="rounded-2xl border border-border/80 bg-card/85 dark:bg-card/65 p-5 sm:p-7 shadow-xs transition-colors motion-reduce:transition-none hover:border-border text-start">
                        <h2 className="text-lg sm:text-xl font-bold text-foreground tracking-tight leading-snug">
                          {itemTitle}
                        </h2>
                        <p className="mt-2.5 text-sm text-muted-foreground leading-relaxed">
                          {itemDesc}
                        </p>

                        {/* Collapsible Category Accordions */}
                        <div className="mt-5 space-y-2.5">
                          {SECTION_CONFIGS.map((cfg) => {
                            const sectionData = release.sections[cfg.key];
                            const items = sectionData
                              ? sectionData[locale] || sectionData.en
                              : [];
                            if (!items || items.length === 0) return null;

                            const panelKey = `${release.date}:${cfg.key}`;
                            const triggerId = `trigger-${release.date}-${cfg.key}`;
                            const panelId = `panel-${release.date}-${cfg.key}`;
                            const isOpen = expandedPanels.has(panelKey);
                            const SectionIcon = cfg.Icon;

                            return (
                              <div
                                key={cfg.key}
                                data-section-key={cfg.key}
                                className="rounded-xl border border-border/75 bg-background/60 dark:bg-background/35 overflow-hidden transition-colors motion-reduce:transition-none"
                              >
                                <button
                                  type="button"
                                  id={triggerId}
                                  aria-expanded={isOpen}
                                  aria-controls={panelId}
                                  onClick={() => togglePanel(panelKey)}
                                  className="w-full flex items-center justify-between gap-3 px-4 py-3 text-start hover:bg-muted/40 transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  <span className="flex items-center gap-2.5 min-w-0">
                                    <span
                                      className={cn(
                                        "inline-flex size-6 items-center justify-center rounded-md border shrink-0",
                                        cfg.iconBadgeClass
                                      )}
                                    >
                                      <SectionIcon
                                        className="size-3.5"
                                        aria-hidden="true"
                                      />
                                    </span>
                                    <span className="text-sm font-semibold text-foreground truncate">
                                      {t(cfg.labelKey)}
                                    </span>
                                    <span
                                      dir="ltr"
                                      className="text-xs font-medium text-muted-foreground tabular-nums shrink-0"
                                    >
                                      ({items.length})
                                    </span>
                                  </span>

                                  <ChevronDown
                                    className={cn(
                                      "size-4 text-muted-foreground shrink-0 transition-transform duration-200 motion-reduce:transition-none",
                                      isOpen && "rotate-180"
                                    )}
                                    aria-hidden="true"
                                  />
                                </button>

                                {isOpen && (
                                  <div
                                    id={panelId}
                                    role="region"
                                    aria-labelledby={triggerId}
                                    className="border-t border-border/50 px-4 py-3.5 bg-muted/15"
                                  >
                                    <ul className="space-y-2.5">
                                      {items.map((detail, detailIdx) => {
                                        const { lead, body } =
                                          splitDetailHighlight(detail);
                                        return (
                                          <li
                                            key={detailIdx}
                                            className="flex gap-2.5 items-start text-[13px] leading-relaxed text-foreground/85"
                                          >
                                            <span
                                              className={cn(
                                                "mt-2 size-1.5 rounded-full shrink-0",
                                                cfg.dotClass
                                              )}
                                              aria-hidden="true"
                                            />
                                            <span>
                                              {lead ? (
                                                <>
                                                  <strong className="font-semibold text-foreground">
                                                    {lead}:
                                                  </strong>{" "}
                                                  {body}
                                                </>
                                              ) : (
                                                body
                                              )}
                                            </span>
                                          </li>
                                        );
                                      })}
                                    </ul>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop Sticky Right/End Version Index Sidebar */}
              <aside className="hidden lg:block w-36 shrink-0 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto border-s border-border/60 ps-3">
                <nav
                  data-testid="version-sidebar"
                  aria-label={t("whatsNew.versionIndexLabel")}
                  className="space-y-0.5 py-1"
                >
                  {consolidatedReleases.map((release) => {
                    const isActive = activeDate === release.date;
                    return (
                      <button
                        key={release.date}
                        type="button"
                        data-version-nav={release.version}
                        aria-current={isActive ? "true" : undefined}
                        onClick={() => handleJumpToRelease(release.date)}
                        className={cn(
                          "w-full text-start px-2.5 py-1.5 rounded-md font-mono text-xs transition-colors motion-reduce:transition-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isActive
                            ? "bg-secondary text-foreground font-semibold"
                            : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                        )}
                      >
                        <span dir="ltr">v{release.version}</span>
                      </button>
                    );
                  })}
                </nav>
              </aside>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
