// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { AccentBadge } from "@/components/shared/accent-badge";
import { PodcastAccentBadge } from "@/components/podcasts/podcast-accent-badge";

describe("AccentBadge & PodcastAccentBadge", () => {
  it("renders US and UK narrator badges with inline SVG flags and localized labels", () => {
    const { rerender } = render(
      <AccentBadge accent="US" locale="en" dataTestId="reading-accent-badge" />
    );

    const usBadge = screen.getByTestId("reading-accent-badge");
    expect(usBadge.textContent).toContain("US");
    expect(usBadge.getAttribute("aria-label")).toBe("American (US)");
    expect(usBadge.querySelector("svg")).toBeTruthy();

    rerender(
      <AccentBadge
        accent="UK"
        locale="ar"
        detailed
        dataTestId="reading-accent-badge"
      />
    );

    const ukBadge = screen.getByTestId("reading-accent-badge");
    expect(ukBadge.textContent).toContain("بريطاني");
    expect(ukBadge.getAttribute("dir")).toBe("rtl");
    expect(ukBadge.querySelector("svg")).toBeTruthy();
  });

  it("keeps PodcastAccentBadge compatible with podcast-accent-badge test id", () => {
    render(<PodcastAccentBadge accent="UK" locale="en" variant="dark" />);
    const badge = screen.getByTestId("podcast-accent-badge");
    expect(badge.textContent).toContain("UK");
  });
});
