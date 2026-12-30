import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { config as loadDotEnv } from "dotenv";
import { PrismaClient, type Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";

export const LEGACY_CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export const LEGACY_CEFR_CATEGORIES = [
  "Journey: A1",
  "Journey: A2",
  "Journey: B1",
  "Journey: B2",
  "Journey: C1",
] as const;

export function buildBrokenCardWhere(): Prisma.CardWhereInput {
  return {
    OR: [
      { example: { startsWith: "Learning the word:" } },
      {
        AND: [
          { category: { in: [...LEGACY_CEFR_CATEGORIES] } },
          { meaning: { contains: "Latin script letter" } },
        ],
      },
    ],
  };
}

export interface CardPreview {
  chunk: string;
  category: string | null;
  meaning: string;
  example: string | null;
  reps: number;
}

export interface LegacyCleanupReport {
  activeLegacyJourneyRows: Array<{
    level: string;
    progress: number;
    dailyTarget: number;
    isActive: boolean;
    lastUnlock: string | null;
  }>;
  totalLegacyJourneyRows: number;
  legacyCategoryCardsTotal: number;
  legacyCategoryCardsSample: CardPreview[];
  brokenCardsTotal: number;
  brokenCardsNonLegacyCategoryTotal: number;
  brokenCardsWithRepsTotal: number;
  brokenCardsSample: CardPreview[];
}

export interface LegacyCleanupApplyResult {
  before: LegacyCleanupReport;
  deactivatedJourneyRows: number;
  deletedBrokenCards: number;
  after: LegacyCleanupReport;
}

export interface FullCefrPurgeResult {
  before: LegacyCleanupReport;
  deletedJourneyRows: number;
  deletedLegacyCards: number;
  after: LegacyCleanupReport;
}

function toCardPreview(c: {
  chunk: string;
  category: string | null;
  meaning: string;
  example: string | null;
  reps: number;
}): CardPreview {
  return {
    chunk: c.chunk,
    category: c.category,
    meaning: c.meaning.slice(0, 80),
    example: c.example ? c.example.slice(0, 80) : null,
    reps: c.reps,
  };
}

export async function inspectLegacyCleanup(
  prisma: PrismaClient
): Promise<LegacyCleanupReport> {
  const brokenWhere = buildBrokenCardWhere();
  const [
    activeLegacyJourneyRows,
    totalLegacyJourneyRows,
    legacyCategoryCardsTotal,
    legacyCategoryCardsRaw,
    brokenCardsRaw,
  ] = await Promise.all([
    prisma.journeyProgress.findMany({
      where: { level: { in: [...LEGACY_CEFR_LEVELS] }, isActive: true },
      select: {
        level: true,
        progress: true,
        dailyTarget: true,
        isActive: true,
        lastUnlock: true,
      },
    }),
    prisma.journeyProgress.count({
      where: { level: { in: [...LEGACY_CEFR_LEVELS] } },
    }),
    prisma.card.count({
      where: { category: { in: [...LEGACY_CEFR_CATEGORIES] } },
    }),
    prisma.card.findMany({
      where: { category: { in: [...LEGACY_CEFR_CATEGORIES] } },
      take: 20,
      orderBy: { createdAt: "desc" },
      select: {
        chunk: true,
        category: true,
        meaning: true,
        example: true,
        reps: true,
      },
    }),
    prisma.card.findMany({
      where: brokenWhere,
      orderBy: { createdAt: "desc" },
      select: {
        chunk: true,
        category: true,
        meaning: true,
        example: true,
        reps: true,
      },
    }),
  ]);

  const legacyCatSet = new Set<string>(LEGACY_CEFR_CATEGORIES);
  const brokenCardsNonLegacyCategoryTotal = brokenCardsRaw.filter(
    (c) => !c.category || !legacyCatSet.has(c.category)
  ).length;
  const brokenCardsWithRepsTotal = brokenCardsRaw.filter((c) => c.reps > 0).length;

  return {
    activeLegacyJourneyRows,
    totalLegacyJourneyRows,
    legacyCategoryCardsTotal,
    legacyCategoryCardsSample: legacyCategoryCardsRaw.map(toCardPreview),
    brokenCardsTotal: brokenCardsRaw.length,
    brokenCardsNonLegacyCategoryTotal,
    brokenCardsWithRepsTotal,
    brokenCardsSample: brokenCardsRaw.slice(0, 25).map(toCardPreview),
  };
}

export async function applyLegacyCleanup(
  prisma: PrismaClient
): Promise<LegacyCleanupApplyResult> {
  const before = await inspectLegacyCleanup(prisma);

  const [journeyRes, cardRes] = await prisma.$transaction([
    prisma.journeyProgress.updateMany({
      where: { level: { in: [...LEGACY_CEFR_LEVELS] }, isActive: true },
      data: { isActive: false },
    }),
    prisma.card.deleteMany({
      where: buildBrokenCardWhere(),
    }),
  ]);

  const after = await inspectLegacyCleanup(prisma);

  return {
    before,
    deactivatedJourneyRows: journeyRes.count,
    deletedBrokenCards: cardRes.count,
    after,
  };
}

export async function applyFullCefrPurge(
  prisma: PrismaClient
): Promise<FullCefrPurgeResult> {
  const before = await inspectLegacyCleanup(prisma);

  const [journeyRes, cardRes] = await prisma.$transaction([
    prisma.journeyProgress.deleteMany({
      where: { level: { in: [...LEGACY_CEFR_LEVELS] } },
    }),
    prisma.card.deleteMany({
      where: { category: { in: [...LEGACY_CEFR_CATEGORIES] } },
    }),
  ]);

  const after = await inspectLegacyCleanup(prisma);

  return {
    before,
    deletedJourneyRows: journeyRes.count,
    deletedLegacyCards: cardRes.count,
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
  const purgeAllCefr = args.has("--purge-all-cefr");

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
      `[cleanup-legacy-cefr-journey] Mode: ${shouldApply ? "APPLY" : "DRY-RUN (read-only)"}${purgeAllCefr ? " [PURGE_ALL_CEFR]" : ""} | DB endpoint: ${endpointMarker}`
    );

    if (!shouldApply) {
      const report = await inspectLegacyCleanup(prisma);
      console.log(JSON.stringify(report, null, 2));
      console.log(
        "[cleanup-legacy-cefr-journey] Dry-run complete. No data was modified."
      );
      return;
    }

    const result = purgeAllCefr
      ? await applyFullCefrPurge(prisma)
      : await applyLegacyCleanup(prisma);
    console.log(JSON.stringify(result, null, 2));
    console.log("[cleanup-legacy-cefr-journey] Cleanup applied successfully.");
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
    console.error("[cleanup-legacy-cefr-journey] Failed:", err);
    process.exit(1);
  });
}
