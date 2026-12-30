import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import { CardForm } from "@/components/cards/card-form";

export const metadata: Metadata = {
  title: "Edit Flashcard",
  description: "Modify an existing flashcard in your ChunkMaster library.",
  robots: { index: false, follow: false },
};

interface EditCardPageProps {
  params: Promise<{ id: string }>;
}

export default async function EditCardPage({ params }: EditCardPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { id } = await params;
  const userId = session.user.id;

  // Fetch the card
  const card = await prisma.card.findUnique({
    where: { id },
  });

  // Verify ownership
  if (!card || card.userId !== userId) {
    notFound();
  }

  // Get unique categories for suggestions
  const categoriesRaw = await prisma.card.findMany({
    where: { userId, category: { not: null } },
    select: { category: true },
    distinct: ["category"],
  });

  const categories = categoriesRaw
    .map((c) => c.category!)
    .filter(Boolean)
    .sort();

  return (
    <CardForm
      initialData={card}
      categories={categories}
    />
  );
}
