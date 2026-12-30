import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/error-handler";

// GET /api/categories — Get unique categories for the user
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const result = await prisma.card.findMany({
      where: {
        userId: session.user.id,
        category: { not: null },
      },
      select: { category: true },
      distinct: ["category"],
      orderBy: { category: "asc" },
    });

    const categories = result
      .map((r) => r.category)
      .filter((c): c is string => !!c && c.trim() !== "");

    return NextResponse.json({ categories });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve categories");
  }
}
