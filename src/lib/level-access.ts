import { cookies } from "next/headers";
import type {
  CurriculumLevel,
  LevelCompletionSummary,
} from "@/data/curriculum-levels";
import { prisma } from "@/lib/prisma";
import { getUserCompletionSnapshot } from "@/lib/completions";
import { isStaffUser } from "@/lib/staff-access";
import {
  ACTIVE_LEVEL_COOKIE,
  UNLOCKED_LEVEL_COOKIE,
  clampToUnlockedLevel,
  computeEffectiveMaxUnlockedLevel,
  getLevelRank,
  resolveActiveCurriculumLevel,
} from "@/lib/active-level";

export interface ServerLevelAccess {
  maxUnlockedLevel: CurriculumLevel;
  activeLevel: CurriculumLevel;
  hasChosenLevel: boolean;
  isStaff: boolean;
}

/**
 * Resolves the user's or guest's highest unlocked curriculum level and clamped active level.
 * Never imports into client components (`cookies()` & Prisma are server-only).
 */
export async function getServerLevelAccess(options?: {
  userId?: string | null;
  email?: string | null;
  dbCefrLevel?: string | null;
  byLevel?: Record<CurriculumLevel, LevelCompletionSummary>;
  checkPromotionForTarget?: CurriculumLevel | null;
}): Promise<ServerLevelAccess> {
  const cookieStore = await cookies();
  const cookieActive = resolveActiveCurriculumLevel(
    cookieStore.get(ACTIVE_LEVEL_COOKIE)?.value
  );
  const cookieUnlocked = resolveActiveCurriculumLevel(
    cookieStore.get(UNLOCKED_LEVEL_COOKIE)?.value
  );

  const userId = options?.userId ?? null;
  if (!userId) {
    const maxUnlockedLevel = cookieUnlocked ?? cookieActive ?? "A1";
    const activeLevel = clampToUnlockedLevel(cookieActive, maxUnlockedLevel);
    return {
      maxUnlockedLevel,
      activeLevel,
      hasChosenLevel: Boolean(cookieUnlocked || cookieActive),
      isStaff: false,
    };
  }

  const isStaff = await isStaffUser({ userId, email: options?.email });

  let rawCefr: string | null | undefined = options?.dbCefrLevel;
  if (options === undefined || !("dbCefrLevel" in options)) {
    const userRow =
      typeof prisma.user?.findUnique === "function"
        ? await prisma.user.findUnique({
            where: { id: userId },
            select: { cefrLevel: true },
          })
        : null;
    rawCefr = userRow?.cefrLevel ?? null;
  }

  const resolvedDbLevel = resolveActiveCurriculumLevel(rawCefr);
  if (isStaff) {
    return {
      maxUnlockedLevel: "B2",
      activeLevel: cookieActive ?? resolvedDbLevel ?? "A1",
      hasChosenLevel: true,
      isStaff: true,
    };
  }

  const baseLevel: CurriculumLevel = resolvedDbLevel ?? "A1";

  let resolvedByLevel = options?.byLevel;
  if (
    !resolvedByLevel &&
    options?.checkPromotionForTarget &&
    getLevelRank(options.checkPromotionForTarget) > getLevelRank(baseLevel)
  ) {
    const snapshot = await getUserCompletionSnapshot(userId);
    resolvedByLevel = snapshot.byLevel;
  }

  const maxUnlockedLevel = computeEffectiveMaxUnlockedLevel(
    baseLevel,
    resolvedByLevel
  );
  const activeLevel = cookieActive
    ? clampToUnlockedLevel(cookieActive, maxUnlockedLevel)
    : maxUnlockedLevel;

  return {
    maxUnlockedLevel,
    activeLevel,
    hasChosenLevel: Boolean(resolvedDbLevel || cookieActive || cookieUnlocked),
    isStaff: false,
  };
}
