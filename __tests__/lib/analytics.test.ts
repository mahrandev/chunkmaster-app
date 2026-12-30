import { describe, expect, it, vi } from "vitest";

const { mockVercelTrack } = vi.hoisted(() => ({
  mockVercelTrack: vi.fn(),
}));

vi.mock("@vercel/analytics", () => ({
  track: mockVercelTrack,
}));

import {
  captureUtmAttribution,
  isValidGaId,
  trackEvent,
} from "@/lib/analytics";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, value);
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

describe("analytics helpers", () => {
  it("validates GA4 IDs strictly", () => {
    expect(isValidGaId("G-1A2B3C4D5E")).toBe(true);
    expect(isValidGaId("GT-ABCD1234")).toBe(true);
    expect(isValidGaId('G-1234"><script>')).toBe(false);
    expect(isValidGaId("UA-123456-1")).toBe(false);
    expect(isValidGaId("")).toBe(false);
    expect(isValidGaId(undefined)).toBe(false);
  });

  it("does not throw during SSR when window is undefined", () => {
    expect(() => trackEvent("placement_test_started", { source: "hero" })).not.toThrow();
    expect(captureUtmAttribution()).toBeNull();
    expect(mockVercelTrack).not.toHaveBeenCalled();
  });

  it("dispatches events to Vercel Analytics and GA4 gtag safely", () => {
    const gtag = vi.fn();
    vi.stubGlobal("window", {
      gtag,
    });

    trackEvent("certificate_shared", { level: "B2", channel: "linkedin" });

    expect(mockVercelTrack).toHaveBeenCalledWith("certificate_shared", {
      level: "B2",
      channel: "linkedin",
    });
    expect(gtag).toHaveBeenCalledWith("event", "certificate_shared", {
      level: "B2",
      channel: "linkedin",
    });
  });

  it("ignores third-party provider failures without throwing", () => {
    mockVercelTrack.mockImplementationOnce(() => {
      throw new Error("vercel failed");
    });
    vi.stubGlobal("window", {
      gtag: () => {
        throw new Error("gtag failed");
      },
    });

    expect(() => trackEvent("card_created")).not.toThrow();
  });

  it("captures UTM attribution once per session and preserves first touch", () => {
    const localStorage = createMemoryStorage();
    const sessionStorage = createMemoryStorage();
    const gtag = vi.fn();

    vi.stubGlobal("window", {
      location: {
        search: "?utm_source=tiktok&utm_medium=short&utm_campaign=call_center",
        pathname: "/tests",
      },
      localStorage,
      sessionStorage,
      gtag,
    });

    const first = captureUtmAttribution();
    expect(first).toEqual({
      utm_source: "tiktok",
      utm_medium: "short",
      utm_campaign: "call_center",
    });
    expect(mockVercelTrack).toHaveBeenCalledWith("utm_captured", first);
    expect(localStorage.getItem("chunkmaster_utm_first")).toContain("tiktok");
    expect(localStorage.getItem("chunkmaster_utm_last")).toContain("tiktok");

    // Subsequent visit in same session with new UTM updates last-touch but does not re-fire event
    mockVercelTrack.mockClear();
    (window as unknown as { location: { search: string; pathname: string } }).location.search =
      "?utm_source=linkedin&ref=post1";

    const second = captureUtmAttribution();
    expect(second).toEqual({
      utm_source: "linkedin",
      ref: "post1",
    });
    expect(mockVercelTrack).not.toHaveBeenCalled();
    expect(localStorage.getItem("chunkmaster_utm_first")).toContain("tiktok");
    expect(localStorage.getItem("chunkmaster_utm_last")).toContain("linkedin");
  });

  it("dispatches all Phase 2-6 funnel events including weekly_ai_exam_generated and weekly_ai_exam_completed", () => {
    const gtag = vi.fn();
    vi.stubGlobal("window", {
      gtag,
    });

    const funnelCalls: Array<[Parameters<typeof trackEvent>[0], Record<string, string | number | boolean>]> = [
      ["entry_gate_selected", { choice: "start_a1" }],
      ["level_switched", { fromLevel: "A1", toLevel: "A2" }],
      ["lesson_completed_100", { contentType: "READING", contentId: "ali_baba", level: "A1", isGuest: false }],
      ["listening_played", { trackId: "a1-listening-01", level: "A1" }],
      ["vocab_unit_completed", { unitId: "vocab:b1:u1", bookNum: 1, score: 90 }],
      ["weekly_ai_exam_generated", { cefrLevel: "A2", resumed: false, fallbackUsed: false }],
      ["weekly_ai_exam_completed", { cefrLevel: "A2", overallScore: 88, missedCount: 1 }],
    ];

    for (const [eventName, props] of funnelCalls) {
      trackEvent(eventName, props);
      expect(mockVercelTrack).toHaveBeenCalledWith(eventName, props);
      expect(gtag).toHaveBeenCalledWith("event", eventName, props);
    }
  });
});
