// @vitest-environment happy-dom
import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { LeaderboardCard } from "@/components/shared/leaderboard-card";

vi.mock("@/components/shared/language-context", () => ({
  useLanguage: () => ({
    t: (key: string) => {
      const dict: Record<string, string> = {
        "leaderboard.title": "Competitive Leaderboard",
        "leaderboard.currentStreak": "This Week",
        "leaderboard.bestStreak": "All-Time",
        "leaderboard.days": "XP",
        "leaderboard.you": "You",
        "leaderboard.noData": "No leaderboard data yet.",
      };
      return dict[key] ?? key;
    },
    isRTL: false,
  }),
}));

describe("LeaderboardCard", () => {
  it("renders full 2-word names and keeps (You) badge separate and shrink-0 in top 5", () => {
    render(
      <LeaderboardCard
        currentUserId="u2"
        currentUserName="Amr Mahran"
        data={{
          currentStreak: {
            top: [
              { id: "u1", name: "Ahmed Mohamed Ali", image: null, streak: 120 },
              { id: "u2", name: "Amr Mahran", image: null, streak: 95 },
            ],
            currentUserRank: 2,
            currentUserStreak: 95,
          },
          bestStreak: {
            top: [],
            currentUserRank: null,
            currentUserStreak: 0,
          },
        }}
      />
    );

    const otherName = screen.getByText("Ahmed Mohamed");
    expect(otherName).toBeTruthy();
    expect(otherName.className).toContain("truncate");

    const ownName = screen.getByText("Amr Mahran");
    expect(ownName).toBeTruthy();
    expect(ownName.className).toContain("truncate");

    const youBadge = screen.getByText("(You)");
    expect(youBadge).toBeTruthy();
    expect(youBadge.className).toContain("shrink-0");
    expect(ownName.contains(youBadge)).toBe(false);
  });

  it("renders full 2-word name and separate shrink-0 (You) badge in the bottom rank row", () => {
    render(
      <LeaderboardCard
        currentUserId="u9"
        currentUserName="Abdel_Rahman Ali"
        data={{
          currentStreak: {
            top: [
              { id: "u1", name: "Sara Khaled", image: null, streak: 200 },
            ],
            currentUserRank: 9,
            currentUserStreak: 42,
          },
          bestStreak: {
            top: [],
            currentUserRank: null,
            currentUserStreak: 0,
          },
        }}
      />
    );

    const ownName = screen.getByText("Abdel_Rahman Ali");
    expect(ownName).toBeTruthy();
    expect(ownName.className).toContain("truncate");

    const youBadge = screen.getByText("(You)");
    expect(youBadge.className).toContain("shrink-0");
    expect(ownName.contains(youBadge)).toBe(false);
    expect(screen.getByText("#9")).toBeTruthy();
  });
});
