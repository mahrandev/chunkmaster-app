// @vitest-environment happy-dom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DARK_THEME_COLOR,
  LIGHT_THEME_COLOR,
  ThemeColorSync,
  applyThemeColorMeta,
} from "@/components/shared/theme-color-sync";
import { THEME_COLOR_PREPAINT_SCRIPT } from "@/lib/theme-color";

let mockResolvedTheme: string | undefined = "light";

vi.mock("next-themes", () => ({
  useTheme: () => ({
    resolvedTheme: mockResolvedTheme,
  }),
}));

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe("ThemeColorSync, applyThemeColorMeta & THEME_COLOR_PREPAINT_SCRIPT", () => {
  beforeEach(() => {
    mockResolvedTheme = "light";
    document.head.innerHTML = "";
    document.documentElement.style.colorScheme = "";
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("updates existing theme-color meta tag in place, strips media, deduplicates duplicates, and sets colorScheme", () => {
    const first = document.createElement("meta");
    first.setAttribute("name", "theme-color");
    first.setAttribute("content", "#ffffff");
    first.setAttribute("media", "(prefers-color-scheme: light)");
    const dup = document.createElement("meta");
    dup.setAttribute("name", "theme-color");
    dup.setAttribute("content", "#123456");
    document.head.append(first, dup);

    applyThemeColorMeta(true);

    const metas = document.querySelectorAll('meta[name="theme-color"]');
    expect(metas).toHaveLength(1);
    expect(metas[0].getAttribute("content")).toBe(DARK_THEME_COLOR);
    expect(metas[0].hasAttribute("media")).toBe(false);
    expect(document.documentElement.style.colorScheme).toBe("dark");

    applyThemeColorMeta(false);

    expect(metas[0].getAttribute("content")).toBe(LIGHT_THEME_COLOR);
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("creates theme-color meta tag when none exist", () => {
    applyThemeColorMeta(true);

    const meta = document.querySelector('meta[name="theme-color"]');
    expect(meta).not.toBeNull();
    expect(meta?.getAttribute("content")).toBe(DARK_THEME_COLOR);
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("reacts to useTheme().resolvedTheme changes via <ThemeColorSync />", () => {
    const meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    meta.setAttribute("content", LIGHT_THEME_COLOR);
    document.head.appendChild(meta);

    mockResolvedTheme = "dark";
    const { rerender } = render(<ThemeColorSync />);
    expect(meta.getAttribute("content")).toBe(DARK_THEME_COLOR);
    expect(document.documentElement.style.colorScheme).toBe("dark");

    mockResolvedTheme = "light";
    rerender(<ThemeColorSync />);
    expect(meta.getAttribute("content")).toBe(LIGHT_THEME_COLOR);
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("persists dark theme-color via MutationObserver across head remounts, duplicates, and deletions, and disconnects on unmount", async () => {
    mockResolvedTheme = "dark";
    const { unmount } = render(<ThemeColorSync />);

    let metas = document.querySelectorAll('meta[name="theme-color"]');
    expect(metas).toHaveLength(1);
    expect(metas[0].getAttribute("content")).toBe(DARK_THEME_COLOR);

    // 1. Simulate Next.js <Head> remount on client navigation replacing meta with #ffffff
    metas[0].remove();
    const remounted = document.createElement("meta");
    remounted.setAttribute("name", "theme-color");
    remounted.setAttribute("content", LIGHT_THEME_COLOR);
    document.head.appendChild(remounted);

    await flushMicrotasks();

    metas = document.querySelectorAll('meta[name="theme-color"]');
    expect(metas).toHaveLength(1);
    expect(metas[0].getAttribute("content")).toBe(DARK_THEME_COLOR);

    // 2. Simulate appending a duplicate #ffffff meta tag
    const duplicate = document.createElement("meta");
    duplicate.setAttribute("name", "theme-color");
    duplicate.setAttribute("content", LIGHT_THEME_COLOR);
    document.head.appendChild(duplicate);

    await flushMicrotasks();

    metas = document.querySelectorAll('meta[name="theme-color"]');
    expect(metas).toHaveLength(1);
    expect(metas[0].getAttribute("content")).toBe(DARK_THEME_COLOR);

    // 3. Simulate deleting <meta name="theme-color"> outright
    metas[0].remove();

    await flushMicrotasks();

    metas = document.querySelectorAll('meta[name="theme-color"]');
    expect(metas).toHaveLength(1);
    expect(metas[0].getAttribute("content")).toBe(DARK_THEME_COLOR);

    // 4. Verify unmount disconnects the observer
    unmount();
    metas[0].setAttribute("content", LIGHT_THEME_COLOR);

    await flushMicrotasks();

    expect(metas[0].getAttribute("content")).toBe(LIGHT_THEME_COLOR);
  });

  it("provides a valid server-safe THEME_COLOR_PREPAINT_SCRIPT that executes cleanly for dark, light, and unset theme", () => {
    expect(THEME_COLOR_PREPAINT_SCRIPT).toContain(DARK_THEME_COLOR);
    expect(THEME_COLOR_PREPAINT_SCRIPT).toContain(LIGHT_THEME_COLOR);
    expect(THEME_COLOR_PREPAINT_SCRIPT).not.toContain("Attempted to call");

    const runScript = new Function(THEME_COLOR_PREPAINT_SCRIPT);

    // Dark mode stored
    localStorage.setItem("theme", "dark");
    runScript();
    let meta = document.querySelector('meta[name="theme-color"]');
    expect(meta?.getAttribute("content")).toBe(DARK_THEME_COLOR);
    expect(document.documentElement.style.colorScheme).toBe("dark");

    // Light mode stored
    localStorage.setItem("theme", "light");
    runScript();
    meta = document.querySelector('meta[name="theme-color"]');
    expect(meta?.getAttribute("content")).toBe(LIGHT_THEME_COLOR);
    expect(document.documentElement.style.colorScheme).toBe("light");

    // Unset theme falls back to light
    document.head.innerHTML = "";
    document.documentElement.style.colorScheme = "";
    localStorage.removeItem("theme");
    runScript();
    meta = document.querySelector('meta[name="theme-color"]');
    expect(meta?.getAttribute("content")).toBe(LIGHT_THEME_COLOR);
    expect(document.documentElement.style.colorScheme).toBe("light");
  });
});
