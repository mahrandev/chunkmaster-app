import { config } from "dotenv";
config({ path: ".env.local" });
config();

import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { ACHIEVEMENT_CATALOG } from "../src/data/achievements-catalog";

const connectionString = process.env.DATABASE_URL!;
const pool = new pg.Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter } as ConstructorParameters<typeof PrismaClient>[0]);

async function main() {
  console.log("Seeding achievements into the database...");
  for (const item of ACHIEVEMENT_CATALOG) {
    const data = {
      nameEn: item.nameEn,
      nameAr: item.nameAr,
      descriptionEn: item.descriptionEn,
      descriptionAr: item.descriptionAr,
      icon: item.icon,
      type: item.type,
      targetValue: item.targetValue,
    };
    const achievement = await prisma.achievement.upsert({
      where: { key: item.key },
      update: data,
      create: { key: item.key, ...data },
    });
    console.log(`Upserted achievement: ${achievement.key}`);
  }
  console.log(`Achievements seeding complete (${ACHIEVEMENT_CATALOG.length} total).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
