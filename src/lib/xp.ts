import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { revalidateTag } from "next/cache";

export interface AwardXpOptions {
  sourceType?: string;
  sourceId?: string;
  dedupeKey?: string;
}

export interface AwardXpResult {
  awarded: boolean;
  amount: number;
}

export async function awardXP(
  userId: string,
  amount: number,
  reason: string,
  tx?: Prisma.TransactionClient,
  options: AwardXpOptions = {}
): Promise<AwardXpResult> {
  if (amount <= 0) return { awarded: false, amount: 0 }; // safety guard

  const execute = async (client: Prisma.TransactionClient) => {
    if (options.dedupeKey) {
      const createResult = await client.xpEvent.createMany({
        data: [
          {
            userId,
            amount,
            reason,
            sourceType: options.sourceType ?? null,
            sourceId: options.sourceId ?? null,
            dedupeKey: options.dedupeKey,
          },
        ],
        skipDuplicates: true,
      });

      if (createResult.count === 0) {
        return { awarded: false, amount: 0 };
      }

      await client.user.update({
        select: { id: true },
        where: { id: userId },
        data: {
          xp: { increment: amount },
          ...(options.sourceType === "DISCORD_SPEAKING" && { speakingDays: { increment: 1 } }),
        },
      });

      return { awarded: true, amount };
    }

    // 1. Increment User XP
    await client.user.update({
      select: { id: true },
      where: { id: userId },
      data: { xp: { increment: amount } },
    });
    
    // 2. Log XpEvent
    await client.xpEvent.create({
      select: { id: true },
      data: {
        userId,
        amount,
        reason,
        sourceType: options.sourceType ?? null,
        sourceId: options.sourceId ?? null,
        dedupeKey: options.dedupeKey ?? null,
      },
    });

    return { awarded: true, amount };
  };

  let result: AwardXpResult;
  if (tx) {
    result = await execute(tx);
  } else {
    result = await prisma.$transaction(execute);
  }

  // Routine reviews use the short leaderboard TTL. Personal XP is always read live.
  if (!result.awarded || reason === "card_review" || reason === "clean_bonus") return result;

  try {
    revalidateTag("leaderboard", "max");
  } catch {
    // Fail-safe for non-Next environments like tests
  }

  return result;
}
