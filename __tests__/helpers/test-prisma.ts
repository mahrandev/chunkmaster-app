/**
 * __tests__/helpers/test-prisma.ts
 *
 * Creates a dedicated PrismaClient connected to the Neon test branch.
 * Each test suite generates a unique userId (UUID) to keep data isolated.
 */

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

// DATABASE_URL is set to the test branch by global-setup.ts
const connectionString = process.env.DATABASE_URL!;

const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);

export const testPrisma = new PrismaClient({
  adapter,
} as ConstructorParameters<typeof PrismaClient>[0]);

/**
 * Creates a minimal test user in the DB.
 * Call at the start of each test suite (beforeAll).
 */
export async function createTestUser(userId: string) {
  return testPrisma.user.create({
    data: {
      id: userId,
      email: `test-${userId}@chunkmaster-test.invalid`,
      name: "Test User",
      emailVerified: new Date(),
    },
  });
}

/**
 * Deletes all data belonging to a test userId.
 * SCOPED — only deletes rows with this userId.
 * Never truncates the whole table (would break parallel test runs).
 *
 * Call in afterAll of each test suite.
 */
export async function cleanupTestData(userId: string) {
  await testPrisma.weeklyExamSession.deleteMany({ where: { userId } });
  await testPrisma.testAttempt.deleteMany({ where: { userId } });
  await testPrisma.userLessonCompletion.deleteMany({ where: { userId } });
  await testPrisma.practiceChallenge.deleteMany({ where: { userId } });
  await testPrisma.xpEvent.deleteMany({ where: { userId } });
  await testPrisma.readingProgress.deleteMany({ where: { userId } });
  await testPrisma.card.deleteMany({ where: { userId } });
  await testPrisma.studyStat.deleteMany({ where: { userId } });
  await testPrisma.journeyProgress.deleteMany({ where: { userId } });
  await testPrisma.userPreference.deleteMany({ where: { userId } });
  await testPrisma.user.deleteMany({ where: { id: userId } });
}
