"use client";

import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Video, WifiOff, VideoOff } from "lucide-react";
import { toast } from "sonner";
import {
  loadYouGlishScript,
  createYouGlishWidget,
  destroyWidget,
} from "@/lib/youglish";
import { useTranslation } from "@/hooks/use-translation";

interface ContextModalProps {
  isOpen: boolean;
  onClose: () => void;
  chunk: string;
}

const WIDGET_ID = "youglish-modal-widget";

function getTotalResult(event: unknown): number | null {
  return event &&
    typeof event === "object" &&
    "totalResult" in event &&
    typeof event.totalResult === "number"
    ? event.totalResult
    : null;
}

export function ContextModal({ isOpen, onClose, chunk }: ContextModalProps) {
  const { t, isRTL } = useTranslation();
  const [isSearching, setIsSearching] = useState(false);
  const [totalResults, setTotalResults] = useState<number | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const widgetRef = useRef<ReturnType<typeof createYouGlishWidget> | null>(null);
  const cleanupRef = useRef<{
    active: boolean;
    timeoutId: ReturnType<typeof setTimeout> | null;
    rafId: number | null;
  }>({
    active: false,
    timeoutId: null,
    rafId: null,
  });

  useEffect(() => {
    const cleanup = cleanupRef.current;
    cleanup.active = true;
    cleanup.timeoutId = null;
    cleanup.rafId = null;

    if (!isOpen || !chunk) {
      if (widgetRef.current) {
        destroyWidget(WIDGET_ID);
        widgetRef.current = null;
      }
      return;
    }

    const triggerSearch = async () => {
      const term = chunk.trim();
      if (!term) return;

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setIsOffline(true);
        return;
      }

      setIsOffline(false);
      setIsSearching(true);
      setTotalResults(null);

      if (widgetRef.current) {
        destroyWidget(WIDGET_ID);
        widgetRef.current = null;
      }

      const tryInitializeWidget = async (retryCount = 0) => {
        if (!cleanup.active) return;

        // Check if the container element is actually in the DOM
        const targetElement = document.getElementById(WIDGET_ID);
        if (!targetElement) {
          if (retryCount < 3) {
            const delays = [0, 100, 300];
            const delay = delays[retryCount];
            
            // Queue another check
            cleanup.rafId = requestAnimationFrame(() => {
              cleanup.timeoutId = setTimeout(() => tryInitializeWidget(retryCount + 1), delay);
            });
            return;
          } else {
            console.error("YouGlish container element not found in DOM after 3 retries.");
            setIsSearching(false);
            toast.error("Failed to load video player. Container element not found in DOM.");
            return;
          }
        }

        try {
          await loadYouGlishScript();
          if (!cleanup.active) return;

          widgetRef.current = createYouGlishWidget(WIDGET_ID, term, {
            showSearch: false,
            onFetchDone: (event) => {
              if (!cleanup.active) return;
              setIsSearching(false);
              setTotalResults(getTotalResult(event));
            },
            onVideoChange: () => {
              if (!cleanup.active) return;
              setIsSearching(false);
            },
          });
        } catch (error) {
          if (!cleanup.active) return;
          console.error(error);
          setIsSearching(false);
          toast.error("Failed to load video player. Check your internet connection.");
        }
      };

      // Start initialization sequence
      cleanup.rafId = requestAnimationFrame(() => {
        cleanup.timeoutId = setTimeout(() => tryInitializeWidget(), 0);
      });
    };

    triggerSearch();

    return () => {
      cleanup.active = false;
      if (cleanup.rafId !== null) {
        cancelAnimationFrame(cleanup.rafId);
      }
      if (cleanup.timeoutId !== null) {
        clearTimeout(cleanup.timeoutId);
      }
      if (widgetRef.current) {
        destroyWidget(WIDGET_ID);
        widgetRef.current = null;
      }
    };
  }, [isOpen, chunk]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-3xl p-6 rounded-2xl" aria-describedby={undefined}>
        <DialogHeader className="flex flex-row items-center gap-2 pb-2">
          <Video className="size-5 text-muted-foreground" />
          <DialogTitle className="text-lg font-bold font-heading">
            {t("study.watchContext")}
          </DialogTitle>
        </DialogHeader>

        <div className="text-center font-bold text-lg py-1 border-y border-border bg-muted/50 rounded-lg mb-4">
          &ldquo;{chunk}&rdquo;
        </div>

        {/* Body */}
        <div className="relative min-h-[300px] flex flex-col justify-center">
          {isOffline && (
            <div className="text-center py-12 space-y-3">
              <WifiOff className="size-10 text-red-400 mx-auto" />
              <h3 className="text-base font-bold">{t("context.offlineTitle")}</h3>
              <p className="text-xs text-muted-foreground">
                {t("context.offlineDesc")}
              </p>
            </div>
          )}

          {!isOffline && isSearching && (
            <div className="flex flex-col items-center justify-center gap-3 text-muted-foreground py-16">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-primary" />
              <span className="text-xs font-semibold">{t("context.searching")}</span>
            </div>
          )}

          {!isOffline && totalResults === 0 && !isSearching && (
            <div className="text-center py-12 space-y-3">
              <VideoOff className="size-10 text-amber-400 mx-auto" />
              <h3 className="text-base font-bold">
                {isRTL ? "لم يتم العثور على مقاطع فيديو" : "No Videos Found"}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("context.noResults")}
              </p>
            </div>
          )}

          {/* Widget Container Wrapper */}
          <div
            className={`w-full overflow-hidden rounded-xl bg-black border border-border transition-all ${
              isOpen && !isSearching && !isOffline && totalResults !== 0 ? "h-80 md:h-[520px]" : "h-0 border-none"
            }`}
          >
            <div id={WIDGET_ID} className="h-full w-full" />
          </div>
        </div>

        {/* Footer / Attribution */}
        {isOpen && !isSearching && !isOffline && totalResults !== null && totalResults > 0 && (
          <div className="text-center text-[10px] text-muted-foreground flex items-center justify-center gap-1 mt-4">
            <Video className="size-3 text-red-500" />
            <span>
              Powered by{" "}
              <a href="https://youglish.com" target="_blank" rel="noopener noreferrer"
                className="underline hover:opacity-70">
                YouGlish.com
              </a>
            </span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
