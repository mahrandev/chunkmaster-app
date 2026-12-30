import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { getUserCompletionSnapshot } from "@/lib/completions";
import {
  buildActiveLevelCookieHeader,
  buildUnlockedLevelCookieHeader,
  computeEffectiveMaxUnlockedLevel,
  getLevelRank,
  isLevelUnlocked,
  resolveActiveCurriculumLevel,
} from "@/lib/active-level";
import { isStaffUser } from "@/lib/staff-access";

const updateLevelSchema = z.object({
  level: z.enum(["A1", "A2", "B1", "B2"]),
});

// PATCH /api/user/level — Persist active curriculum level (A1..B2) without downgrading unlocked level
export async function PATCH(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await readApiJson(req);
    } catch {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }

    const parsed = updateLevelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid curriculum level", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { level } = parsed.data;
    const userId = session.user.id;

    const isStaff = await isStaffUser({ userId, email: session.user.email });
    if (isStaff) {
      const response = NextResponse.json(
        { level, maxUnlockedLevel: "B2", isStaff: true },
        { status: 200 }
      );
      response.headers.append("Set-Cookie", buildActiveLevelCookieHeader(level));
      return response;
    }

    const existingUser =
      typeof prisma.user?.findUnique === "function"
        ? await prisma.user.findUnique({
            where: { id: userId },
            select: { cefrLevel: true },
          })
        : null;

    const hadDbCefr = Boolean(resolveActiveCurriculumLevel(existingUser?.cefrLevel));
    const baseUnlocked =
      resolveActiveCurriculumLevel(existingUser?.cefrLevel) ?? "A1";
    let effectiveMax = baseUnlocked;

    if (!isLevelUnlocked(level, baseUnlocked)) {
      if (
        typeof prisma.userLessonCompletion?.findMany === "function" &&
        typeof prisma.readingProgress?.findMany === "function"
      ) {
        const snapshot = await getUserCompletionSnapshot(userId);
        effectiveMax = computeEffectiveMaxUnlockedLevel(
          baseUnlocked,
          snapshot.byLevel
        );
      }

      if (!isLevelUnlocked(level, effectiveMax)) {
        return NextResponse.json(
          { error: "Level locked", maxUnlockedLevel: effectiveMax },
          { status: 403 }
        );
      }
    }

    const nextMaxUnlocked =
      getLevelRank(level) > getLevelRank(effectiveMax) ? level : effectiveMax;

    if (!hadDbCefr || getLevelRank(nextMaxUnlocked) > getLevelRank(baseUnlocked)) {
      await prisma.user.update({
        where: { id: userId },
        data: {
          cefrLevel: nextMaxUnlocked,
          cefrUpdatedAt: new Date(),
        },
      });
    }

    const response = NextResponse.json(
      { level, maxUnlockedLevel: nextMaxUnlocked },
      { status: 200 }
    );
    response.headers.append("Set-Cookie", buildActiveLevelCookieHeader(level));
    response.headers.append(
      "Set-Cookie",
      buildUnlockedLevelCookieHeader(nextMaxUnlocked)
    );
    return response;
  } catch (error) {
    return handleApiError(error, "Failed to update active curriculum level");
  }
}
