import type { Metadata } from "next";
import { StudyClient } from "./study-client";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Study Session",
  description: "Review your due flashcards with spaced repetition.",
  robots: { index: false, follow: false },
};

export default async function StudyPage() {
  const session = await auth();

  // Guest mode — client component reads categories from Dexie
  if (!session?.user?.id) {
    return <StudyClient isGuest={true} />;
  }

  const userId = session.user.id;
  const now = new Date();

  // Retain the null group for totals, but exclude it from the filter list.
  const groups = await prisma.$queryRaw<
    Array<{ category: string | null; total: number; due: number; rescue: number }>
  >`
    SELECT "category", count(*)::int AS total,
      count(*) FILTER (WHERE "due" <= ${now})::int AS due,
      count(*) FILTER (WHERE "lapses" > 0 OR "difficulty" >= 7
        OR ("reps" > 0 AND "stability" < 10))::int AS rescue
    FROM "Card" WHERE "userId" = ${userId}
    GROUP BY "category"
  `;
  let totalCards = 0, dueCards = 0, rescueCards = 0;
  const categories = [];
  for (const group of groups) {
    totalCards += group.total;
    dueCards += group.due;
    rescueCards += group.rescue;
    if (group.category) categories.push({ name: group.category, total: group.total, due: group.due });
  }
  categories.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

  return (
    <StudyClient
      categories={categories}
      totalCards={totalCards}
      dueCards={dueCards}
      rescueCards={rescueCards}
    />
  );
}
