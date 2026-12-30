// @vitest-environment happy-dom
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LanguageSwitcher } from "@/components/shared/language-switcher";
import { DesktopHeader } from "@/components/layout/desktop-header";
import { MobileHeader } from "@/components/layout/mobile-header";
import { DictionaryTopBar } from "@/components/dictionary/dictionary-top-bar";

let currentLocale: "en" | "ar" = "en";
let currentTheme: "light" | "dark" = "light";
let currentAuthStatus: "authenticated" | "unauthenticated" = "unauthenticated";

const mockSetLocale = vi.fn((next: "en" | "ar") => {
  currentLocale = next;
});
const mockSetTheme = vi.fn((next: string) => {
  if (next === "light" || next === "dark") {
    currentTheme = next;
  }
});
const mockOpenModal = vi.fn();

const TRANSLATIONS: Record<"en" | "ar", Record<string, string>> = {
  en: {
    "common.signIn": "Sign In",
    "quickDictionary.triggerLabel": "Quick Dictionary",
    "settings.themeLight": "Light",
    "settings.themeDark": "Dark",
  },
  ar: {
    "common.signIn": "تسجيل الدخول",
    "quickDictionary.triggerLabel": "القاموس السريع",
    "settings.themeLight": "فاتح",
    "settings.themeDark": "داكن",
  },
};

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

vi.mock("next/dynamic", () => ({
  default: () => function MockDynamicComponent() {
    return null;
  },
}));

vi.mock("next-themes", () => ({
  useTheme: () => ({
    theme: currentTheme,
    resolvedTheme: currentTheme,
    setTheme: mockSetTheme,
  }),
}));

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: currentAuthStatus === "authenticated" ? { user: { id: "u1" } } : null,
    status: currentAuthStatus,
  }),
}));

vi.mock("@/hooks/use-translation", () => ({
  useTranslation: () => ({
    locale: currentLocale,
    setLocale: mockSetLocale,
    t: (key: string) => TRANSLATIONS[currentLocale][key] ?? key,
    isRTL: currentLocale === "ar",
    isPending: false,
  }),
}));

vi.mock("@/components/ui/sidebar", () => ({
  SidebarTrigger: (props: Record<string, unknown>) => (
    <button type="button" aria-label="Toggle Sidebar" {...props} />
  ),
}));

vi.mock("@/components/shared/auth-modal-context", () => ({
  useAuthModal: () => ({
    isOpen: false,
    promptReason: null,
    openModal: mockOpenModal,
    closeModal: vi.fn(),
  }),
}));

function openSwitcherMenu(trigger: HTMLElement) {
  fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false });
  fireEvent.click(trigger);
}

describe("LanguageSwitcher and external header placement", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
    currentLocale = "en";
    currentTheme = "light";
    currentAuthStatus = "unauthenticated";
  });

  it("renders EN in English mode and AR in Arabic mode with icon and chevron", () => {
    const { rerender } = render(<LanguageSwitcher />);
    const trigger = screen.getByTestId("language-switcher-trigger");
    expect(trigger.textContent).toContain("EN");
    expect(trigger.getAttribute("dir")).toBe("ltr");
    expect(trigger.querySelectorAll("svg")).toHaveLength(2);

    currentLocale = "ar";
    rerender(<LanguageSwitcher />);
    expect(screen.getByTestId("language-switcher-trigger").textContent).toContain("AR");
  });

  it("opens dropdown with English and Arabic options and switches locale on selection", async () => {
    const { rerender } = render(<LanguageSwitcher />);
    openSwitcherMenu(screen.getByTestId("language-switcher-trigger"));

    const enOption = await screen.findByTestId("language-option-en");
    const arOption = await screen.findByTestId("language-option-ar");
    expect(enOption.textContent).toContain("English");
    expect(arOption.textContent).toContain("العربية");

    fireEvent.click(arOption);
    expect(mockSetLocale).toHaveBeenCalledWith("ar");

    currentLocale = "ar";
    rerender(<LanguageSwitcher />);
    openSwitcherMenu(screen.getByTestId("language-switcher-trigger"));

    const enOptionAfter = await screen.findByTestId("language-option-en");
    fireEvent.click(enOptionAfter);
    expect(mockSetLocale).toHaveBeenCalledWith("en");
  });

  it("renders LanguageSwitcher and theme toggle inside DesktopHeader", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<DesktopHeader />);

    expect(screen.getByTestId("desktop-header")).toBeTruthy();
    expect(screen.getByTestId("language-switcher-trigger").textContent).toContain("EN");

    const themeBtn = screen.getByTestId("desktop-theme-toggle");
    expect(themeBtn.textContent).toContain("Dark");

    fireEvent.click(themeBtn);
    expect(mockSetTheme).toHaveBeenCalledWith("dark");
    expect(fetchMock).not.toHaveBeenCalled();

    currentAuthStatus = "authenticated";
    currentTheme = "dark";
    cleanup();
    render(<DesktopHeader />);
    fireEvent.click(screen.getByTestId("desktop-theme-toggle"));

    expect(mockSetTheme).toHaveBeenCalledWith("light");
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: "light" }),
      });
    });
  });

  it("renders LanguageSwitcher directly inside MobileHeader and DictionaryTopBar", () => {
    const { container: mobileContainer } = render(<MobileHeader isGuest={true} />);
    expect(mobileContainer.querySelector('button[aria-label="Toggle Sidebar"]')).not.toBeNull();
    expect(screen.getByTestId("language-switcher-trigger").textContent).toContain("EN");
    expect(screen.getByText("Sign In")).toBeTruthy();

    cleanup();

    render(<DictionaryTopBar />);
    expect(screen.getByTestId("language-switcher-trigger").textContent).toContain("EN");
    expect(screen.getByText("Back to App")).toBeTruthy();
  });
});
