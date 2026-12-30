import { readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authMock = vi.fn();
const userFindUniqueMock = vi.fn();
const cardCountMock = vi.fn();
const prefFindUniqueMock = vi.fn();
const prefUpsertMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => userFindUniqueMock(...args),
    },
    card: {
      count: (...args: unknown[]) => cardCountMock(...args),
    },
    userPreference: {
      findUnique: (...args: unknown[]) => prefFindUniqueMock(...args),
      upsert: (...args: unknown[]) => prefUpsertMock(...args),
    },
  },
}));

import { GET, PUT } from "@/app/api/settings/route";

describe("Default English language & Light theme settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns default language='en' and theme='light' without writing to DB when no preference row exists", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "user_new_1" } });
    userFindUniqueMock.mockResolvedValueOnce({ id: "user_new_1" });
    cardCountMock.mockResolvedValueOnce(0);
    prefFindUniqueMock.mockResolvedValueOnce(null);

    const res = await GET();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("private");
    expect(json.preferences.language).toBe("en");
    expect(json.preferences.theme).toBe("light");
    expect(json.preferences.showArabicAlways).toBe(false);
    expect(prefFindUniqueMock).toHaveBeenCalledWith({
      where: { userId: "user_new_1" },
    });
    expect(prefUpsertMock).not.toHaveBeenCalled();
  });

  it("preserves chunkmaster_language='ar' cookie in synthesized defaults when no preference row exists", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "user_new_ar" } });
    userFindUniqueMock.mockResolvedValueOnce({ id: "user_new_ar" });
    cardCountMock.mockResolvedValueOnce(0);
    prefFindUniqueMock.mockResolvedValueOnce(null);

    const req = new NextRequest("http://localhost:3000/api/settings", {
      headers: { cookie: "chunkmaster_language=ar" },
    });
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.preferences.language).toBe("ar");
    expect(json.preferences.theme).toBe("light");
    expect(prefUpsertMock).not.toHaveBeenCalled();
  });

  it("keeps LanguageProvider defaulting to English without navigator.language override", () => {
    const providerContent = readFileSync(
      join(process.cwd(), "src", "components", "shared", "language-context.tsx"),
      "utf8"
    );

    expect(providerContent).toContain('defaultLocale = "en"');
    expect(providerContent).not.toContain("navigator.language");
  });

  it("configures root layout with English LTR defaults and pre-paint locale script", () => {
    const layoutContent = readFileSync(
      join(process.cwd(), "src", "app", "layout.tsx"),
      "utf8"
    );

    expect(layoutContent).toContain('lang="en"');
    expect(layoutContent).toContain('dir="ltr"');
    expect(layoutContent).toContain('defaultLocale="en"');
    expect(layoutContent).toContain("@/lib/locale-prepaint");
    expect(layoutContent).toContain("LOCALE_PREPAINT_SCRIPT");
  });

  it("updates showArabicAlways preference via PUT /api/settings", async () => {
    authMock.mockResolvedValueOnce({ user: { id: "user_ar_pref" } });
    userFindUniqueMock.mockResolvedValueOnce({ id: "user_ar_pref" });
    prefUpsertMock.mockResolvedValueOnce({
      userId: "user_ar_pref",
      language: "ar",
      theme: "light",
      showArabicAlways: true,
      reminderEnabled: false,
      reminderTime: "09:00",
      seenHelpKeys: "[]",
    });

    const req = new NextRequest("http://localhost:3000/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ showArabicAlways: true }),
    });
    const res = await PUT(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.preferences.showArabicAlways).toBe(true);
    expect(prefUpsertMock).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ showArabicAlways: true }),
        create: expect.objectContaining({ showArabicAlways: true }),
      })
    );
  });
});
