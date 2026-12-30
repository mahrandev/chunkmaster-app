"use client";

import { useEffect, useRef, useState } from "react";
import { Gauge, Volume2 } from "lucide-react";
import { stopSpeaking } from "@/lib/tts";
import { ListenAccentButton } from "@/components/shared/listen-accent-button";
import { Badge } from "@/components/ui/badge";

interface WordPronunciationBarProps {
  word: string;
  ipa?: string;
  syllables: number;
  phonemes: number | null;
}

export function WordPronunciationBar({
  word,
  ipa,
  syllables,
  phonemes,
}: WordPronunciationBarProps) {
  const [activeSpeed, setActiveSpeed] = useState<"normal" | "slow" | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopSpeaking();
    };
  }, []);

  return (
    <div
      dir="ltr"
      lang="en"
      className="flex flex-wrap items-center gap-2.5 pt-1"
      aria-label={`Pronunciation controls for ${word}`}
    >
      {ipa ? (
        <span className="font-mono text-sm sm:text-base text-muted-foreground">
          /{ipa}/
        </span>
      ) : null}

      <ListenAccentButton
        text={word}
        mode="browser-only"
        rate={1.0}
        size="sm"
        variant={activeSpeed === "normal" ? "default" : "outline"}
        ariaLabel={`Pronounce ${word}`}
        className="h-8 rounded-lg px-3 text-xs font-semibold gap-1.5 cursor-pointer"
        onPlayStart={() => {
          if (mountedRef.current) setActiveSpeed("normal");
        }}
        onPlayEnd={() => {
          if (mountedRef.current) setActiveSpeed(null);
        }}
      >
        <Volume2 className="size-3.5" aria-hidden="true" />
        <span>{activeSpeed === "normal" ? "Playing..." : "Pronounce (1.0x)"}</span>
      </ListenAccentButton>

      <ListenAccentButton
        text={word}
        mode="browser-only"
        rate={0.78}
        size="sm"
        variant={activeSpeed === "slow" ? "default" : "outline"}
        ariaLabel={`Pronounce ${word} slowly`}
        className="h-8 rounded-lg px-2.5 text-xs font-semibold gap-1.5 cursor-pointer"
        onPlayStart={() => {
          if (mountedRef.current) setActiveSpeed("slow");
        }}
        onPlayEnd={() => {
          if (mountedRef.current) setActiveSpeed(null);
        }}
      >
        <Gauge className="size-3.5" aria-hidden="true" />
        <span>{activeSpeed === "slow" ? "Playing..." : "Slow (0.8x)"}</span>
      </ListenAccentButton>

      <Badge variant="secondary" className="text-[11px] font-medium">
        {syllables} {syllables === 1 ? "syllable" : "syllables"}
      </Badge>

      {phonemes !== null ? (
        <Badge variant="outline" className="text-[11px] font-medium">
          ~{phonemes} phonemes
        </Badge>
      ) : null}
    </div>
  );
}
