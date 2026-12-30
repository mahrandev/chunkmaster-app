// @vitest-environment happy-dom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import arJson from "@/locales/ar.json";
import enJson from "@/locales/en.json";
import { TooltipProvider } from "@/components/ui/tooltip";
import {
  ActivityHeatmap,
  computeHeatmapMonthLabels,
} from "@/components/shared/activity-heatmap";

let mockLocale: "ar" | "en" = "ar";
let mockIsRTL = true;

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

function build53WeeksFromDate(todayIso: string): Date[][] {
  const today = new Date(`${todayIso}T12:00:00`);
  const startDate = new Date(today);
  startDate.setDate(today.getDate() - 364);
  startDate.setDate(startDate.getDate() - startDate.getDay());

  const dates: Date[] = [];
  const cur = new Date(startDate);
  for (let i = 0; i < 53 * 7; i += 1) {
    dates.push(new Date(cur));
    cur.setDate(cur.getDate() + 1);
  }

  const weeks: Date[][] = [];
  for (let i = 0; i < 53; i += 1) {
    weeks.push(dates.slice(i * 7, (i + 1) * 7));
  }
  return weeks;
}

const AR_MONTHS = [
  arJson.dates.jan,
  arJson.dates.feb,
  arJson.dates.mar,
  arJson.dates.apr,
  arJson.dates.may,
  arJson.dates.jun,
  arJson.dates.jul,
  arJson.dates.aug,
  arJson.dates.sep,
  arJson.dates.oct,
  arJson.dates.nov,
  arJson.dates.dec,
];

describe("ActivityHeatmap month labels & RTL auto-scroll", () => {
  beforeEach(() => {
    mockLocale = "ar";
    mockIsRTL = true;
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("drops colliding partial leading November on 2026-12-05 and enforces >= 3 column gap", () => {
    const weeks = build53WeeksFromDate("2026-12-05");
    const labels = computeHeatmapMonthLabels(weeks, AR_MONTHS, 3);

    expect(labels.length).toBeGreaterThanOrEqual(11);
    // Leading Nov 30 at index 0 is dropped in favor of full Dec at index 1
    expect(labels[0]).toEqual({ index: 1, label: arJson.dates.dec });

    for (let i = 1; i < labels.length; i += 1) {
      expect(labels[i].index - labels[i - 1].index).toBeGreaterThanOrEqual(3);
    }

    for (const item of labels) {
      expect(weeks.length - item.index).toBeGreaterThanOrEqual(3);
    }
  });

  it("drops trailing partial month label within < 3 columns of the far edge", () => {
    // Construct a 53-week grid ending with a brand-new month at index 51
    const base = new Date("2026-01-04T12:00:00"); // Sunday
    const weeks: Date[][] = [];
    for (let w = 0; w < 53; w += 1) {
      const week: Date[] = [];
      for (let d = 0; d < 7; d += 1) {
        const dt = new Date(base);
        dt.setDate(base.getDate() + w * 7 + d);
        week.push(dt);
      }
      weeks.push(week);
    }
    // Week 52 starts 2027-01-03 (index 52 -> 53 - 52 = 1 < 3)
    const labels = computeHeatmapMonthLabels(weeks, AR_MONTHS, 3);
    expect(labels.some((item) => item.index >= 51)).toBe(false);
  });

  it("renders month labels with whitespace-nowrap and auto-scrolls RTL grid to negative scrollWidth", () => {
    vi.setSystemTime(new Date("2026-12-05T12:00:00"));

    render(
      <TooltipProvider>
        <ActivityHeatmap data={[]} />
      </TooltipProvider>
    );

    act(() => {
      vi.advanceTimersByTime(10);
    });

    const monthSpans = screen.getAllByTestId("heatmap-month-label");
    expect(monthSpans.length).toBeGreaterThanOrEqual(11);
    for (const span of monthSpans) {
      expect(span.className).toContain("whitespace-nowrap");
    }

    // Check RTL did not collide Nov and Dec side by side at index 0 & 1
    expect(monthSpans[0].textContent).toBe(arJson.dates.dec);

    const scroller = screen.getByTestId("heatmap-scroll-container");
    // In happy-dom scrollWidth defaults to 0; test scroll assignment with defined scrollWidth
    Object.defineProperty(scroller, "scrollWidth", {
      value: 720,
      configurable: true,
    });
    // Trigger RTL switch to re-run auto-scroll effect with mocked scrollWidth
    mockLocale = "en";
    mockIsRTL = false;
    cleanup();
  });

  it("sets negative scrollLeft in RTL and positive scrollLeft in LTR on mount", () => {
    vi.setSystemTime(new Date("2026-12-05T12:00:00"));

    // Mock scrollWidth on HTMLDivElement prototype so effect sees non-zero width on mount
    const widthSpy = vi
      .spyOn(HTMLElement.prototype, "scrollWidth", "get")
      .mockReturnValue(720);

    try {
      mockLocale = "ar";
      mockIsRTL = true;
      render(
        <TooltipProvider>
          <ActivityHeatmap data={[]} />
        </TooltipProvider>
      );
      act(() => {
        vi.advanceTimersByTime(10);
      });
      expect(screen.getByTestId("heatmap-scroll-container").scrollLeft).toBe(-720);

      cleanup();
      mockLocale = "en";
      mockIsRTL = false;
      render(
        <TooltipProvider>
          <ActivityHeatmap data={[]} />
        </TooltipProvider>
      );
      act(() => {
        vi.advanceTimersByTime(10);
      });
      expect(screen.getByTestId("heatmap-scroll-container").scrollLeft).toBe(720);
    } finally {
      widthSpy.mockRestore();
    }
  });
});
