import { prisma } from "@/lib/prisma";
import { getUserCompletionSnapshot } from "@/lib/completions";
import { computeEffectiveMaxUnlockedLevel, getLevelRank, resolveActiveCurriculumLevel } from "@/lib/active-level";
import type { CurriculumLevel } from "@/data/curriculum-levels";

function checkedLevel(raw: string | null) {
  if (raw === null) return "A1";
  const level = resolveActiveCurriculumLevel(raw);
  if (!level) throw new Error("Unknown practice level");
  return level;
}

export function practiceLevel(base: string | null, best: string | null,
  progress: Parameters<typeof computeEffectiveMaxUnlockedLevel>[1]): CurriculumLevel {
  const earned = computeEffectiveMaxUnlockedLevel(checkedLevel(base), progress);
  const previous = checkedLevel(best);
  return getLevelRank(earned) > getLevelRank(previous) ? earned : previous;
}

export async function readPracticeLevel(userId: string) {
  const [account, snapshot] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { cefrLevel: true, practiceRank: { select: { level: true } } },
    }),
    getUserCompletionSnapshot(userId),
  ]);
  return practiceLevel(account.cefrLevel, account.practiceRank?.level ?? null, snapshot.byLevel);
}
