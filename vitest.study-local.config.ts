import { defineConfig } from "vitest/config";

const db = new URL(process.env.DATABASE_URL ?? "about:blank");
if (db.protocol !== "postgresql:" || db.hostname !== "127.0.0.1" || db.port !== "56295") {
  throw new Error("Run through scripts/bench/load-test-loopback.mjs --study-integration");
}

// Skip the normal global setup, which explicitly switches to a hosted test branch.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: [
      "__tests__/api/{cards,cards-review,cards-due,leaderboard}.test.ts",
      "__tests__/lib/xp.test.ts",
      "__tests__/api/study-plan.test.ts",
      "__tests__/api/{daily-login,settings,achievements-check,cards-id,profile,journey,reading,migrate}.test.ts",
      "__tests__/api/{ai-generate,ai-explain,translate,cron-cleanup-xp-events}.test.ts",
    ],
    setupFiles: ["__tests__/setup.ts"],
    globalSetup: ["__tests__/helpers/seed-loopback-achievements.ts"],
    fileParallelism: false,
    restoreMocks: true,
    clearMocks: true,
    testTimeout: 30000,
  },
});
