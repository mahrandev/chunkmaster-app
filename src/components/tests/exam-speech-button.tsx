"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { pauseSpeaking, resumeSpeaking, speak, stopSpeaking } from "@/lib/tts";

export const EXAM_PLAY_LIMIT = 2;

const voices = [
  { gender: "female", accent: "en-US" },
  { gender: "male", accent: "en-GB" },
  { gender: "female", accent: "en-GB" },
  { gender: "male", accent: "en-US" },
] as const;

interface Props {
  text: string;
  label: string;
  seed: string;
  index: number;
  plays: number;
  onStart: () => void;
  secondary?: boolean;
}

export function ExamSpeechButton({ text, label, seed, index, plays, onStart, secondary }: Props) {
  const { t, isRTL } = useTranslation();
  const [status, setStatus] = useState<"idle" | "playing" | "paused">("idle");
  const ownsSpeech = useRef(false);
  const playing = status === "playing";
  const left = EXAM_PLAY_LIMIT - plays;

  useEffect(() => () => {
    if (ownsSpeech.current) stopSpeaking();
  }, []);

  function toggle() {
    if (playing) {
      if (pauseSpeaking()) setStatus("paused");
      return;
    }
    if (status === "paused") {
      if (resumeSpeaking()) setStatus("playing");
      return;
    }
    if (left <= 0) return;
    const offset = Array.from(seed).reduce((n, c) => n + c.charCodeAt(0), 0);
    const voice = voices[(offset + index) % voices.length];
    let started = false;
    const finish = () => {
      ownsSpeech.current = false;
      setStatus("idle");
    };
    const failed = () => {
      finish();
      toast.error(isRTL ? "تعذّر تشغيل الصوت. حاول مرة أخرى." : "Audio unavailable. Please try again.");
    };
    ownsSpeech.current = true;
    setStatus("playing");
    void speak(text, voice.accent, {
      gender: voice.gender,
      slow: false,
      onStart: () => {
        started = true;
        onStart();
      },
      onEnd: () => started ? finish() : failed(),
      onInterrupted: finish,
    }).catch(failed);
  }

  return (
    <Button type="button" size="sm" variant={secondary ? "outline" : "default"}
      disabled={status === "idle" && left <= 0} onClick={toggle}
      className="h-10 max-w-full gap-1.5 rounded-xl px-3 text-xs font-bold">
      {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
      {playing ? t("listening.pause") : status === "paused" ? (isRTL ? "استكمال" : "Resume") : label}
      <span className="opacity-80">({left})</span>
    </Button>
  );
}
