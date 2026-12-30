import { describe, expect, it } from "vitest";
import {
  AI_DOMAIN_IDS,
  AI_SPECIALTY_DOMAINS,
  getAiDomainCacheKey,
  getAiDomainConfig,
  isValidAiDomain,
  resolveDefaultAiDomain,
} from "@/lib/ai-domains";

describe("ai-domains", () => {
  it("contains exactly the 10 approved specialty domains and never includes custom", () => {
    expect(AI_SPECIALTY_DOMAINS).toHaveLength(10);
    expect(AI_DOMAIN_IDS).toEqual([
      "legal",
      "accounting_finance",
      "customer_service",
      "medicine",
      "tech",
      "marketing_sales",
      "hr",
      "business",
      "tourism",
      "academic",
    ]);
    expect(isValidAiDomain("custom")).toBe(false);
    expect(isValidAiDomain("daily_use")).toBe(false);
    expect(isValidAiDomain("legal")).toBe(true);
    expect(isValidAiDomain("accounting_finance")).toBe(true);
  });

  it("formats cache keys and falls back safely for stored domain preferences", () => {
    expect(getAiDomainCacheKey("accounting_finance")).toBe("domain:accounting_finance");
    expect(getAiDomainConfig("legal").labelEn).toBe("Legal & Contracts");
    expect(resolveDefaultAiDomain("tech")).toBe("tech");
    expect(resolveDefaultAiDomain("custom")).toBe("business");
    expect(resolveDefaultAiDomain(null)).toBe("business");
  });
});
