import { rejectUnsafeWrite } from "@/lib/api-write";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { todayString } from "@/lib/utils";
import { awardXP } from "@/lib/xp";
import { handleApiError } from "@/lib/error-handler";

export async function POST(req: Request) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    const xpAwarded = await prisma.$transaction(async (tx) => {
      const today = todayString();
      const result = await tx.user.updateMany({
        where: {
          id: userId,
          OR: [{ lastLoginDate: null }, { NOT: { lastLoginDate: today } }],
        },
        data: { lastLoginDate: today },
      });

      if (result.count === 0) {
        return 0;
      }

      await awardXP(userId, 5, "daily_login", tx);
      return 5;
    });

    return NextResponse.json({ success: true, xpAwarded });
  } catch (error) {
    return handleApiError(error, "Failed to process daily login");
  }
}
