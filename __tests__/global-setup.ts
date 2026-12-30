/**
 * __tests__/global-setup.ts
 *
 * Runs ONCE before all test suites.
 * Responsibilities:
 *   1. Load .env.test
 *   2. Production Safety Guard — abort if DATABASE_URL looks like production
 *   3. Optional Schema Sync — only when ALLOW_TEST_SCHEMA_PUSH=true
 */

import { execSync } from "child_process";
import { config } from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import pg from "pg";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function applyNonDestructiveSchemaFallback(connectionString: string) {
  const pool = new pg.Pool({
    connectionString,
    max: 1,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
  });

  try {
    await pool.query(`ALTER TABLE "XpEvent" ADD COLUMN IF NOT EXISTS "sourceType" TEXT`);
    await pool.query(`ALTER TABLE "XpEvent" ADD COLUMN IF NOT EXISTS "sourceId" TEXT`);
    await pool.query(`ALTER TABLE "XpEvent" ADD COLUMN IF NOT EXISTS "dedupeKey" TEXT`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "PracticeChallenge" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "kind" TEXT NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'ACTIVE',
        "promptFingerprint" TEXT,
        "completedAt" TIMESTAMP(3),
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,
        CONSTRAINT "PracticeChallenge_pkey" PRIMARY KEY ("id")
      )
    `);
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'PracticeChallenge_userId_fkey'
        ) THEN
          ALTER TABLE "PracticeChallenge"
          ADD CONSTRAINT "PracticeChallenge_userId_fkey"
          FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
      END
      $$;
    `);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS "XpEvent_userId_dedupeKey_key" ON "XpEvent"("userId", "dedupeKey")`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "XpEvent_userId_sourceType_sourceId_idx" ON "XpEvent"("userId", "sourceType", "sourceId")`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "PracticeChallenge_userId_createdAt_idx" ON "PracticeChallenge"("userId", "createdAt")`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "PracticeChallenge_userId_status_idx" ON "PracticeChallenge"("userId", "status")`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "PracticeChallenge_kind_idx" ON "PracticeChallenge"("kind")`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "UserLessonCompletion" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "contentType" TEXT NOT NULL,
        "contentId" TEXT NOT NULL,
        "level" TEXT NOT NULL,
        "score" INTEGER,
        "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL,
        CONSTRAINT "UserLessonCompletion_pkey" PRIMARY KEY ("id")
      )
    `);
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'UserLessonCompletion_userId_fkey'
        ) THEN
          ALTER TABLE "UserLessonCompletion"
          ADD CONSTRAINT "UserLessonCompletion_userId_fkey"
          FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
      END
      $$;
    `);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS "UserLessonCompletion_userId_contentType_contentId_key" ON "UserLessonCompletion"("userId", "contentType", "contentId")`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "UserLessonCompletion_userId_level_idx" ON "UserLessonCompletion"("userId", "level")`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "UserLessonCompletion_userId_completedAt_idx" ON "UserLessonCompletion"("userId", "completedAt")`);
    await pool.query(`
      CREATE TABLE IF NOT EXISTS "WeeklyExamSession" (
        "id" TEXT NOT NULL,
        "userId" TEXT NOT NULL,
        "cefrLevel" TEXT NOT NULL,
        "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
        "groundedScope" JSONB NOT NULL,
        "examPayload" JSONB NOT NULL,
        "attemptId" TEXT,
        "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "expiresAt" TIMESTAMP(3) NOT NULL,
        "submittedAt" TIMESTAMP(3),
        CONSTRAINT "WeeklyExamSession_pkey" PRIMARY KEY ("id")
      )
    `);
    await pool.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'WeeklyExamSession_userId_fkey'
        ) THEN
          ALTER TABLE "WeeklyExamSession"
          ADD CONSTRAINT "WeeklyExamSession_userId_fkey"
          FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
        END IF;
      END
      $$;
    `);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS "WeeklyExamSession_attemptId_key" ON "WeeklyExamSession"("attemptId")`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "WeeklyExamSession_userId_generatedAt_idx" ON "WeeklyExamSession"("userId", "generatedAt")`);
    await pool.query(`CREATE INDEX IF NOT EXISTS "WeeklyExamSession_userId_status_idx" ON "WeeklyExamSession"("userId", "status")`);
    await pool.query(`CREATE UNIQUE INDEX IF NOT EXISTS "WeeklyExamSession_one_active_per_user_idx" ON "WeeklyExamSession"("userId") WHERE "status" = 'IN_PROGRESS'`);
  } finally {
    await pool.end();
  }
}

export default async function globalSetup() {
  // ── 1. Load test environment ─────────────────────────────────────────────
  config({ path: path.resolve(repoRoot, ".env.test"), override: true });

  const testUrl = process.env.DATABASE_URL;

  // ── 2. Production Safety Guard ───────────────────────────────────────────
  if (!testUrl) {
    throw new Error(
      "⛔ DATABASE_URL is not set in .env.test — aborting tests."
    );
  }

  const blockedProdEndpoint = process.env.PROD_DATABASE_ENDPOINT?.trim();
  if (blockedProdEndpoint && testUrl.includes(blockedProdEndpoint)) {
    throw new Error(
      "⛔ REFUSING TO RUN: DATABASE_URL points to the configured PRODUCTION database!\n" +
        "   Please check .env.test and make sure it uses an isolated test database URL."
    );
  }

  console.log("✅ Safety check passed — using non-production database");
  console.log(`   Endpoint: ${testUrl.match(/ep-[^-]+-[^-]+-\w+/)?.[0] ?? "local"}`);

  const allowSchemaPush = process.env.ALLOW_TEST_SCHEMA_PUSH === "true";
  if (!allowSchemaPush) {
    console.log("⏭️ Skipping schema sync (set ALLOW_TEST_SCHEMA_PUSH=true or run npm run test:push-schema explicitly)");
    return;
  }

  const expectedTestEndpoint = process.env.TEST_DATABASE_ENDPOINT?.trim();
  const isLoopback = /^postgres(?:ql)?:\/\/[^@]*@(?:127\.0\.0\.1|localhost)(?::|\/)/i.test(testUrl);
  if (!isLoopback && (!expectedTestEndpoint || !testUrl.includes(expectedTestEndpoint))) {
    throw new Error(
      "⛔ REFUSING TO PUSH SCHEMA: DATABASE_URL must point to loopback or include TEST_DATABASE_ENDPOINT.\n" +
        "   Set TEST_DATABASE_ENDPOINT only for a verified isolated test branch."
    );
  }
  
  if (process.env.SKIP_DB_PUSH === "true") {
    console.log("⏭️ Skipping schema sync (SKIP_DB_PUSH is set)");
    return;
  }

  // ── 3. Schema Sync ───────────────────────────────────────────────────────
  console.log("🔄 Syncing schema to test branch (prisma db push)...");
  try {
    const npxCommand = process.platform === "win32" ? "npx.cmd" : "npx";
    execSync(`${npxCommand} prisma db push --schema prisma/schema.prisma --accept-data-loss`, {
      stdio: "inherit",
      cwd: repoRoot,
      env: {
        ...process.env,
        CHECKPOINT_DISABLE: "1",
        PRISMA_DISABLE_CHECKPOINT: "1",
      }, // DATABASE_URL already set above
    });
    console.log("✅ Schema sync complete");
  } catch (err) {
    console.warn("⚠️ Prisma schema sync failed. Applying non-destructive test schema fallback for additive changes only.");
    try {
      await applyNonDestructiveSchemaFallback(testUrl);
      console.log("✅ Additive test schema fallback complete");
    } catch (fallbackErr) {
      throw new Error(`⛔ Schema sync failed: ${err}\nFallback failed: ${fallbackErr}`);
    }
  }
}
