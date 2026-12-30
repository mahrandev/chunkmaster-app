"use client";

import { useEffect } from "react";
import { useTheme } from "next-themes";
import { DARK_THEME_COLOR, LIGHT_THEME_COLOR } from "@/lib/theme-color";

export { DARK_THEME_COLOR, LIGHT_THEME_COLOR };

/**
 * Checks whether `<meta name="theme-color">` is present as a single tag with the
 * expected theme color and no `media` attribute that could override it.
 */
function isThemeColorSynced(isDark: boolean, doc: Document): boolean {
  const expectedColor = isDark ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
  const metas = doc.querySelectorAll('meta[name="theme-color"]');
  return (
    metas.length === 1 &&
    metas[0].getAttribute("content") === expectedColor &&
    !metas[0].hasAttribute("media")
  );
}

/**
 * Updates `<meta name="theme-color">` and root `colorScheme` to match the active
 * light or dark theme, removing any duplicate `theme-color` tags so Chromium
 * always picks up live theme transitions in installed PWAs.
 */
export function applyThemeColorMeta(
  isDark: boolean,
  doc: Document = document
): void {
  const color = isDark ? DARK_THEME_COLOR : LIGHT_THEME_COLOR;
  const existing = Array.from(
    doc.querySelectorAll('meta[name="theme-color"]')
  ) as HTMLMetaElement[];

  if (existing.length > 0) {
    const primary = existing[0];
    if (primary.hasAttribute("media")) {
      primary.removeAttribute("media");
    }
    if (primary.getAttribute("content") !== color) {
      primary.setAttribute("content", color);
    }
    for (let i = 1; i < existing.length; i += 1) {
      existing[i].remove();
    }
  } else if (doc.head) {
    const meta = doc.createElement("meta");
    meta.setAttribute("name", "theme-color");
    meta.setAttribute("content", color);
    doc.head.appendChild(meta);
  }

  const nextScheme = isDark ? "dark" : "light";
  if (doc.documentElement && doc.documentElement.style.colorScheme !== nextScheme) {
    doc.documentElement.style.colorScheme = nextScheme;
  }
}

export function ThemeColorSync() {
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    if (!resolvedTheme) return;
    const isDark = resolvedTheme === "dark";
    applyThemeColorMeta(isDark);

    if (typeof MutationObserver === "undefined" || !document.head) return;

    const observer = new MutationObserver(() => {
      if (!isThemeColorSynced(isDark, document)) {
        applyThemeColorMeta(isDark);
      }
    });

    observer.observe(document.head, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["content", "name", "media"],
    });

    return () => observer.disconnect();
  }, [resolvedTheme]);

  return null;
}
