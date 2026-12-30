"use client";

import { useEffect, useRef } from "react";
import { Headphones } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";

export function SpeakingLink({ lesson = false }: { lesson?: boolean }) {
  const { isRTL } = useTranslation();
  return (
    <a href="/api/discord/open" target="_blank" rel="noopener noreferrer"
      className="my-4 flex items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary/5 p-3 text-center text-sm font-semibold text-primary hover:bg-primary/10">
      <Headphones className="size-4 shrink-0" />
      {lesson
        ? (isRTL ? "احكِ لزميلك عن الدرس بالإنجليزي على Discord" : "Retell this lesson with a partner on Discord")
        : (isRTL ? "اتدرّب على المحادثة على Discord" : "Practice speaking on Discord")}
    </a>
  );
}

export function SyncPractice() {
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    void fetch("/api/discord/sync", { method: "POST", cache: "no-store" }).catch(() => undefined);
  }, []);
  return null;
}
