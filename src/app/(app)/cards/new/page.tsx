import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { CardForm } from "@/components/cards/card-form";

export const metadata: Metadata = {
  title: "Add New Card",
  description: "Create a new spaced repetition card in ChunkMaster.",
  robots: { index: false, follow: false },
};

export default async function NewCardPage() {
  const session = await auth();

  // Guest mode — no categories from DB, use default list only
  if (!session?.user?.id) {
    return <CardForm categories={[]} isGuest />;
  }

  const userId = session.user.id;

  const categoriesRaw = await prisma.card.findMany({
    where: { userId, category: { not: null } },
    select: { category: true },
    distinct: ["category"],
  });

  const categories = categoriesRaw
    .map((c) => c.category!)
    .filter(Boolean)
    .sort();

  return <CardForm categories={categories} />;
}
