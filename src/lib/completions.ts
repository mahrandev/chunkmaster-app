import { prisma } from "@/lib/prisma";
import { SPECIALIZED_BOOKS } from "@/data/specialized-books";
import { HIDDEN_READING_ITEM_IDS } from "@/features/reading/library-visibility";

const SPECIALIZED_CATEGORIES = SPECIALIZED_BOOKS.map((book) => book.categoryName);
import {
  ALL_ESSENTIAL_AND_CEFR_JOURNEY_CATEGORIES,
  ALL_ESSENTIAL_AND_CEFR_JOURNEY_LEVELS,
  countEssentialBookCardsFromCategories,
  mergeUserCompletions,
  type LessonCompletionRowInput,
  type ReadingCompletionRowInput,
} from "./completions-merge";

export {
  mergeUserCompletions,
  type LessonCompletionRowInput,
  type ReadingCompletionRowInput,
};

export async function getUserCompletionSnapshot(userId: string) {
  const [lessonRows, readingRows, journeyProgress, passedBookExams, cardGroups] =
    await Promise.all([
      prisma.userLessonCompletion.findMany({
        where: { userId },
        orderBy: { completedAt: "desc" },
        select: {
          contentType: true,
          contentId: true,
          level: true,
          score: true,
          completedAt: true,
        },
      }),
      prisma.readingProgress.findMany({
        where: {
          userId,
          itemId: { notIn: [...HIDDEN_READING_ITEM_IDS] },
          OR: [
            { maxProgressPercentage: { gte: 100 } },
            { progressPercentage: { gte: 100 } },
          ],
        },
        select: {
          itemId: true,
          itemType: true,
          progressPercentage: true,
          maxProgressPercentage: true,
          updatedAt: true,
        },
      }),
      typeof prisma.journeyProgress?.findMany === "function"
        ? prisma.journeyProgress.findMany({
            where: {
              userId,
              level: { in: [...ALL_ESSENTIAL_AND_CEFR_JOURNEY_LEVELS] },
            },
            select: {
              level: true,
              progress: true,
              updatedAt: true,
            },
          })
        : Promise.resolve([]),
      typeof prisma.testAttempt?.findMany === "function"
        ? prisma.testAttempt.findMany({
            where: {
              userId,
              testType: "JOURNEY_BOOK",
              overallScore: { gte: 70 },
            },
            select: {
              trackKey: true,
              overallScore: true,
              createdAt: true,
            },
          })
        : Promise.resolve([]),
      typeof prisma.card?.groupBy === "function"
        ? prisma.card.groupBy({
            by: ["category"],
            where: {
              userId,
              category: {
                in: [
                  ...ALL_ESSENTIAL_AND_CEFR_JOURNEY_CATEGORIES,
                  ...SPECIALIZED_CATEGORIES,
                ],
              },
            },
            _count: { _all: true },
          })
        : Promise.resolve([]),
    ]);

  const specializedCategorySet = new Set(SPECIALIZED_CATEGORIES);
  const specializedCardCount = cardGroups.reduce(
    (sum, group) =>
      group.category && specializedCategorySet.has(group.category)
        ? sum + group._count._all
        : sum,
    0
  );
  const careerUnitCompletionCount = lessonRows.filter(
    (row) => row.contentType === "CAREER_UNIT"
  ).length;

  const { bookCardCounts, cefrCardCounts } = countEssentialBookCardsFromCategories(
    cardGroups.map((group) => ({
      category: group.category,
      count: group._count._all,
    }))
  );

  const snapshot = mergeUserCompletions(lessonRows, readingRows, {
    journeyProgress,
    passedBookExams,
    bookCardCounts,
    cefrCardCounts,
  });

  return {
    ...snapshot,
    rawLessonRows: lessonRows,
    journeyActiveCount:
      journeyProgress.filter((j) => j.progress > 0).length +
      careerUnitCompletionCount +
      specializedCardCount,
  };
}