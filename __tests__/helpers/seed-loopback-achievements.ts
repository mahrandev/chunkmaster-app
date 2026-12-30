import { ACHIEVEMENT_CATALOG } from "../../src/data/achievements-catalog";

export default async function seedLoopbackAchievements() {
  const target = new URL(process.env.DATABASE_URL ?? "about:blank");
  if (target.protocol !== "postgresql:" || target.host !== "127.0.0.1:56295" ||
      target.pathname !== "/postgres" || target.search || target.hash) {
    throw new Error("The fixture is restricted to the disposable study cluster.");
  }
  const { testPrisma } = await import("./test-prisma");
  try {
    await testPrisma.achievement.createMany({
      data: ACHIEVEMENT_CATALOG.map(({ key, nameEn, nameAr, descriptionEn, descriptionAr, icon, type, targetValue }) =>
        ({ key, nameEn, nameAr, descriptionEn, descriptionAr, icon, type, targetValue })),
      skipDuplicates: true,
    });
  } finally {
    await testPrisma.$disconnect();
  }
}
