import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    exclude: [...configDefaults.exclude, "workers/service-budget/**"],
    globals: true,
    environment: "node",
    clearMocks: true,
    restoreMocks: true,
    unstubGlobals: true,
    unstubEnvs: true,
    fileParallelism: false,
    globalSetup: ["__tests__/global-setup.ts"],
    setupFiles: ["__tests__/setup.ts"],
    testTimeout: 30000, // 30s — real DB queries can be slow
    hookTimeout: 30000,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: [
        "src/app/api/**/*.ts",
        "src/features/**/*.ts",
        "src/lib/xp.ts",
        "src/lib/achievements.ts",
        "src/lib/srs.ts",
        "src/lib/ai-normalizer.ts",
        "src/lib/ai-orchestrator.ts",
        "src/lib/gemini.ts",
        "src/lib/extract-json.ts",
        "src/lib/journey-unlock.ts",
        "src/lib/db/migrate-guest-data.ts",
      ],
      exclude: [
        "src/app/api/auth/**",  // NextAuth internals — not our code
      ],
      thresholds: {
        "src/lib/srs.ts": { lines: 95 },
        "src/lib/db/migrate-guest-data.ts": { lines: 60 },
        "src/app/api/**": { lines: 75 },
        "src/lib/journey-unlock.ts": { lines: 75 },
      },
    },
  },
});
