import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadDotEnv } from "dotenv";
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

export interface C1MigrationOptions {
  userIds?: string[];
}

export interface C1MigrationReport {
  journeyC1Total: number;
  journeyC1WithExistingB2: number;
  journeyC1WithoutB2: number;
  cardsJourneyC1: number;
  usersCefrC1: number;
  testAttemptsCefrC1: number;
  testAttemptsTotalToUpdate: number;
  sharedTestAttemptsCefrC1: number;
}

export interface C1MigrationApplyResult {
  before: C1MigrationReport;
  journeyMergedWithExistingB2: number;
  journeyConvertedToB2: number;
  cardsUpdated: number;
  usersUpdated: number;
  testAttemptsUpdated: number;
  after: C1MigrationReport;
}

const B2_RECOMMENDED_TRACK = {
  code: "B2",
  labelEn: "CEFR B2 Track & Specialized Tracks (Business / Legal)",
  labelAr: "مسار B2 والمسارات المتخصصة (الأعمال والقانون)",
} as const;

function buildUserScopeFilter(userIds?: string[]) {
  return userIds && userIds.length > 0 ? { userId: { in: userIds } } : {};
}

function buildUserIdFilter(userIds?: string[]) {
  return userIds && userIds.length > 0 ? { id: { in: userIds } } : {};
}

function isC1String(value: unknown): boolean {
  return typeof value === "string" && value.trim().toUpperCase() === "C1";
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function buildTestAttemptC1Where(userIds?: string[]): Prisma.TestAttemptWhereInput {
  return {
    ...buildUserScopeFilter(userIds),
    OR: [
      { cefrLevel: { equals: "C1", mode: "insensitive" } },
      { trackKey: { equals: "C1", mode: "insensitive" } },
      { details: { path: ["recommendedTrack", "code"], equals: "C1" } },
      { details: { path: ["recommendedTrack", "code"], equals: "c1" } },
    ],
  };
}

export async function inspectC1Migration(
  prisma: PrismaClient,
  options?: C1MigrationOptions
): Promise<C1MigrationReport> {
  const userIds = options?.userIds;
  const userScope = buildUserScopeFilter(userIds);

  const [c1Journeys, cardsJourneyC1, usersCefrC1, matchingAttempts] =
    await Promise.all([
      prisma.journeyProgress.findMany({
        where: {
          ...userScope,
          level: { equals: "C1", mode: "insensitive" },
        },
        select: { userId: true },
      }),
      prisma.card.count({
        where: {
          ...userScope,
          category: { equals: "Journey: C1", mode: "insensitive" },
        },
      }),
      prisma.user.count({
        where: {
          ...buildUserIdFilter(userIds),
          cefrLevel: { equals: "C1", mode: "insensitive" },
        },
      }),
      prisma.testAttempt.findMany({
        where: buildTestAttemptC1Where(userIds),
        select: {
          id: true,
          cefrLevel: true,
          shareToken: true,
        },
      }),
    ]);

  const c1UserIds = Array.from(new Set(c1Journeys.map((row) => row.userId)));
  const existingB2Rows =
    c1UserIds.length > 0
      ? await prisma.journeyProgress.findMany({
          where: {
            userId: { in: c1UserIds },
            level: "B2",
          },
          select: { userId: true },
        })
      : [];
  const existingB2Set = new Set(existingB2Rows.map((row) => row.userId));

  const journeyC1WithExistingB2 = c1Journeys.filter((row) =>
    existingB2Set.has(row.userId)
  ).length;
  const journeyC1WithoutB2 = c1Journeys.length - journeyC1WithExistingB2;

  const cefrC1Attempts = matchingAttempts.filter((a) => isC1String(a.cefrLevel));
  const sharedTestAttemptsCefrC1 = matchingAttempts.filter(
    (a) => a.shareToken !== null
  ).length;

  return {
    journeyC1Total: c1Journeys.length,
    journeyC1WithExistingB2,
    journeyC1WithoutB2,
    cardsJourneyC1,
    usersCefrC1,
    testAttemptsCefrC1: cefrC1Attempts.length,
    testAttemptsTotalToUpdate: matchingAttempts.length,
    sharedTestAttemptsCefrC1,
  };
}

export async function applyC1Migration(
  prisma: PrismaClient,
  options?: C1MigrationOptions
): Promise<C1MigrationApplyResult> {
  const userIds = options?.userIds;
  const userScope = buildUserScopeFilter(userIds);
  const before = await inspectC1Migration(prisma, options);

  const c1Journeys = await prisma.journeyProgress.findMany({
    where: {
      ...userScope,
      level: { equals: "C1", mode: "insensitive" },
    },
    select: {
      id: true,
      userId: true,
      level: true,
      dailyTarget: true,
      isActive: true,
    },
  });

  let journeyMergedWithExistingB2 = 0;
  let journeyConvertedToB2 = 0;
  let cardsUpdated = 0;

  for (const c1Row of c1Journeys) {
    const perUserResult = await prisma.$transaction(async (tx) => {
      const existingB2 = await tx.journeyProgress.findUnique({
        where: {
          userId_level: {
            userId: c1Row.userId,
            level: "B2",
          },
        },
      });

      let merged = false;
      let converted = false;

      if (existingB2) {
        await tx.journeyProgress.update({
          where: { id: existingB2.id },
          data: {
            isActive: Boolean(existingB2.isActive || c1Row.isActive),
            dailyTarget: Math.max(existingB2.dailyTarget, c1Row.dailyTarget),
          },
        });
        await tx.journeyProgress.delete({
          where: { id: c1Row.id },
        });
        merged = true;
      } else {
        await tx.journeyProgress.create({
          data: {
            userId: c1Row.userId,
            level: "B2",
            progress: 0,
            dailyTarget: c1Row.dailyTarget,
            lastUnlock: null,
            isActive: c1Row.isActive,
          },
        });
        await tx.journeyProgress.delete({
          where: { id: c1Row.id },
        });
        converted = true;
      }

      const updatedCards = await tx.card.updateMany({
        where: {
          userId: c1Row.userId,
          category: { equals: "Journey: C1", mode: "insensitive" },
        },
        data: {
          category: "Journey: B2",
        },
      });

      return { merged, converted, cardsCount: updatedCards.count };
    });

    if (perUserResult.merged) journeyMergedWithExistingB2 += 1;
    if (perUserResult.converted) journeyConvertedToB2 += 1;
    cardsUpdated += perUserResult.cardsCount;
  }

  // Catch any Journey: C1 cards belonging to users without a JourneyProgress("C1") row
  const remainingCards = await prisma.card.updateMany({
    where: {
      ...userScope,
      category: { equals: "Journey: C1", mode: "insensitive" },
    },
    data: {
      category: "Journey: B2",
    },
  });
  cardsUpdated += remainingCards.count;

  const userUpdate = await prisma.user.updateMany({
    where: {
      ...buildUserIdFilter(userIds),
      cefrLevel: { equals: "C1", mode: "insensitive" },
    },
    data: {
      cefrLevel: "B2",
    },
  });

  const attemptsToUpdate = await prisma.testAttempt.findMany({
    where: buildTestAttemptC1Where(userIds),
    select: {
      id: true,
      cefrLevel: true,
      trackKey: true,
      details: true,
    },
  });

  let testAttemptsUpdated = 0;
  for (const attempt of attemptsToUpdate) {
    const updateData: Prisma.TestAttemptUpdateInput = {};
    let changed = false;

    if (isC1String(attempt.cefrLevel)) {
      updateData.cefrLevel = "B2";
      changed = true;
    }

    if (isC1String(attempt.trackKey)) {
      updateData.trackKey = "B2";
      changed = true;
    }

    if (isPlainRecord(attempt.details)) {
      const rec = attempt.details.recommendedTrack;
      if (isPlainRecord(rec) && isC1String(rec.code)) {
        updateData.details = {
          ...attempt.details,
          recommendedTrack: { ...B2_RECOMMENDED_TRACK },
        } as Prisma.InputJsonValue;
        changed = true;
      }
    }

    if (changed) {
      await prisma.testAttempt.update({
        where: { id: attempt.id },
        data: updateData,
      });
      testAttemptsUpdated += 1;
    }
  }

  const after = await inspectC1Migration(prisma, options);

  return {
    before,
    journeyMergedWithExistingB2,
    journeyConvertedToB2,
    cardsUpdated,
    usersUpdated: userUpdate.count,
    testAttemptsUpdated,
    after,
  };
}

function loadEnvIfNeeded() {
  if (process.env.DATABASE_URL) return;
  for (const file of [".env.local", ".env"]) {
    const fullPath = resolve(process.cwd(), file);
    if (existsSync(fullPath)) {
      loadDotEnv({ path: fullPath, override: false });
    }
  }
}

async function runCli() {
  const args = new Set(process.argv.slice(2));
  const shouldApply = args.has("--apply") && !args.has("--dry-run");

  loadEnvIfNeeded();
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("Missing DATABASE_URL in environment (.env.local / .env).");
    process.exit(1);
  }

  const endpointMarker =
    connectionString.match(/ep-[^-]+-[^-]+-\w+/)?.[0] ?? "configured";

  const pool = new pg.Pool({ connectionString, max: 3 });
  const adapter = new PrismaPg(pool);
  const prisma = new PrismaClient({
    adapter,
  } as ConstructorParameters<typeof PrismaClient>[0]);

  try {
    console.log(
      `[migrate-c1-to-b2] Mode: ${shouldApply ? "APPLY" : "DRY-RUN (read-only)"} | DB endpoint: ${endpointMarker}`
    );

    if (!shouldApply) {
      const report = await inspectC1Migration(prisma);
      console.log(JSON.stringify(report, null, 2));
      console.log(
        "[migrate-c1-to-b2] Dry-run complete. No data was modified."
      );
      return;
    }

    const result = await applyC1Migration(prisma);
    console.log(JSON.stringify(result, null, 2));
    console.log("[migrate-c1-to-b2] Migration applied successfully.");
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

const isEntrypoint =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  Boolean(process.argv[1]) &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (isEntrypoint) {
  runCli().catch((err) => {
    console.error("[migrate-c1-to-b2] Failed:", err);
    process.exit(1);
  });
}
