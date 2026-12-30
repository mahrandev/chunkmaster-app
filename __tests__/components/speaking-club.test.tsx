// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/components/shared/language-context";
import { SpeakingClub } from "@/components/discord/speaking-club";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({ status: "authenticated", data: { user: { id: "user-1" } } }),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

function renderClub(language: "ar" | "en", clubPayload: object) {
  localStorage.setItem("chunkmaster_language", language);
  vi.stubGlobal("fetch", async (url: string) => {
    if (String(url).startsWith("/api/discord/club")) {
      return Response.json(clubPayload);
    }
    if (url === "/api/cards/check") {
      return Response.json({ saved: {} });
    }
    throw new Error("Unexpected request: " + url);
  });

  render(
    <LanguageProvider defaultLocale={language}>
      <SpeakingClub />
    </LanguageProvider>
  );
}

it("shows Link Discord when user has no DiscordLink", async () => {
  renderClub("ar", { member: null, linkStatus: null, completedTopics: {} });
  const link = await screen.findByRole("link", { name: "اربط حساب Discord" });
  expect(link.getAttribute("href")).toBe("/settings#discord");

  cleanup();
  renderClub("en", { member: null, linkStatus: null, completedTopics: {} });
  const enLink = await screen.findByRole("link", { name: "Link Discord" });
  expect(enLink.getAttribute("href")).toBe("/settings#discord");
});

it("shows review status instead of Link Discord when account is already linked", async () => {
  renderClub("ar", { member: null, linkStatus: "review", completedTopics: {} });
  const reviewLink = await screen.findByRole("link", { name: "مراجعة ربط Discord" });
  expect(reviewLink.getAttribute("href")).toBe("/settings#discord");
  expect(screen.queryByRole("link", { name: "اربط حساب Discord" })).toBeNull();
  expect(screen.getByText("حسابك مربوط بالفعل، لكن مزامنة الرتب متوقفة للمراجعة في الإعدادات.")).toBeTruthy();
});

it("shows Open Discord and synced level for synced members", async () => {
  renderClub("ar", {
    member: { level: "B2", days: 2 },
    room: "https://discord.com/channels/1/2",
    completedTopics: {},
  });
  const openLink = await screen.findByRole("link", { name: "افتح روم المحادثة" });
  expect(openLink.getAttribute("href")).toBe("https://discord.com/channels/1/2");
  expect(screen.getByText("B2 · 2 أيام معتمدة · 10 XP")).toBeTruthy();
});

it("unlocks all 30 lessons with preview indicator for staff while keeping Up next visible and hiding Link Discord when disabled", async () => {
  renderClub("en", {
    discordEnabled: false,
    isStaff: true,
    member: null,
    linkStatus: null,
    completedTopics: {},
  });

  expect(
    await screen.findByText("Staff access: all 30 lessons unlocked for prep & review.")
  ).toBeTruthy();
  expect(screen.queryByRole("link", { name: "Link Discord" })).toBeNull();
  expect(screen.getAllByText("Up next").length).toBeGreaterThan(0);
  expect(screen.getAllByText("Preview · locked").length).toBeGreaterThan(0);
});
