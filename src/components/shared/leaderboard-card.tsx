"use client";

import React, { useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useLanguage } from "@/components/shared/language-context";
import {
  formatTwoPartDisplayName,
  getDisplayNameInitials,
} from "@/lib/profile-name";
import { Trophy } from "lucide-react";

export interface LeaderboardUser {
  id: string;
  name: string;
  image: string | null;
  streak: number;
}

export interface LeaderboardSection {
  top: LeaderboardUser[];
  currentUserRank: number | null;
  currentUserStreak: number;
}

export interface LeaderboardData {
  currentStreak: LeaderboardSection;
  bestStreak: LeaderboardSection;
}

interface LeaderboardCardProps {
  data: LeaderboardData;
  currentUserId: string;
  currentUserName?: string | null;
  currentUserImage?: string | null;
}

export function LeaderboardCard({
  data,
  currentUserId,
  currentUserName,
  currentUserImage,
}: LeaderboardCardProps) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<"current" | "best">("current");

  const section = activeTab === "current" ? data.currentStreak : data.bestStreak;
  const topUsers = section.top;
  const isUserInTop = topUsers.some((u) => u.id === currentUserId);
  const userRank = section.currentUserRank;
  const userStreak = section.currentUserStreak;

  const getRankBadge = (index: number) => {
    if (index === 0) return <span className="text-xl">🥇</span>;
    if (index === 1) return <span className="text-xl">🥈</span>;
    if (index === 2) return <span className="text-xl">🥉</span>;
    return (
      <span className="text-sm font-semibold text-muted-foreground w-6 text-center">
        {index + 1}
      </span>
    );
  };

  return (
    <Card className="border border-border/70 bg-card/60 backdrop-blur-md shadow-sm hover:shadow-md transition-all duration-300">
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <CardTitle className="text-lg font-bold font-outfit flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-500 drop-shadow-[0_0_6px_rgba(245,158,11,0.3)] animate-pulse" />
            <span>{t("leaderboard.title")}</span>
          </CardTitle>

          {/* Custom Slide Tabs */}
          <div className="flex bg-muted/65 p-0.5 rounded-full w-full sm:w-auto text-xs font-medium border border-border/40">
            <button
              onClick={() => setActiveTab("current")}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-full transition-all duration-200 ${
                activeTab === "current"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("leaderboard.currentStreak")}
            </button>
            <button
              onClick={() => setActiveTab("best")}
              className={`flex-1 sm:flex-none px-4 py-1.5 rounded-full transition-all duration-200 ${
                activeTab === "best"
                  ? "bg-background text-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t("leaderboard.bestStreak")}
            </button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="px-3 sm:px-6">
        {topUsers.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground text-sm">
            {t("leaderboard.noData")}
          </div>
        ) : (
          <div className="space-y-2">
            {/* Top 5 list */}
            {topUsers.map((user, idx) => {
              const isCurrentUser = user.id === currentUserId;
              const displayName = formatTwoPartDisplayName(user.name, "User");
              return (
                <div
                  key={user.id}
                  className={`flex items-center justify-between px-2 py-2.5 sm:px-2.5 rounded-xl transition-all duration-200 ${
                    isCurrentUser
                      ? "bg-amber-500/10 border border-amber-500/20 text-foreground"
                      : "hover:bg-muted/40 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                    {/* Rank Badge */}
                    <div className="w-6 sm:w-8 shrink-0 flex items-center justify-center">
                      {getRankBadge(idx)}
                    </div>

                    {/* User Avatar */}
                    <Avatar className="h-8 w-8 shrink-0 border border-border/50">
                      {user.image ? (
                        <AvatarImage src={user.image} alt={displayName} />
                      ) : null}
                      <AvatarFallback className="text-[10px] font-bold bg-muted-foreground/10 text-muted-foreground">
                        {getDisplayNameInitials(user.name)}
                      </AvatarFallback>
                    </Avatar>

                    {/* User Name */}
                    <div className="flex items-center gap-1 min-w-0 flex-1">
                      <span
                        dir="ltr"
                        title={displayName}
                        className={`text-[13px] sm:text-sm font-medium font-outfit truncate ${
                          isCurrentUser ? "font-bold text-amber-500 dark:text-amber-400" : ""
                        }`}
                      >
                        {displayName}
                      </span>
                      {isCurrentUser && (
                        <span className="shrink-0 text-[11px] sm:text-xs font-bold text-amber-500 dark:text-amber-400 whitespace-nowrap">
                          ({t("leaderboard.you")})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* XP Value */}
                  <div className="flex items-baseline gap-1 font-outfit shrink-0 whitespace-nowrap ms-2 sm:ms-3 rounded-full bg-amber-500/10 px-2 sm:px-2.5 py-1">
                    <span className="text-sm font-extrabold text-foreground tabular-nums">
                      {user.streak}
                    </span>
                    <span className="text-[10px] font-bold text-amber-500 dark:text-amber-400">
                      {t("leaderboard.days")}
                    </span>
                  </div>
                </div>
              );
            })}

            {/* Separator and current user row if outside top 5 */}
            {!isUserInTop && userRank && (
              <>
                <div className="relative py-2 flex items-center justify-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-dashed border-border/80"></div>
                  </div>
                  <span className="relative px-3 bg-card text-[10px] font-bold text-muted-foreground/60 tracking-widest uppercase">
                    •••
                  </span>
                </div>

                <div className="flex items-center justify-between px-2 py-2.5 sm:px-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-foreground">
                  <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
                    {/* User's Rank number */}
                    <div className="w-6 sm:w-8 shrink-0 flex items-center justify-center text-xs font-extrabold text-amber-500 dark:text-amber-400">
                      #{userRank}
                    </div>

                    {/* User Avatar */}
                    <Avatar className="h-8 w-8 shrink-0 border border-border/50">
                      {currentUserImage ? (
                        <AvatarImage
                          src={currentUserImage}
                          alt={formatTwoPartDisplayName(currentUserName, "You")}
                        />
                      ) : null}
                      <AvatarFallback className="text-[10px] font-bold bg-muted-foreground/10 text-muted-foreground">
                        {getDisplayNameInitials(currentUserName || "You")}
                      </AvatarFallback>
                    </Avatar>

                    {/* User Name */}
                    <div className="flex items-center gap-1 min-w-0 flex-1">
                      <span
                        dir="ltr"
                        title={formatTwoPartDisplayName(currentUserName, "You")}
                        className="text-[13px] sm:text-sm font-bold text-amber-500 dark:text-amber-400 font-outfit truncate"
                      >
                        {formatTwoPartDisplayName(currentUserName, "You")}
                      </span>
                      <span className="shrink-0 text-[11px] sm:text-xs font-bold text-amber-500 dark:text-amber-400 whitespace-nowrap">
                        ({t("leaderboard.you")})
                      </span>
                    </div>
                  </div>

                  {/* User XP */}
                  <div className="flex items-baseline gap-1 font-outfit shrink-0 whitespace-nowrap ms-2 sm:ms-3 rounded-full bg-amber-500/10 px-2 sm:px-2.5 py-1">
                    <span className="text-sm font-extrabold text-foreground tabular-nums">
                      {userStreak}
                    </span>
                    <span className="text-[10px] font-bold text-amber-500 dark:text-amber-400">
                      {t("leaderboard.days")}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
