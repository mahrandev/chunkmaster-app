"use client";

import React, { useState, useSyncExternalStore } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { toast } from "sonner";
import { useTranslation } from "@/hooks/use-translation";
import { trackEvent } from "@/lib/analytics";
import { buildShareUrls } from "@/lib/share-utils";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const subscribeNoop = () => () => {};
const getCanNativeShare = () =>
  typeof navigator !== "undefined" && typeof navigator.share === "function";
const getCanNativeShareServer = () => false;

interface ShareButtonProps {
  path?: string;
  title: string;
  text: string;
  label?: string;
  variant?: "outline" | "default" | "secondary" | "ghost";
  size?: "sm" | "default";
  className?: string;
  eventContext?: string;
}

export function ShareButton({
  path,
  title,
  text,
  label,
  variant = "outline",
  size = "sm",
  className,
  eventContext = "page",
}: ShareButtonProps) {
  const { isRTL } = useTranslation();
  const [copied, setCopied] = useState(false);
  const canNativeShare = useSyncExternalStore(
    subscribeNoop,
    getCanNativeShare,
    getCanNativeShareServer
  );

  const resolveUrl = () => {
    if (typeof window === "undefined") {
      return path || "/";
    }
    if (!path) {
      return window.location.href;
    }
    if (/^https?:\/\//i.test(path)) {
      return path;
    }
    return `${window.location.origin}${path.startsWith("/") ? path : `/${path}`}`;
  };

  const handleCopy = async () => {
    const url = resolveUrl();
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast.success(isRTL ? "تم نسخ الرابط!" : "Link copied!");
      trackEvent("certificate_shared", {
        channel: "copy",
        context: eventContext,
      });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(isRTL ? "تعذّر نسخ الرابط" : "Failed to copy link");
    }
  };

  const openShareTarget = (target: "whatsapp" | "linkedin" | "facebook" | "x") => {
    const urls = buildShareUrls({
      url: resolveUrl(),
      title,
      text,
    });
    trackEvent("certificate_shared", {
      channel: target,
      context: eventContext,
    });
    window.open(urls[target], "_blank", "noopener,noreferrer");
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title,
        text,
        url: resolveUrl(),
      });
      trackEvent("certificate_shared", {
        channel: "native",
        context: eventContext,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant={variant}
          size={size}
          className={className || "rounded-xl text-xs font-bold gap-1.5"}
        >
          <Share2 className="size-3.5" />
          <span>{label || (isRTL ? "مشاركة" : "Share")}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={isRTL ? "start" : "end"} className="w-44">
        <DropdownMenuItem onClick={handleCopy} className="cursor-pointer gap-2 text-xs">
          {copied ? (
            <Check className="size-3.5 text-emerald-500" />
          ) : (
            <Copy className="size-3.5" />
          )}
          <span>{isRTL ? "نسخ الرابط" : "Copy Link"}</span>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => openShareTarget("whatsapp")}
          className="cursor-pointer text-xs"
        >
          WhatsApp
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => openShareTarget("linkedin")}
          className="cursor-pointer text-xs"
        >
          LinkedIn
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => openShareTarget("facebook")}
          className="cursor-pointer text-xs"
        >
          Facebook
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => openShareTarget("x")}
          className="cursor-pointer text-xs"
        >
          X (Twitter)
        </DropdownMenuItem>
        {canNativeShare && (
          <DropdownMenuItem
            onClick={handleNativeShare}
            className="cursor-pointer text-xs font-semibold"
          >
            {isRTL ? "مشاركة عبر الجهاز..." : "More apps..."}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
