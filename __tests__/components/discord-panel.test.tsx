// @vitest-environment happy-dom
import { fireEvent, render, screen } from "@testing-library/react";
import { SessionProvider } from "next-auth/react";
import { expect, it, vi } from "vitest";
import { DiscordPanel } from "@/components/discord/panel";
import { LanguageProvider } from "@/components/shared/language-context";

function openPanel(guest: boolean, language: "en" | "ar", invite: string | null = "https://discord.gg/test") {
  localStorage.setItem("chunkmaster_language", language);
  render(
    <SessionProvider session={null}>
      <LanguageProvider defaultLocale={language}>
        <DiscordPanel guest={guest} drain={false} invite={invite} />
      </LanguageProvider>
    </SessionProvider>
  );
}

it("shows a disposable identity preview with no invitation or link control", async () => {
  vi.stubGlobal("fetch", async (url: string) => url.endsWith("/status") ? Response.json({
    kind: "preview", username: "learner", level: "A2", confirmation: "current",
  }) : Response.json({ kind: "empty" }));
  openPanel(false, "en", null);
  expect(await screen.findByText("@learner")).toBeTruthy();
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.queryByText("Confirm link")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Clear preview" }));
  expect(await screen.findByText("Test Discord identity")).toBeTruthy();
  expect(screen.queryByText("@learner")).toBeNull();
});

it("offers the invitation to Arabic guests without requesting private data", () => {
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  openPanel(true, "ar");
  expect(screen.getByRole("link", { name: "افتح السيرفر" }).getAttribute("href")).toBe("https://discord.gg/test");
  expect(screen.queryByRole("button")).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});

it("requires confirmation and warns if role removal fails", async () => {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/status")) return Response.json({
      kind: "preview", username: "learner", level: "A1", confirmation: "current",
    });
    if (url.endsWith("/confirm") && new Headers(init.headers).get("x-discord-confirmation") === "current") {
      return Response.json({ kind: "linked", status: "synced", level: "A1" });
    }
    if (url.endsWith("/unlink")) return Response.json({ kind: "linked", removing: true, status: "retry" });
    throw new Error("Unexpected request");
  });
  openPanel(false, "en");
  expect(await screen.findByText("@learner")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Confirm link" }));
  fireEvent.click(await screen.findByRole("button", { name: "Unlink" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm unlink" }));
  expect(await screen.findByText(/Voice access may still work/)).toBeTruthy();
  expect(screen.queryByText("Link Discord")).toBeNull();
});
