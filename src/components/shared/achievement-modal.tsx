"use client";

import { useEffect } from "react";
import confetti from "canvas-confetti";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Zap } from "lucide-react";
import { useTranslation } from "@/hooks/use-translation";
import { AchievementBadge } from "@/components/shared/achievement-badge";
import { getAchievementXpReward } from "@/data/achievements-catalog";

export interface Achievement {
  id: string;
  key: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  icon: string;
  type: string;
  targetValue: number;
  xpAwarded?: number;
}

interface AchievementModalProps {
  achievement: Achievement | null;
  isOpen: boolean;
  onClose: () => void;
}

export function AchievementModal({ achievement, isOpen, onClose }: AchievementModalProps) {
  const { locale } = useTranslation();

  useEffect(() => {
    if (isOpen && achievement) {
      // Fire confetti bursts
      const duration = 2.5 * 1000;
      const animationEnd = Date.now() + duration;
      const defaults = { startVelocity: 25, spread: 360, ticks: 60, zIndex: 9999 };

      const randomInRange = (min: number, max: number) => {
        return Math.random() * (max - min) + min;
      };

      const interval: ReturnType<typeof setInterval> = setInterval(() => {
        const timeLeft = animationEnd - Date.now();

        if (timeLeft <= 0) {
          return clearInterval(interval);
        }

        const particleCount = 40 * (timeLeft / duration);
        confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } });
        confetti({ ...defaults, particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } });
      }, 250);

      return () => clearInterval(interval);
    }
  }, [isOpen, achievement]);

  if (!achievement) return null;

  const name = locale === "ar" ? achievement.nameAr : achievement.nameEn;
  const description = locale === "ar" ? achievement.descriptionAr : achievement.descriptionEn;
  const xpReward =
    achievement.xpAwarded && achievement.xpAwarded > 0
      ? achievement.xpAwarded
      : getAchievementXpReward(achievement.key);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md border border-border bg-card/90 backdrop-blur-md text-center p-6 rounded-2xl shadow-2xl animate-in fade-in zoom-in-95 duration-200">
        <DialogHeader className="flex flex-col items-center">
          {/* Animated Glowing Badge */}
          <div className="relative mb-4 animate-bounce">
            <AchievementBadge
              achievementKey={achievement.key}
              fallbackIcon={achievement.icon}
              className="size-28"
            />
          </div>
          
          <DialogTitle className="text-xl font-bold font-outfit text-foreground tracking-tight">
            {locale === "ar" ? "تم فتح إنجاز جديد! 🎉" : "New Achievement Unlocked! 🎉"}
          </DialogTitle>
          <DialogDescription className="text-sm font-outfit text-muted-foreground mt-2">
            {locale === "ar" ? "تهانينا! لقد حصلت على شارة جديدة:" : "Congratulations! You've unlocked the badge:"}
          </DialogDescription>
        </DialogHeader>

        <div className="my-4 py-4 px-6 rounded-xl bg-muted/50 border border-border/50 text-center space-y-2">
          <h3 className="text-lg font-bold font-outfit text-blue-500 dark:text-blue-400">
            {name}
          </h3>
          <p className="text-sm font-outfit text-muted-foreground">
            {description}
          </p>
          <div className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums">
            <Zap className="size-3.5 fill-current" aria-hidden="true" />
            <span>+{xpReward} XP</span>
          </div>
        </div>

        <div className="flex justify-center pt-2">
          <Button 
            onClick={onClose}
            className="w-full max-w-[200px] bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-medium shadow-md shadow-blue-600/20"
          >
            {locale === "ar" ? "رائع!" : "Awesome!"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
