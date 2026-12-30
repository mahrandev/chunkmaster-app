// @vitest-environment happy-dom
import React from "react";
import { render, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SmartSessionProvider } from "@/components/shared/smart-session-provider";
import { useSession } from "next-auth/react";

const route = vi.hoisted(() => ({ path: "/start" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.path }));

function Status() {
  return <span>{useSession().status}</span>;
}

it("defers authentication on /start without marking a returning member as a guest", async () => {
  localStorage.clear();
  const fetchSession = vi.fn<(url: string) => Promise<Response>>(async () => Response.json({
    user: { id: "existing" }, expires: "2099-01-01T00:00:00Z",
  }));
  vi.stubGlobal("fetch", fetchSession);
  const element = () => <SmartSessionProvider><Status /></SmartSessionProvider>;
  const view = render(element());
  const otherTab = new BroadcastChannel("next-auth");
  otherTab.postMessage({ event: "session" });
  await new Promise(resolve => setTimeout(resolve, 20));
  otherTab.close();
  expect(fetchSession).not.toHaveBeenCalled();
  expect(localStorage.getItem("cm_known_guest_ts")).toBeNull();
  route.path = "/tests";
  view.rerender(element());
  await waitFor(() => expect(view.getByText("authenticated")).toBeTruthy());
  expect(fetchSession.mock.calls[0][0]).toContain("/api/auth/session");
  view.unmount();
});
