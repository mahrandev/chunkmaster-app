import { afterAll, describe, it, expect, beforeEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { checkAndUnlockAchievements } from "@/lib/achievements";

describe("Achievements System Tests", () => {
  let userId: string;

  beforeEach(async () => {
    // 1. Clean user-specific data from previous test run if any
    if (userId) {
      await prisma.userAchievement.deleteMany({ where: { userId } });
      await prisma.card.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }

    // 2. Insert seed achievements if not present (incremental/safe seeding)
    const achCount = await prisma.achievement.count();
    if (achCount === 0) {
      await prisma.achievement.createMany({
        data: [
          {
            key: "streak_7",
            nameEn: "Commitment Hero (7 Days)",
            nameAr: "بطل الالتزام (7 أيام)",
            descriptionEn: "Maintain a 7-day study streak",
            descriptionAr: "الحفاظ على Streak لمدة 7 أيام",
            icon: "Flame",
            type: "STREAK",
            targetValue: 7,
            updatedAt: new Date(),
          },
          {
            key: "vocab_100",
            nameEn: "Vocabulary Master (100 Words)",
            nameAr: "ملك المفردات (100 كلمة)",
            descriptionEn: "Learn 100 words in ChunkMaster",
            descriptionAr: "حفظ ودراسة 100 كلمة في ChunkMaster",
            icon: "BookOpen",
            type: "VOCAB",
            targetValue: 100,
            updatedAt: new Date(),
          },
          {
            key: "hard_50",
            nameEn: "Conqueror of Difficulties",
            nameAr: "قاهر الصعاب",
            descriptionEn: "Successfully review 50 hard cards",
            descriptionAr: "مراجعة 50 بطاقة صعبة بنجاح",
            icon: "ShieldAlert",
            type: "DIFFICULT",
            targetValue: 50,
            updatedAt: new Date(),
          },
        ],
      });
    }

    // 3. Create a test user
    const user = await prisma.user.create({
      data: {
        name: "Test User",
        email: `test-${Date.now()}-${Math.random()}@example.com`,
        currentStreak: 0,
        bestStreak: 0,
      },
    });
    userId = user.id;
  });

  it("should not unlock achievements if target thresholds are not met", async () => {
    const newlyUnlocked = await checkAndUnlockAchievements(userId);
    expect(newlyUnlocked.length).toBe(0);

    const userAchievements = await prisma.userAchievement.findMany({
      where: { userId },
    });
    expect(userAchievements.length).toBe(0);
  });

  it("should unlock streak achievements when current/best streak meets the target", async () => {
    // Update user's streak to 7
    await prisma.user.update({
      where: { id: userId },
      data: { currentStreak: 7, bestStreak: 7 },
    });

    const newlyUnlocked = await checkAndUnlockAchievements(userId);
    expect(newlyUnlocked.length).toBe(1);
    expect(newlyUnlocked[0].key).toBe("streak_7");

    // Verify it is written to the database
    const userAchievements = await prisma.userAchievement.findMany({
      where: { userId },
      include: { achievement: true },
    });
    expect(userAchievements.length).toBe(1);
    expect(userAchievements[0].achievement.key).toBe("streak_7");

    // Running it again should not unlock it again
    const runAgain = await checkAndUnlockAchievements(userId);
    expect(runAgain.length).toBe(0);
  });

  it("should unlock vocabulary achievements when words with reps > 0 reach threshold", async () => {
    // Add 100 studied cards for this user
    const cardsData = Array.from({ length: 100 }, (_, i) => ({
      userId,
      chunk: `word-${i}`,
      meaning: `meaning-${i}`,
      reps: 1,
      difficulty: 3.0,
      due: new Date(),
    }));

    await prisma.card.createMany({
      data: cardsData,
    });

    const newlyUnlocked = await checkAndUnlockAchievements(userId);
    expect(newlyUnlocked.length).toBe(1);
    expect(newlyUnlocked[0].key).toBe("vocab_100");

    const userAchievements = await prisma.userAchievement.findMany({
      where: { userId },
    });
    expect(userAchievements.length).toBe(1);
  });

  it("should unlock difficulties achievement when reviewed hard cards count reaches threshold", async () => {
    // Add 50 studied cards with difficulty >= 7.0
    const cardsData = Array.from({ length: 50 }, (_, i) => ({
      userId,
      chunk: `hard-${i}`,
      meaning: `meaning-${i}`,
      reps: 1,
      difficulty: 7.5,
      due: new Date(),
    }));

    await prisma.card.createMany({
      data: cardsData,
    });

    const newlyUnlocked = await checkAndUnlockAchievements(userId);
    expect(newlyUnlocked.length).toBe(1);
    expect(newlyUnlocked[0].key).toBe("hard_50");

    const userAchievements = await prisma.userAchievement.findMany({
      where: { userId },
    });
    expect(userAchievements.length).toBe(1);
  });

  afterAll(async () => {
    if (userId) {
      await prisma.userAchievement.deleteMany({ where: { userId } });
      await prisma.card.deleteMany({ where: { userId } });
      await prisma.user.deleteMany({ where: { id: userId } });
    }
  });
});
