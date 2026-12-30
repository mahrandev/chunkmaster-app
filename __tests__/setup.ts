/**
 * __tests__/setup.ts
 *
 * Runs before EACH test file (setupFiles in vitest.config.ts).
 * Registers global mocks for auth and prisma.
 */

import { vi } from "vitest";
import { config } from "dotenv";
import path from "path";

// Ensure env vars are loaded in each worker process
config({ path: path.resolve(process.cwd(), ".env.test") });

// ── Mock @/lib/auth ──────────────────────────────────────────────────────────
// Default: unauthenticated. Override per-test with mockSession(userId).
vi.mock("@/lib/auth", () => ({
  auth: vi.fn().mockResolvedValue(null),
}));

// ── Mock @/lib/prisma ────────────────────────────────────────────────────────
// Replace the production singleton with our test branch client.
vi.mock("@/lib/prisma", async () => {
  const { testPrisma } = await import("./helpers/test-prisma");
  return { prisma: testPrisma };
});
