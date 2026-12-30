"use client";

import { useState, useTransition, useEffect, useCallback } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FilterBar, type FilterGroup } from "@/components/shared/filter-bar";
import {
  Search,
  Volume2,
  Video,
  Edit2,
  Trash2,
  Inbox,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import {
  CANONICAL_WORD_TYPES,
  getWordTypeMeta,
  normalizeWordType,
} from "@/lib/word-type";
import { WordTypeBadge } from "@/components/shared/word-type-badge";
import { useDebounce } from "@/hooks/use-debounce";
import { ContextModal } from "@/components/shared/context-modal";
import { WordDetailModal } from "@/components/shared/word-detail-modal";
import { useTranslation } from "@/hooks/use-translation";
import type { CardData } from "@/types";

type CardListItem = Pick<
  CardData,
  | "id"
  | "chunk"
  | "ipa"
  | "meaning"
  | "meaningAr"
  | "example"
  | "category"
  | "wordType"
  | "language"
  | "due"
  | "reps"
>;

interface CardsClientProps {
  initialCards: CardListItem[];
  initialHasMore?: boolean;
  categories: string[];
  isGuest?: boolean;
  currentPage?: number;
  totalPages?: number;
  totalCount?: number;
}

export function CardsClient({
  initialCards,
  categories,
  isGuest = false,
  currentPage = 1,
  totalPages = 1,
  totalCount = 0,
}: CardsClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { t, isRTL } = useTranslation();

  // ── Detail dialog state (compact word list only) ──
  const [activeContextWord, setActiveContextWord] = useState<string | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  // ── Filter state: driven by URL searchParams ──
  const [searchInput, setSearchInput] = useState(searchParams.get("q") || "");
  const debouncedSearch = useDebounce(searchInput, 300);

  const selectedCategory = searchParams.get("cat") || "All";
  const selectedWordType = searchParams.get("type") || "All";
  const selectedDue = searchParams.get("due") || "All";

  // ── Pagination State ──
  const [cards, setCards] = useState<CardListItem[]>(initialCards);
  const [prevInitialCards, setPrevInitialCards] = useState<CardListItem[]>(initialCards);
  const [guestPage, setGuestPage] = useState(1);
  const [isPending, startTransition] = useTransition();

  const PAGE_SIZE = 24;

  // Synchronize initialCards to cards state during render phase
  if (initialCards !== prevInitialCards) {
    setCards(initialCards);
    setPrevInitialCards(initialCards);
  }

  // Synchronize guest page reset on filter changes during render phase
  const [prevFilters, setPrevFilters] = useState({
    debouncedSearch,
    selectedCategory,
    selectedWordType,
    selectedDue,
    isGuest,
  });
  if (
    debouncedSearch !== prevFilters.debouncedSearch ||
    selectedCategory !== prevFilters.selectedCategory ||
    selectedWordType !== prevFilters.selectedWordType ||
    selectedDue !== prevFilters.selectedDue ||
    isGuest !== prevFilters.isGuest
  ) {
    if (isGuest) {
      setGuestPage(1);
    }
    setPrevFilters({
      debouncedSearch,
      selectedCategory,
      selectedWordType,
      selectedDue,
      isGuest,
    });
  }

  // ── Helper: build new URL with updated searchParams ──
  const buildUrl = useCallback(
    (updates: Record<string, string>) => {
      const params = new URLSearchParams(searchParams.toString());

      // If updating a filter, reset page to 1 unless page is explicitly updated
      if (!updates.hasOwnProperty("page")) {
        params.delete("page");
      }

      for (const [key, value] of Object.entries(updates)) {
        if (!value || value === "All") {
          params.delete(key);
        } else {
          params.set(key, value);
        }
      }
      const qs = params.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname, searchParams],
  );

  // ── Sync debounced search → URL ──
  useEffect(() => {
    const currentQ = searchParams.get("q") || "";
    if (debouncedSearch !== currentQ) {
      startTransition(() => {
        router.push(buildUrl({ q: debouncedSearch }), { scroll: false });
      });
    }
  }, [debouncedSearch]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Filter change handler (immediate, no debounce) ──
  const handleFilterChange = useCallback(
    (key: string, value: string) => {
      startTransition(() => {
        router.push(buildUrl({ [key]: value }), { scroll: false });
      });
    },
    [buildUrl, router],
  );

  const handleResetFilters = useCallback(() => {
    startTransition(() => {
      router.push(buildUrl({ cat: "All", type: "All", due: "All" }), {
        scroll: false,
      });
    });
  }, [buildUrl, router]);

  // ── Delete handler ──
  async function handleDelete(id: string) {
    if (!confirm(t("cards.deleteConfirm"))) return;

    const deletedCard = cards.find((c) => c.id === id);
    const wasDue = Boolean(deletedCard && new Date(deletedCard.due) <= new Date());

    try {
      if (isGuest) {
        const { getGuestDb } = await import("@/lib/db/guest-db");
        const db = getGuestDb();
        await db.guestCards.delete(id);
        toast.success(t("common.saved"));
        setCards((prev) => prev.filter((c) => c.id !== id));
        setSelectedCardId((prev) => (prev === id ? null : prev));
        if (wasDue && typeof window !== "undefined") {
          window.dispatchEvent(
            new CustomEvent("chunkmaster-due-changed", { detail: { delta: -1 } })
          );
        }
        return;
      }

      const res = await fetch(`/api/cards/${id}`, {
        method: "DELETE",
      });

      if (!res.ok) throw new Error("Failed to delete card");

      toast.success(t("common.saved"));
      setCards((prev) => prev.filter((c) => c.id !== id));
      setSelectedCardId((prev) => (prev === id ? null : prev));
      if (wasDue && typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("chunkmaster-due-changed", { detail: { delta: -1 } })
        );
      }
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("common.actionFailed"));
    }
  }

  // ── Compute Cards to Display ──
  const now = new Date();
  let displayedCards = cards;
  let activePage = isGuest ? guestPage : currentPage;
  let activeTotalPages = isGuest ? 1 : totalPages;
  let activeTotalCount = isGuest ? cards.length : totalCount;

  if (isGuest) {
    const filtered = cards.filter((card) => {
      // 1. Search filter
      if (debouncedSearch) {
        const query = debouncedSearch.toLowerCase();
        const chunkMatch = card.chunk?.toLowerCase().includes(query);
        const meaningMatch = card.meaning?.toLowerCase().includes(query);
        const exampleMatch = card.example?.toLowerCase().includes(query);
        if (!chunkMatch && !meaningMatch && !exampleMatch) return false;
      }
      // 2. Category filter
      if (selectedCategory !== "All" && card.category !== selectedCategory) {
        return false;
      }
      // 3. Word Type filter
      if (
        selectedWordType !== "All" &&
        normalizeWordType(card.wordType) !== selectedWordType
      ) {
        return false;
      }
      // 4. Due filter
      if (selectedDue === "Due" && new Date(card.due) > now) {
        return false;
      }
      if (selectedDue === "New" && card.reps !== 0) {
        return false;
      }
      return true;
    });

    activeTotalCount = filtered.length;
    activeTotalPages = Math.ceil(activeTotalCount / PAGE_SIZE);

    // Clamp guestPage to valid range
    const validPage = Math.min(Math.max(guestPage, 1), activeTotalPages || 1);

    displayedCards = filtered.slice(
      (validPage - 1) * PAGE_SIZE,
      validPage * PAGE_SIZE
    );
    activePage = validPage;
  } else {
    displayedCards = cards;
  }

  // ── Active word (for the shared detail modal) ──
  const activeIndex =
    selectedCardId !== null
      ? displayedCards.findIndex((c) => c.id === selectedCardId)
      : -1;
  const activeCard = activeIndex >= 0 ? displayedCards[activeIndex] : null;
  const activeGlobalIndex = (activePage - 1) * PAGE_SIZE + activeIndex;

  const handlePageChange = (newPage: number) => {
    if (newPage < 1 || newPage > activeTotalPages) return;
    if (isGuest) {
      setGuestPage(newPage);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      startTransition(() => {
        router.push(buildUrl({ page: String(newPage) }), { scroll: true });
      });
    }
  };

  const getPageNumbers = () => {
    const pages: Array<number | string> = [];
    const maxVisiblePages = 5;

    if (activeTotalPages <= maxVisiblePages) {
      for (let i = 1; i <= activeTotalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);

      const start = Math.max(2, activePage - 1);
      const end = Math.min(activeTotalPages - 1, activePage + 1);

      if (start > 2) {
        pages.push("...");
      }

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (end < activeTotalPages - 1) {
        pages.push("...");
      }

      pages.push(activeTotalPages);
    }
    return pages;
  };

  const startItem =
    activeTotalCount === 0 ? 0 : (activePage - 1) * PAGE_SIZE + 1;
  const endItem = Math.min(activePage * PAGE_SIZE, activeTotalCount);

  const categoryFilterGroups: FilterGroup[] =
    categories.length === 0
      ? []
      : [
          {
            id: "cat",
            label: t("cards.category"),
            options: [
              { value: "All", label: t("study.allCategories") },
              ...categories.map((cat) => ({ value: cat, label: cat })),
            ],
            value: selectedCategory,
            defaultValue: "All",
            onChange: (value) => handleFilterChange("cat", value),
          },
        ];

  const cardFilterGroups: FilterGroup[] = [
    ...categoryFilterGroups,
    {
      id: "type",
      label: t("cards.type"),
      options: [
        { value: "All", label: t("study.allTypes") },
        ...CANONICAL_WORD_TYPES.map((type) => {
          const meta = getWordTypeMeta(type);
          return {
            value: type,
            label: meta ? (isRTL ? meta.labelAr : meta.labelEn) : type,
          };
        }),
        { value: "N/A", label: isRTL ? "غير محدد" : "N/A" },
      ],
      value: selectedWordType,
      defaultValue: "All",
      onChange: (value) => handleFilterChange("type", value),
    },
    {
      id: "due",
      label: t("cards.status"),
      options: [
        { value: "All", label: isRTL ? "جميع البطاقات" : "All Cards" },
        { value: "Due", label: t("dashboard.dueReview") },
        {
          value: "New",
          label: isRTL ? "جديد / غير مدروس" : "New / Unstudied",
        },
      ],
      value: selectedDue,
      defaultValue: "All",
      onChange: (value) => handleFilterChange("due", value),
    },
  ];

  const activeIsNew = activeCard ? activeCard.reps === 0 : false;
  const activeIsDue = activeCard ? new Date(activeCard.due) <= now : false;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-center gap-3 font-outfit text-start">
        <div>
          <h1 className="text-3xl font-extrabold text-foreground tracking-tight">
            {t("cards.title")}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isRTL
              ? "اضغط على أي كلمة لعرض معناها ومثالها وتفاصيل المراجعة."
              : "Tap any word to open its meaning, example, and review details."}
          </p>
        </div>
        <Button
          asChild
          className="bg-blue-600 text-white hover:bg-blue-500 rounded-xl font-semibold gap-1.5 shrink-0 shadow-sm"
        >
          <Link prefetch={false} href="/cards/new">
            <Plus className="size-4" />
            <span>{t("cards.addCard")}</span>
          </Link>
        </Button>
      </div>

      {/* Controls: Search + Unified Filters */}
      <div className="p-4 md:p-5 rounded-2xl border border-border/40 bg-card/50 backdrop-blur-md shadow-sm space-y-4 font-outfit">
        <div className="relative w-full">
          <Search
            className={`absolute ${
              isRTL ? "right-3" : "left-3"
            } top-1/2 -translate-y-1/2 size-4 text-muted-foreground`}
          />
          <Input
            id="cards-search"
            name="cards-search"
            type="text"
            aria-label={isRTL ? "بحث في البطاقات" : "Search cards"}
            placeholder={
              isRTL
                ? "ابحث عن كلمة، أو ترجمة، أو جملة..."
                : "Search by chunk, definition, or example..."
            }
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className={`${
              isRTL ? "pr-9 pl-4" : "pl-9 pr-4"
            } bg-muted/50 border-border/50 focus-visible:ring-blue-500/50 focus-visible:border-blue-500/50 text-foreground`}
          />
          {isPending && (
            <Loader2
              className={`absolute ${
                isRTL ? "left-3" : "right-3"
              } top-1/2 -translate-y-1/2 size-4 text-muted-foreground animate-spin`}
            />
          )}
        </div>

        <FilterBar
          groups={cardFilterGroups}
          resultsCount={activeTotalCount}
          onResetAll={handleResetFilters}
        />
      </div>

      {/* Compact Word List */}
      {displayedCards.length > 0 && (
        <Card className="border border-border/60 bg-card rounded-2xl overflow-hidden shadow-sm font-outfit">
          <div className="divide-y divide-border/50">
            {displayedCards.map((card, idx) => {
              const isDue = new Date(card.due) <= now;
              const isNew = card.reps === 0;
              const globalIndex = (activePage - 1) * PAGE_SIZE + idx + 1;
              return (
                <div
                  key={card.id}
                  className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 hover:bg-muted/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCardId(card.id)}
                    aria-label={
                      isRTL
                        ? `عرض تفاصيل ${card.chunk}`
                        : `Open details for ${card.chunk}`
                    }
                    className="flex-1 min-w-0 flex items-center gap-2 sm:gap-3 px-1 py-1.5 text-start cursor-pointer rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  >
                    <span className="w-7 shrink-0 text-[11px] font-bold text-muted-foreground tabular-nums">
                      #{globalIndex}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          dir="ltr"
                          className="text-base font-bold text-foreground truncate"
                        >
                          {card.chunk}
                        </span>
                        <WordTypeBadge
                          wordType={card.wordType}
                          size="xs"
                          locale={isRTL ? "ar" : "en"}
                        />
                        {card.ipa && (
                          <span
                            dir="ltr"
                            className="hidden sm:inline font-mono text-[11px] text-muted-foreground truncate"
                          >
                            /{card.ipa}/
                          </span>
                        )}
                      </span>
                      {(card.category || card.ipa) && (
                        <span className="flex items-center gap-1.5 mt-0.5 min-w-0">
                          {card.category && (
                            <span className="text-[10px] font-medium text-muted-foreground truncate">
                              {card.category}
                            </span>
                          )}
                          {card.ipa && (
                            <span
                              dir="ltr"
                              className="sm:hidden font-mono text-[10px] text-muted-foreground/80 truncate"
                            >
                              /{card.ipa}/
                            </span>
                          )}
                        </span>
                      )}
                    </span>

                    {isNew ? (
                      <span className="shrink-0 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                        {t("study.newWord")}
                      </span>
                    ) : isDue ? (
                      <span className="shrink-0 text-[10px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full border border-amber-500/20">
                        {t("dashboard.dueReview")}
                      </span>
                    ) : (
                      <span className="hidden sm:inline shrink-0 text-[10px] font-medium text-muted-foreground bg-muted/60 px-2 py-0.5 rounded-full border border-border/40 tabular-nums">
                        {new Date(card.due).toLocaleDateString(
                          isRTL ? "ar-EG" : "en-US"
                        )}
                      </span>
                    )}
                  </button>

                  <ListenAccentButton
                    text={card.chunk}
                    size="icon"
                    variant="ghost"
                    title={t("study.listen")}
                    ariaLabel={`${t("study.listen")} ${card.chunk}`}
                    className="size-8 shrink-0 rounded-lg cursor-pointer"
                  >
                    <Volume2 className="size-4 text-blue-600 dark:text-blue-400" />
                  </ListenAccentButton>
                  <ChevronRight
                    className={`size-4 text-muted-foreground/50 shrink-0 ${
                      isRTL ? "rotate-180" : ""
                    }`}
                  />
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Empty State */}
      {activeTotalCount === 0 && !isPending && (
        <div className="text-center py-16 bg-muted/20 rounded-2xl border border-border/40 space-y-3 font-outfit">
          <Inbox className="size-10 text-muted-foreground/60 mx-auto" />
          <p className="text-muted-foreground text-sm">{t("cards.noCardsDesc")}</p>
        </div>
      )}

      {/* Loading state for filter changes */}
      {isPending && activeTotalCount === 0 && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="size-8 text-muted-foreground animate-spin" />
        </div>
      )}

      {/* Pagination Bar */}
      {activeTotalPages > 1 && (
        <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-6 border-t border-border/40 font-outfit">
          <div className="text-sm text-muted-foreground">
            {t("cards.showingCards", {
              start: startItem,
              end: endItem,
              total: activeTotalCount,
            })}
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(activePage - 1)}
              disabled={activePage === 1 || isPending}
              className="h-8 gap-1.5 px-3 rounded-lg border-border/50 text-foreground hover:bg-muted font-medium transition-all"
            >
              {isRTL ? (
                <ChevronRight className="size-4" />
              ) : (
                <ChevronLeft className="size-4" />
              )}
              <span>{t("cards.prev")}</span>
            </Button>

            <div className="flex items-center gap-1">
              {getPageNumbers().map((pageNumber, idx) => {
                if (pageNumber === "...") {
                  return (
                    <span
                      key={`dots-${idx}`}
                      className="px-2 text-muted-foreground text-sm select-none"
                    >
                      ...
                    </span>
                  );
                }

                const pageNum = pageNumber as number;
                const isActive = pageNum === activePage;

                return (
                  <Button
                    key={`page-${pageNum}`}
                    variant={isActive ? "default" : "ghost"}
                    size="sm"
                    onClick={() => handlePageChange(pageNum)}
                    disabled={isPending}
                    className={`size-8 p-0 rounded-lg text-sm font-semibold transition-all ${
                      isActive
                        ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                        : "text-muted-foreground hover:text-foreground hover:bg-muted"
                    }`}
                  >
                    {pageNum}
                  </Button>
                );
              })}
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => handlePageChange(activePage + 1)}
              disabled={activePage === activeTotalPages || isPending}
              className="h-8 gap-1.5 px-3 rounded-lg border-border/50 text-foreground hover:bg-muted font-medium transition-all"
            >
              <span>{t("cards.next")}</span>
              {isRTL ? (
                <ChevronLeft className="size-4" />
              ) : (
                <ChevronRight className="size-4" />
              )}
            </Button>
          </div>
        </div>
      )}

      {/* Shared Word Detail Modal */}
      {activeCard && (
        <WordDetailModal
          open
          onOpenChange={(open) => {
            if (!open) setSelectedCardId(null);
          }}
          word={activeCard.chunk}
          ipa={activeCard.ipa}
          meaning={activeCard.meaning}
          meaningAr={activeCard.meaningAr}
          example={activeCard.example}
          wordType={activeCard.wordType}
          language={activeCard.language || "en-US"}
          index={activeGlobalIndex}
          total={activeTotalCount}
          topBadge={
            activeIsNew ? (
              <Badge className="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 text-[11px] font-bold">
                {t("study.newWord")}
              </Badge>
            ) : activeIsDue ? (
              <Badge className="bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 text-[11px] font-bold">
                {t("dashboard.dueReview")}
              </Badge>
            ) : (
              <Badge variant="secondary" className="text-[11px] font-bold">
                {isRTL
                  ? `المراجعة: ${new Date(activeCard.due).toLocaleDateString(
                      "ar-EG"
                    )}`
                  : `Review: ${new Date(activeCard.due).toLocaleDateString(
                      "en-US"
                    )}`}
              </Badge>
            )
          }
          meta={
            activeCard.category ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-1.5">
                <Badge
                  variant="secondary"
                  className="text-[10px] py-0 px-2 h-5 flex items-center gap-1 bg-muted/65 text-muted-foreground"
                >
                  {activeCard.category}
                </Badge>
              </div>
            ) : undefined
          }
          canPrev={activeIndex > 0}
          canNext={activeIndex < displayedCards.length - 1}
          prevLabel={t("cards.prev")}
          nextLabel={t("cards.next")}
          onPrev={() => {
            if (activeIndex > 0) {
              setSelectedCardId(displayedCards[activeIndex - 1].id);
            }
          }}
          onNext={() => {
            if (activeIndex < displayedCards.length - 1) {
              setSelectedCardId(displayedCards[activeIndex + 1].id);
            }
          }}
          footerActions={
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => {
                  const chunk = activeCard.chunk;
                  setSelectedCardId(null);
                  setActiveContextWord(chunk);
                }}
                title={t("study.watchContext")}
                aria-label={t("study.watchContext")}
                className="size-9 rounded-xl cursor-pointer"
              >
                <Video className="size-4" />
              </Button>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-9 rounded-xl text-xs font-bold gap-1.5 cursor-pointer"
              >
                <Link prefetch={false} href={`/cards/${activeCard.id}/edit`}>
                  <Edit2 className="size-3.5" />
                  <span>{t("cards.edit")}</span>
                </Link>
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() => void handleDelete(activeCard.id)}
                className="h-9 rounded-xl text-xs font-bold gap-1.5 cursor-pointer"
              >
                <Trash2 className="size-3.5" />
                <span>{t("cards.deleteBtn")}</span>
              </Button>
            </>
          }
        />
      )}

      {/* Context Modal for YouGlish Video Context */}
      {activeContextWord && (
        <ContextModal
          isOpen={activeContextWord !== null}
          onClose={() => setActiveContextWord(null)}
          chunk={activeContextWord}
        />
      )}
    </div>
  );
}
