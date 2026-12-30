/**
 * Smoke test — verifies the test infrastructure is wired correctly.
 * Delete this file after confirming setup works.
 */
import { describe, it, expect } from "vitest";

describe("Test Infrastructure Smoke Test", () => {
  it("NODE_ENV is test", () => {
    expect(process.env.NODE_ENV).toBe("test");
  });

  it("DATABASE_URL points to test branch", () => {
    const url = process.env.DATABASE_URL ?? "";
    expect(url).toBeTruthy();
    const expectedTest = process.env.TEST_DATABASE_ENDPOINT?.trim();
    if (expectedTest) {
      expect(url).toContain(expectedTest);
    }
    const blockedProd = process.env.PROD_DATABASE_ENDPOINT?.trim();
    if (blockedProd) {
      expect(url).not.toContain(blockedProd);
    }
  });

  it("AUTH_SECRET is set", () => {
    expect(process.env.AUTH_SECRET).toBeTruthy();
  });
});



