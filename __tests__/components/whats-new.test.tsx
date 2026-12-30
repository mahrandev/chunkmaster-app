// @vitest-environment happy-dom
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import enJson from "@/locales/en.json";
import arJson from "@/locales/ar.json";
import { dailyReleaseSummaries, siteUpdates } from "@/data/updates";
import { WhatsNewClient } from "@/app/(app)/whats-new/whats-new-client";

const mockMarkUpdateAsSeen = vi.fn();
let mockLocale: "en" | "ar" = "en";
let mockIsRTL = false;

function lookupNestedKey(obj: unknown, key: string): string | null {
  const parts = key.split(".");
  let current: unknown = obj;
  for (const part of parts) {
    if (
      current &&
      typeof current === "object" &&
      part in (current as Record<string, unknown>)
    ) {
      current = (current as Record<string, unknown>)[part];
    } else {
      return null;
    }
  }
  return typeof current === "string" ? current : null;
}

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

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: mockLocale,
    setLocale: vi.fn(),
    t: (key: string) =>
      lookupNestedKey(mockLocale === "ar" ? arJson : enJson, key) ?? key,
    isRTL: mockIsRTL,
    isPending: false,
  }),
}));

vi.mock("@/components/shared/help-preferences", () => ({
  markUpdateAsSeen: (...args: unknown[]) => mockMarkUpdateAsSeen(...args),
}));

function compareSemver(a: string, b: string): number {
  const [aMaj, aMin, aPatch] = a.split(".").map(Number);
  const [bMaj, bMin, bPatch] = b.split(".").map(Number);
  if (aMaj !== bMaj) return aMaj - bMaj;
  if (aMin !== bMin) return aMin - bMin;
  return aPatch - bPatch;
}

describe("WhatsNew Data & Redesigned Consolidated Component", () => {
  beforeEach(() => {
    mockLocale = "en";
    mockIsRTL = false;
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it("enforces strictly descending semver and non-empty matched EN/AR sections", () => {
    expect(siteUpdates).toHaveLength(76);
    expect(siteUpdates[0].version).toBe("2.26.21");

    const seenVersions = new Set<string>();
    for (let i = 0; i < siteUpdates.length; i += 1) {
      const item = siteUpdates[i];
      expect(item.version).toMatch(/^\d+\.\d+\.\d+$/);
      expect(seenVersions.has(item.version)).toBe(false);
      seenVersions.add(item.version);

      if (i > 0) {
        expect(
          compareSemver(siteUpdates[i - 1].version, item.version)
        ).toBeGreaterThan(0);
      }

      const activeSections = [
        item.sections.features,
        item.sections.improvements,
        item.sections.fixes,
      ].filter((section): section is NonNullable<typeof section> =>
        Boolean(section)
      );

      expect(activeSections.length).toBeGreaterThanOrEqual(1);

      for (const section of activeSections) {
        expect(section.en.length).toBeGreaterThan(0);
        expect(section.en.length).toBe(section.ar.length);
        for (const text of [...section.en, ...section.ar]) {
          expect(text.trim().length).toBeGreaterThan(0);
        }
      }
    }
  });

  const changelog = join(process.cwd(), "WHATS_NEW.md");
  it.runIf(existsSync(changelog))("matches the private changelog when available", () => {
    const markdown = readFileSync(changelog, "utf8");
    const mdVersions = Array.from(
      markdown.matchAll(/^## \[v(\d+\.\d+\.\d+)\]/gm)
    ).map((m) => m[1]);

    expect(mdVersions).toEqual(siteUpdates.map((item) => item.version));
    expect(markdown).toContain("### ✨ New Features");
    expect(markdown).toContain("### ⚡ Improvements");
    expect(markdown).toContain("### 🛠️ Bug Fixes");
    expect(markdown).toContain("#### ✨ ميزات جديدة");
    expect(markdown).toContain("#### ⚡ تحسينات");
    expect(markdown).toContain("#### 🛠️ إصلاحات");
  });

  it("consolidates same-day releases into unique daily cards with merged category counts", async () => {
    const { container } = render(<WhatsNewClient />);

    await waitFor(() => {
      expect(screen.getByText(/Latest Version:/i)).toBeDefined();
    });

    expect(mockMarkUpdateAsSeen).toHaveBeenCalledWith("2.32.0");

    const cards = Array.from(
      container.querySelectorAll<HTMLElement>('[data-testid="release-card"]')
    );
    expect(cards).toHaveLength(33);
    expect(cards.map((c) => c.getAttribute("data-version"))).toEqual(
      Array.from({ length: 33 }, (_, idx) => `2.${32 - idx}.0`)
    );

    const dates = cards.map((card) => card.getAttribute("data-date"));
    expect(new Set(dates).size).toBe(33);

    // 2026-12-08 merges v2.20.2 + v2.20.1 -> sequential v2.17.0 with (1) Features, (4) Improvements, (1) Fixes
    const dec08 = container.querySelector<HTMLElement>(
      '[data-date="2026-12-08"]'
    );
    expect(dec08).not.toBeNull();
    expect(dec08!.getAttribute("data-version")).toBe("2.17.0");
    expect(dec08!.getAttribute("data-versions")).toBe("2.20.2,2.20.1");
    expect(dec08!.textContent).not.toContain("v2.20.1 – v2.20.2");
    expect(
      dec08!.querySelector('[data-section-key="features"]')?.textContent
    ).toContain("(1)");
    expect(
      dec08!.querySelector('[data-section-key="improvements"]')?.textContent
    ).toContain("(4)");
    expect(
      dec08!.querySelector('[data-section-key="fixes"]')?.textContent
    ).toContain("(1)");

    // 2026-12-05 merges v2.18.1 + v2.18.0 -> (2) Features, (3) Improvements, (2) Fixes
    const dec05 = container.querySelector<HTMLElement>(
      '[data-date="2026-12-05"]'
    );
    expect(dec05).not.toBeNull();
    expect(dec05!.getAttribute("data-versions")).toBe("2.18.1,2.18.0");
    expect(
      dec05!.querySelector('[data-section-key="features"]')?.textContent
    ).toContain("(2)");
    expect(
      dec05!.querySelector('[data-section-key="improvements"]')?.textContent
    ).toContain("(3)");
    expect(
      dec05!.querySelector('[data-section-key="fixes"]')?.textContent
    ).toContain("(2)");

    // 2026-11-24 merges 4 versions -> (8) Features, (5) Improvements, no Fixes section
    const nov24 = container.querySelector<HTMLElement>(
      '[data-date="2026-11-24"]'
    );
    expect(nov24).not.toBeNull();
    expect(nov24!.getAttribute("data-versions")).toBe(
      "2.13.0,2.12.0,2.11.0,2.10.0"
    );
    expect(
      nov24!.querySelector('[data-section-key="features"]')?.textContent
    ).toContain("(8)");
    expect(
      nov24!.querySelector('[data-section-key="improvements"]')?.textContent
    ).toContain("(5)");
    expect(nov24!.querySelector('[data-section-key="fixes"]')).toBeNull();
  });

  it("keeps accordions collapsed by default and toggles individual sections and Expand all / Collapse all", () => {
    const { container } = render(<WhatsNewClient />);

    const dec08 = container.querySelector<HTMLElement>(
      '[data-date="2026-12-08"]'
    )!;
    const dec08FeaturesTrigger = within(
      dec08.querySelector<HTMLElement>('[data-section-key="features"]')!
    ).getByRole("button");

    expect(dec08FeaturesTrigger.getAttribute("aria-expanded")).toBe("false");
    expect(container.textContent).not.toContain("Instant Header Language Switcher:");

    // Open individual section
    fireEvent.click(dec08FeaturesTrigger);
    expect(dec08FeaturesTrigger.getAttribute("aria-expanded")).toBe("true");
    expect(container.textContent).toContain("Instant Header Language Switcher:");

    // Collapse it back
    fireEvent.click(dec08FeaturesTrigger);
    expect(dec08FeaturesTrigger.getAttribute("aria-expanded")).toBe("false");
    expect(container.textContent).not.toContain("Instant Header Language Switcher:");

    // Expand all
    const toggleAllBtn = screen.getByTestId("whats-new-toggle-all");
    expect(toggleAllBtn.getAttribute("aria-pressed")).toBe("false");
    expect(toggleAllBtn.textContent).toContain("Expand all");

    fireEvent.click(toggleAllBtn);
    expect(toggleAllBtn.getAttribute("aria-pressed")).toBe("true");
    expect(toggleAllBtn.textContent).toContain("Collapse all");
    expect(dec08FeaturesTrigger.getAttribute("aria-expanded")).toBe("true");
    expect(container.textContent).toContain("Instant Header Language Switcher:");
    expect(container.textContent).toContain("8 New A1 Books (6 chapters each):");

    // Collapse all
    fireEvent.click(toggleAllBtn);
    expect(toggleAllBtn.getAttribute("aria-pressed")).toBe("false");
    expect(toggleAllBtn.textContent).toContain("Expand all");
    expect(dec08FeaturesTrigger.getAttribute("aria-expanded")).toBe("false");
    expect(container.textContent).not.toContain("Instant Header Language Switcher:");
  });

  it("renders the desktop version sidebar with daily versions and updates active state on click", () => {
    render(<WhatsNewClient />);

    const sidebar = screen.getByTestId("version-sidebar");
    const navButtons = within(sidebar).getAllByRole("button");
    expect(navButtons).toHaveLength(33);
    expect(navButtons[0].getAttribute("data-version-nav")).toBe("2.32.0");
    expect(navButtons[0].getAttribute("aria-current")).toBe("true");

    const dec08Nav = navButtons.find(
      (btn) => btn.getAttribute("data-version-nav") === "2.17.0"
    )!;
    fireEvent.click(dec08Nav);

    expect(dec08Nav.getAttribute("aria-current")).toBe("true");
    expect(navButtons[0].getAttribute("aria-current")).toBeNull();
  });

  it("renders Arabic RTL layout, localized headings, expand controls, and daily summaries", () => {
    mockLocale = "ar";
    mockIsRTL = true;

    const { container } = render(<WhatsNewClient />);

    const rtlRoot = container.firstElementChild as HTMLElement | null;
    expect(rtlRoot?.getAttribute("dir")).toBe("rtl");
    expect(screen.getByText(/أحدث إصدار:/)).toBeDefined();
    expect(screen.getByTestId("latest-badge").textContent).toContain("الأحدث");
    expect(container.textContent).toContain(
      dailyReleaseSummaries["2026-12-13"]?.title.ar ?? siteUpdates[0].title.ar
    );
    expect(container.textContent).toContain(
      dailyReleaseSummaries["2026-12-08"].title.ar
    );

    const dec08 = container.querySelector<HTMLElement>(
      '[data-date="2026-12-08"]'
    )!;
    expect(dec08.textContent).toContain("ميزات جديدة");
    expect(dec08.textContent).toContain("تحسينات");
    expect(dec08.textContent).toContain("إصلاحات");

    const toggleAllBtn = screen.getByTestId("whats-new-toggle-all");
    expect(toggleAllBtn.textContent).toContain("توسيع الكل");
    fireEvent.click(toggleAllBtn);
    expect(toggleAllBtn.textContent).toContain("طي الكل");
  });

  it("keeps all user-facing What's New entries and daily summaries free of technical developer jargon", () => {
    const forbiddenJargon =
      /\b(Dexie|Prisma|PostgreSQL|Zod|JSON-LD|SEO|GEO|SSR|SSOT|Satori|OG|IndexNow|UTM|FilterBar|LTR|RTL|CSS|HTML|C1|OpenRouter|Cascade|TypeScript|Vitest|hydration|webhook|NextAuth|middleware|modal|payload|token|HMAC|schema|migration|Next\.?js|Turbopack|Webpack|Vercel|PWA|Web Push|VAPID|Gemini|Cerebras|Groq|Mistral|Cloudflare|Deepgram|Azure|Orpheus|Whisper|Hydrogen|Gemma|Nemotron|TTS|circuit breaker|failover|fail over|rate-limited|free-tier|free cloud|providers?|timeouts?|cooldown skipping|cooldown memory|backup chain|backup routing|backup models|backup connections|production build|library import)\b|\b\d+px\b|llms\.txt|\/api\/|\/journey|\/dictionary\/|src\/|docs\/|favicon\.ico|icon\.svg|C1\s*(→|->|to|إلى)\s*B2|سيريبراس|جروك|ميسترال|كلاود فلير|أوبن راوتر|ديب جرام|أزور|مزود(?:ي|ين)?/i;

    for (const item of siteUpdates) {
      const fields = [
        item.title.en,
        item.title.ar,
        item.description.en,
        item.description.ar,
        ...item.tags.flatMap((t) => [t.en, t.ar]),
        ...(item.sections.features?.en ?? []),
        ...(item.sections.features?.ar ?? []),
        ...(item.sections.improvements?.en ?? []),
        ...(item.sections.improvements?.ar ?? []),
        ...(item.sections.fixes?.en ?? []),
        ...(item.sections.fixes?.ar ?? []),
      ];

      for (const text of fields) {
        expect(text, `Jargon found in v${item.version}: "${text}"`).not.toMatch(
          forbiddenJargon
        );
      }
    }

    for (const [date, summary] of Object.entries(dailyReleaseSummaries)) {
      const fields = [
        summary.title.en,
        summary.title.ar,
        summary.description.en,
        summary.description.ar,
      ];
      for (const text of fields) {
        expect(
          text,
          `Jargon found in dailyReleaseSummaries[${date}]: "${text}"`
        ).not.toMatch(forbiddenJargon);
      }
    }
  });
});
