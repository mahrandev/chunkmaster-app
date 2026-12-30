import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { runtimeDatabaseUrl } from "./database-url";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const defaultMax = process.env.VERCEL === "1" ? 3 : 5;
  const max = Number(process.env.DATABASE_POOL_MAX ?? defaultMax);
  const pool = new pg.Pool({
    connectionString: runtimeDatabaseUrl(process.env.DATABASE_URL!),
    max: Number.isSafeInteger(max) && max > 0 ? max : defaultMax,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: 10_000,
  });
  const adapter = new PrismaPg(pool);
  return new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0]);
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

globalForPrisma.prisma = prisma;
