// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomeSeoHub } from "@/components/shared/home-seo-hub";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    href: string | { pathname?: string };
    children?: ReactNode;
  }) => (
    <a href={typeof href === "string" ? href : (href?.pathname ?? "#")} {...props}>
      {children}
    </a>
  ),
}));

const PURPLE_CLASS_REGEX = /\b(indigo|violet|purple|fuchsia)-\d+/;
const ARABIC_SCRIPT_REGEX = /[\u0600-\u06FF]/;

interface FaqJsonLdItem {
  "@type"?: string;
  name?: string;
  acceptedAnswer?: {
    "@type"?: string;
    text?: string;
  };
}

interface FaqJsonLd {
  "@type": string;
  inLanguage?: string;
  mainEntity: FaqJsonLdItem[];
}

function getLinks(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll("a"))
    .map((anchor) => anchor.getAttribute("href"))
    .filter((href): href is string => typeof href === "string");
}

function parseFaqJsonLd(container: HTMLElement): FaqJsonLd {
  const script = container.querySelector('script[type="application/ld+json"]');
  expect(script).not.toBeNull();
  const raw = script?.textContent ?? "";
  expect(raw.trim().length).toBeGreaterThan(0);
  const parsed = JSON.parse(raw) as FaqJsonLd;
  return parsed;
}

describe("HomeSeoHub", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("remains a pure Server Component and preserves serializeJsonLd(faqJsonLd)", () => {
    const source = readFileSync(
      join(process.cwd(), "src", "components", "shared", "home-seo-hub.tsx"),
      "utf8"
    );

    expect(source).not.toContain('"use client"');
    expect(source).not.toContain("'use client'");
    expect(source).toContain("serializeJsonLd(faqJsonLd)");
  });

  it("defaults to guest English LTR mode with FAQPage JSON-LD when called with no props", () => {
    const { container } = render(<HomeSeoHub />);
    const footer = container.querySelector("footer");

    expect(footer).not.toBeNull();
    expect(footer?.getAttribute("dir")).toBe("ltr");
    expect(footer?.getAttribute("lang")).toBe("en");
    expect(container.innerHTML).not.toMatch(PURPLE_CLASS_REGEX);

    const headings = Array.from(footer?.querySelectorAll("h2") ?? []);
    expect(headings).toHaveLength(4);
    for (const heading of headings) {
      expect(heading.textContent ?? "").not.toMatch(ARABIC_SCRIPT_REGEX);
    }
    expect(footer?.textContent ?? "").not.toMatch(ARABIC_SCRIPT_REGEX);

    const details = footer?.querySelector("details");
    expect(details).not.toBeNull();
    expect(details?.hasAttribute("open")).toBe(false);

    const faqJsonLd = parseFaqJsonLd(container);
    expect(faqJsonLd["@type"]).toBe("FAQPage");
    expect(faqJsonLd.inLanguage).toBe("en");
    expect(Array.isArray(faqJsonLd.mainEntity)).toBe(true);
    expect(faqJsonLd.mainEntity.length).toBeGreaterThan(0);
  });

  it("renders a quiet compact footer for authenticated Arabic sessions without SEO directory/FAQ clutter", () => {
    const { container } = render(<HomeSeoHub variant="authenticated" locale="ar" />);
    const footer = container.querySelector("footer");

    expect(footer).not.toBeNull();
    expect(footer?.getAttribute("dir")).toBe("rtl");
    expect(footer?.getAttribute("lang")).toBe("ar");

    const hrefs = getLinks(container);
    expect(hrefs).toHaveLength(4);
    expect(hrefs).toEqual(
      expect.arrayContaining(["/", "/dictionary", "/whats-new", "/settings"])
    );

    expect(container.querySelector("details")).toBeNull();
    expect(container.querySelector('script[type="application/ld+json"]')).toBeNull();
    expect(hrefs).not.toContain("/dictionary/levels/a1");
    expect(hrefs.some((href) => href.startsWith("/dictionary/topics/"))).toBe(false);
    expect(container.innerHTML).not.toMatch(PURPLE_CLASS_REGEX);
  });

  it("renders a quiet compact footer for authenticated English sessions with LTR attributes and zero SEO/Arabic clutter", () => {
    const { container } = render(<HomeSeoHub variant="authenticated" locale="en" />);
    const footer = container.querySelector("footer");

    expect(footer).not.toBeNull();
    expect(footer?.getAttribute("dir")).toBe("ltr");
    expect(footer?.getAttribute("lang")).toBe("en");

    const hrefs = getLinks(container);
    expect(hrefs).toHaveLength(4);
    expect(hrefs).toEqual(["/", "/dictionary", "/whats-new", "/settings"]);

    expect(container.querySelector("details")).toBeNull();
    expect(container.querySelector('script[type="application/ld+json"]')).toBeNull();
    expect(container.innerHTML).not.toMatch(PURPLE_CLASS_REGEX);
    expect(footer?.textContent ?? "").not.toMatch(ARABIC_SCRIPT_REGEX);
  });

  it("renders a clean Arabic guest footer with 4 localized columns, closed FAQ drawer, FAQPage JSON-LD, zero indigo utilities, and no leaked English copy/posts", () => {
    const { container } = render(<HomeSeoHub variant="guest" locale="ar" />);
    const footer = container.querySelector("footer");

    expect(footer).not.toBeNull();
    expect(footer?.getAttribute("dir")).toBe("rtl");
    expect(footer?.getAttribute("lang")).toBe("ar");
    expect(container.innerHTML).not.toMatch(PURPLE_CLASS_REGEX);

    const headings = Array.from(footer?.querySelectorAll("h2") ?? []);
    expect(headings).toHaveLength(4);
    for (const heading of headings) {
      expect(heading.textContent ?? "").toMatch(ARABIC_SCRIPT_REGEX);
    }

    const hrefs = getLinks(container);
    expect(hrefs).toContain("/dictionary");
    expect(hrefs).toContain("/listening");
    expect(hrefs).toContain("/vocabulary");
    expect(hrefs.some((href) => href.startsWith("/dictionary/topics/"))).toBe(true);
    expect(hrefs).toContain("/reading");
    expect(hrefs).toContain("/blog");
    expect(hrefs).toContain("/about");
    expect(hrefs).toContain("/contact");
    expect(hrefs).toContain("/privacy");
    expect(hrefs).toContain("/terms");
    expect(hrefs).not.toContain("/blog/fsrs-vs-sm2-spaced-repetition");

    const blogPostAnchors = Array.from(
      footer?.querySelectorAll('a[href^="/blog/"]') ?? []
    );
    expect(blogPostAnchors.length).toBeGreaterThan(0);
    for (const anchor of blogPostAnchors) {
      expect(anchor.textContent ?? "").toMatch(ARABIC_SCRIPT_REGEX);
    }

    const details = footer?.querySelector("details");
    expect(details).not.toBeNull();
    expect(details?.hasAttribute("open")).toBe(false);

    const faqJsonLd = parseFaqJsonLd(container);
    expect(faqJsonLd["@type"]).toBe("FAQPage");
    expect(faqJsonLd.inLanguage).toBe("ar");
    expect(Array.isArray(faqJsonLd.mainEntity)).toBe(true);
    expect(faqJsonLd.mainEntity.length).toBeGreaterThan(0);
    for (const entity of faqJsonLd.mainEntity) {
      expect(entity.name ?? "").toMatch(ARABIC_SCRIPT_REGEX);
    }

    const footerText = footer?.textContent ?? "";
    expect(footerText).not.toContain(
      "English vocabulary and lexical-chunk learning platform"
    );
    expect(footerText).not.toContain("FSRS Spaced Repetition · Gemini Neural TTS");
  });

  it("renders a clean English guest footer with LTR attributes, 4 English columns, closed FAQ drawer, FAQPage JSON-LD, zero indigo utilities, and zero Arabic characters", () => {
    const { container } = render(<HomeSeoHub variant="guest" locale="en" />);
    const footer = container.querySelector("footer");

    expect(footer).not.toBeNull();
    expect(footer?.getAttribute("dir")).toBe("ltr");
    expect(footer?.getAttribute("lang")).toBe("en");
    expect(container.innerHTML).not.toMatch(PURPLE_CLASS_REGEX);

    const headings = Array.from(footer?.querySelectorAll("h2") ?? []).map(
      (h) => h.textContent?.trim() ?? ""
    );
    expect(headings).toHaveLength(4);
    expect(headings).toEqual([
      "Dictionary & Levels",
      "Specialized Tracks",
      "Stories & Reading",
      "Guides & Resources",
    ]);

    const hrefs = getLinks(container);
    expect(hrefs).toContain("/dictionary");
    expect(hrefs).toContain("/listening");
    expect(hrefs).toContain("/vocabulary");
    expect(hrefs.some((href) => href.startsWith("/dictionary/topics/"))).toBe(true);
    expect(hrefs).toContain("/reading");
    expect(hrefs).toContain("/blog");
    expect(hrefs).toContain("/about");
    expect(hrefs).toContain("/contact");
    expect(hrefs).toContain("/privacy");
    expect(hrefs).toContain("/terms");

    const details = footer?.querySelector("details");
    expect(details).not.toBeNull();
    expect(details?.hasAttribute("open")).toBe(false);

    const faqJsonLd = parseFaqJsonLd(container);
    expect(faqJsonLd["@type"]).toBe("FAQPage");
    expect(faqJsonLd.inLanguage).toBe("en");
    expect(Array.isArray(faqJsonLd.mainEntity)).toBe(true);
    expect(faqJsonLd.mainEntity.length).toBeGreaterThan(0);
    for (const entity of faqJsonLd.mainEntity) {
      expect(entity.name ?? "").not.toMatch(ARABIC_SCRIPT_REGEX);
    }

    expect(footer?.textContent ?? "").not.toMatch(ARABIC_SCRIPT_REGEX);
  });
});
