import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Window } from "happy-dom";
import { useIsMobile } from "@/hooks/use-mobile";

const originalWindow = globalThis.window;
const originalDocument = globalThis.document;
const originalHTMLElement = globalThis.HTMLElement;

function ResponsiveProbe() {
  const isMobile = useIsMobile();

  return isMobile ? (
    <aside data-testid="mobile-sidebar">mobile</aside>
  ) : (
    <main data-testid="desktop-shell">desktop</main>
  );
}

function installMobileDom(width: number) {
  const testWindow = new Window({ url: "http://localhost" });
  const testDocument = testWindow.document;

  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: testWindow,
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: testDocument,
  });
  Object.defineProperty(globalThis, "HTMLElement", {
    configurable: true,
    value: testWindow.HTMLElement,
  });

  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width,
  });

  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: width <= 767,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));

  return testDocument;
}

describe("useIsMobile", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: originalWindow,
    });
    Object.defineProperty(globalThis, "document", {
      configurable: true,
      value: originalDocument,
    });
    Object.defineProperty(globalThis, "HTMLElement", {
      configurable: true,
      value: originalHTMLElement,
    });
  });

  it("keeps the first client render compatible with server markup on mobile", async () => {
    const serverHtml = renderToString(<ResponsiveProbe />);
    expect(serverHtml).toContain("desktop-shell");

    const testDocument = installMobileDom(390);
    const container = testDocument.createElement("div");
    container.innerHTML = serverHtml;
    testDocument.body.appendChild(container);

    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    await act(async () => {
      hydrateRoot(container as unknown as Element, <ResponsiveProbe />);
    });

    expect(
      consoleError.mock.calls.some((call) =>
        call.some((arg) => String(arg).includes("Hydration failed"))
      )
    ).toBe(false);
    expect(container.innerHTML).toContain("mobile-sidebar");
  });
});
