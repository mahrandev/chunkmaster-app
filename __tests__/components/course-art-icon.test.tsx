// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  CareerArtIcon,
  CourseArtIcon,
  PodcastArtIcon,
} from "@/components/shared/course-art-icon";

const PURPLE_HEX_REGEX = /#(4f46e5|6366f1|7c3aed|8b5cf6|9333ea|a855f7|c026d3|d946ef)/i;
const PURPLE_CLASS_REGEX = /\b(indigo|violet|purple|fuchsia)-\d+/;

afterEach(() => {
  cleanup();
});

describe("CourseArtIcon, PodcastArtIcon, and CareerArtIcon", () => {
  it("renders all 6 icons with viewBox 0 0 64 64, unique SVG def IDs, distinct primary colors, and zero purple hues", () => {
    const { container } = render(
      <div>
        <CourseArtIcon course="vocab" title="Vocabulary" />
        <CourseArtIcon course="shadowing" title="Shadowing" />
        <CourseArtIcon course="reading" title="Reading" />
        <CourseArtIcon course="listening" title="Listening" />
        <CareerArtIcon title="Career Tracks" />
        <PodcastArtIcon title="Podcasts" />
      </div>
    );

    const svgs = Array.from(container.querySelectorAll("svg"));
    expect(svgs).toHaveLength(6);

    const seenIds = new Set<string>();
    const primaryColors = new Set<string>();

    for (const svg of svgs) {
      expect(svg.getAttribute("viewBox")).toBe("0 0 64 64");
      expect(svg.innerHTML).not.toMatch(PURPLE_HEX_REGEX);
      expect(svg.outerHTML).not.toMatch(PURPLE_CLASS_REGEX);

      const defsWithIds = svg.querySelectorAll("defs [id]");
      expect(defsWithIds.length).toBeGreaterThan(0);
      for (const el of defsWithIds) {
        const elId = el.getAttribute("id");
        expect(elId).toBeTruthy();
        expect(seenIds.has(elId!)).toBe(false);
        seenIds.add(elId!);
      }

      const bgGradient = svg.querySelector('linearGradient[id$="-bg"]');
      expect(bgGradient).not.toBeNull();
      const midStop = bgGradient!.querySelector('stop[offset="0.5"]');
      expect(midStop).not.toBeNull();
      const color = midStop!.getAttribute("stop-color")?.toLowerCase();
      expect(color).toBeTruthy();
      primaryColors.add(color!);
    }

    expect(primaryColors.size).toBe(6);
  });

  it("sets role='img' and aria-label when title is provided, and aria-hidden when omitted", () => {
    render(
      <div>
        <CourseArtIcon course="vocab" title="Core Vocabulary" />
        <CourseArtIcon course="shadowing" />
        <CareerArtIcon title="Career Paths" />
        <CareerArtIcon />
        <PodcastArtIcon title="Audio Shows" />
        <PodcastArtIcon />
      </div>
    );

    expect(screen.getByRole("img", { name: "Core Vocabulary" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Career Paths" })).toBeTruthy();
    expect(screen.getByRole("img", { name: "Audio Shows" })).toBeTruthy();

    const hiddenSvgs = document.querySelectorAll('svg[aria-hidden="true"]');
    expect(hiddenSvgs).toHaveLength(3);
    for (const svg of hiddenSvgs) {
      expect(svg.getAttribute("role")).toBeNull();
      expect(svg.getAttribute("aria-label")).toBeNull();
      expect(svg.getAttribute("focusable")).toBe("false");
    }
  });
});
