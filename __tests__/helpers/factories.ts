import { randomUUID } from "crypto";
import { Prisma } from "@prisma/client";

import { cleanupTestData, testPrisma } from "./test-prisma";

export function uniqueTestId(prefix: string) {
  return `${prefix}-${randomUUID()}`;
}

export async function createUniqueTestUser(
  overrides: Partial<Prisma.UserCreateInput> = {}
) {
  const id = typeof overrides.id === "string" ? overrides.id : uniqueTestId("user");
  return testPrisma.user.create({
    data: {
      id,
      email: `test-${id}@chunkmaster-test.invalid`,
      name: "Test User",
      emailVerified: new Date("2024-01-01T00:00:00.000Z"),
      ...overrides,
    },
  });
}

export async function createUniqueTestBook(
  options: Partial<Omit<Prisma.BookCreateInput, "chapters">> & {
    chapterParagraphs?: string[][];
  } = {}
) {
  const id = typeof options.id === "string" ? options.id : uniqueTestId("book");
  const { chapterParagraphs: providedChapterParagraphs, ...bookOverrides } = options;
  const chapterParagraphs = providedChapterParagraphs ?? [
    ["Paragraph 1", "Paragraph 2"],
    ["Paragraph 3", "Paragraph 4"],
  ];

  return testPrisma.book.create({
    data: {
      id,
      titleEn: "Test Book",
      titleAr: "كتاب اختباري",
      author: "ChunkMaster Test",
      difficulty: "B1",
      genre: "Tests",
      genreAr: "اختبارات",
      category: "Testing",
      pagesCount: chapterParagraphs.length,
      descriptionEn: "A deterministic reading item for tests.",
      descriptionAr: "عنصر قراءة ثابت للاختبارات.",
      type: "BOOK",
      ...bookOverrides,
      chapters: {
        create: chapterParagraphs.map((paragraphs, index) => ({
          chapterIndex: index,
          titleEn: `Chapter ${index + 1}`,
          titleAr: `الفصل ${index + 1}`,
          paragraphs,
        })),
      },
    },
  });
}

export async function createUniqueTestAchievement(
  overrides: Partial<Prisma.AchievementCreateInput> = {}
) {
  const key = typeof overrides.key === "string" ? overrides.key : uniqueTestId("achievement");
  return testPrisma.achievement.create({
    data: {
      key,
      nameEn: "Test Achievement",
      nameAr: "إنجاز اختباري",
      descriptionEn: "Unlocked by deterministic tests.",
      descriptionAr: "يتم فتحه بواسطة اختبارات ثابتة.",
      icon: "Trophy",
      type: "TEST",
      targetValue: 1,
      ...overrides,
    },
  });
}

export async function createTestXpEvent(
  data: Omit<Prisma.XpEventUncheckedCreateInput, "id"> & { id?: string }
) {
  return testPrisma.xpEvent.create({ data });
}

export async function cleanupTestArtifacts(input: {
  userIds?: string[];
  bookIds?: string[];
  chunks?: string[];
  achievementKeys?: string[];
}) {
  if (input.chunks?.length) {
    await testPrisma.aiExplanation.deleteMany({ where: { chunk: { in: input.chunks } } });
    await testPrisma.card.deleteMany({ where: { chunk: { in: input.chunks } } });
  }

  if (input.userIds?.length) {
    for (const userId of input.userIds) {
      await cleanupTestData(userId);
    }
  }

  if (input.bookIds?.length) {
    await testPrisma.book.deleteMany({ where: { id: { in: input.bookIds } } });
  }

  if (input.achievementKeys?.length) {
    await testPrisma.achievement.deleteMany({ where: { key: { in: input.achievementKeys } } });
  }
}
