import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { Metadata } from "next";
import { CardsClient } from "./cards-client";
import { CardsGuestClient } from "./cards-guest-client";

export const metadata: Metadata = {
  title: "Card Library",
  description: "Browse, search, and manage your spaced repetition vocabulary flashcards.",
  robots: { index: false, follow: false },
};

const PAGE_SIZE = 24;

export default async function CardsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const session = await auth();

  // Guest mode — client component reads from Dexie
  if (!session?.user?.id) {
    return <CardsGuestClient />;
  }

  const userId = session.user.id;
  const params = await searchParams;

  // Read filter and page params from URL
  const query = typeof params.q === "string" ? params.q : "";
  const category = typeof params.cat === "string" ? params.cat : "All";
  const wordType = typeof params.type === "string" ? params.type : "All";
  const dueFilter = typeof params.due === "string" ? params.due : "All";
  const page = typeof params.page === "string" ? Math.max(parseInt(params.page, 10), 1) : 1;

  // Build dynamic WHERE clause
  const where: Record<string, unknown> = { userId };
  if (query) {
    where.OR = [
      { chunk: { contains: query, mode: "insensitive" } },
      { meaning: { contains: query, mode: "insensitive" } },
    ];
  }
  if (category !== "All") where.category = category;
  if (wordType !== "All") where.wordType = wordType;
  if (dueFilter === "Due") where.due = { lte: new Date() };
  if (dueFilter === "New") where.reps = 0;

  // Fetch total count, paginated rows, and categories
  const [totalCount, rows, categoriesRaw] = await Promise.all([
    prisma.card.count({ where }),
    prisma.card.findMany({
      where,
      orderBy: [
        { chunk: "asc" },
        { id: "asc" },
      ],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.card.findMany({
      where: { userId, category: { not: null } },
      select: { category: true },
      distinct: ["category"],
    }),
  ]);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);

  const categories = categoriesRaw
    .map((c) => c.category!)
    .filter(Boolean)
    .sort();

  const serializedCards = rows.map((card) => ({
    ...card,
    due: card.due.toISOString(),
    lastReview: card.lastReview?.toISOString() || null,
    createdAt: card.createdAt.toISOString(),
    updatedAt: card.updatedAt.toISOString(),
  }));

  return (
    <CardsClient
      initialCards={serializedCards}
      categories={categories}
      currentPage={page}
      totalPages={totalPages}
      totalCount={totalCount}
    />
  );
}

