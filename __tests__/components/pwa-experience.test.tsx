// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { StudySetupScreen } from "@/app/(app)/study/components/study-setup-screen";
import { shouldHidePwaBannerOnPath } from "@/components/shared/pwa-experience";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/study",
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    isRTL: false,
  }),
}));

describe("Mobile QA fixes — PWA banner suppression & Study setup touch targets", () => {
  it("hides PWA install banner on focused study, exam, and active lesson routes", () => {
    expect(typeof shouldHidePwaBannerOnPath).toBe("function");

    expect(shouldHidePwaBannerOnPath("/study")).toBe(true);
    expect(shouldHidePwaBannerOnPath("/tests")).toBe(true);
    expect(shouldHidePwaBannerOnPath("/practice/shadowing/scene_1")).toBe(true);
    expect(shouldHidePwaBannerOnPath("/listening/a1-listening-01")).toBe(true);
    expect(shouldHidePwaBannerOnPath("/reading/ali_baba")).toBe(true);

    // Hub and catalog browsing routes remain eligible
    expect(shouldHidePwaBannerOnPath("/")).toBe(false);
    expect(shouldHidePwaBannerOnPath("/dictionary")).toBe(false);
    expect(shouldHidePwaBannerOnPath("/cards")).toBe(false);
    expect(shouldHidePwaBannerOnPath("/practice/shadowing")).toBe(false);
    expect(shouldHidePwaBannerOnPath("/listening")).toBe(false);
    expect(shouldHidePwaBannerOnPath("/reading")).toBe(false);
  });

  it("renders >= 44px (min-h-11) touch targets on StudySetupScreen primary action buttons", () => {
    render(
      <StudySetupScreen
        categories={[]}
        config={{
          category: "All",
          wordType: "All",
          mode: "due",
          practiceMode: "writing",
          cardDirection: "normal",
          sessionLimit: 20,
        }}
        setConfig={vi.fn()}
        totalCards={1}
        dueCards={1}
        isLoading={false}
        onStartSession={vi.fn()}
      />
    );

    const startBtn = screen.getByRole("button", { name: /study\.startSession/i });
    const cancelBtn = screen.getByRole("button", { name: /common\.cancel/i });
    expect(startBtn.className).toContain("min-h-11");
    expect(cancelBtn.className).toContain("min-h-11");
  });
});
