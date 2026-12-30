import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { calculateNextReview, type CardSRSFields, type Rating } from "@/lib/srs";
import { z } from "zod";
import { todayString } from "@/lib/utils";
import { handleApiError } from "@/lib/error-handler";
import { updateUserStreak } from "@/lib/streak";
import { awardXP } from "@/lib/xp";


const reviewSchema = z.object({
  cardId: z.string().min(1, "Card ID is required"),
  rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  mode: z.enum(["due", "all", "rescue"]).optional().default("due"),
  durationMinutes: z.number().min(0.01).max(2).optional().default(0.05),
});

function toSRSFields(card: CardSRSFields): CardSRSFields {
  return {
    fsrsState: card.fsrsState,
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays: card.elapsedDays,
    scheduledDays: card.scheduledDays,
    reps: card.reps,
    lapses: card.lapses,
    learningSteps: card.learningSteps,
    due: card.due,
    lastReview: card.lastReview,
  };
}

function srsSnapshot(fields: CardSRSFields): Prisma.JsonObject {
  return {
    fsrsState: fields.fsrsState,
    stability: fields.stability,
    difficulty: fields.difficulty,
    elapsedDays: fields.elapsedDays,
    scheduledDays: fields.scheduledDays,
    reps: fields.reps,
    lapses: fields.lapses,
    learningSteps: fields.learningSteps,
    due: new Date(fields.due).toISOString(),
    lastReview: fields.lastReview ? new Date(fields.lastReview).toISOString() : null,
  };
}

function toJsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

// POST /api/cards/review — Submit a card review rating
export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    let body: unknown;
    try {
      body = await readApiJson(req);
    } catch {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success)
      return NextResponse.json({ error: "Invalid data", details: parsed.error.flatten() }, { status: 400 });

    const { cardId, rating, durationMinutes } = parsed.data;

    const reviewTxResult = await prisma.$transaction(async (tx) => {
      const card = await tx.card.findUnique({
        where: { id: cardId },
        select: {
          userId: true, updatedAt: true, fsrsState: true, stability: true,
          difficulty: true, elapsedDays: true, scheduledDays: true, reps: true,
          lapses: true, learningSteps: true, due: true, lastReview: true,
        },
      });
      if (!card) return { status: "not_found" as const };
      if (card.userId !== session.user.id) return { status: "forbidden" as const };

      const reviewedAt = new Date();
      if (card.lastReview && reviewedAt.getTime() - card.lastReview.getTime() < 1000) {
        return { status: "conflict" as const };
      }

      const previousSRS = toSRSFields(card);
      const newSRS = calculateNextReview(previousSRS, rating as Rating, reviewedAt);
      const nextState = srsSnapshot(newSRS.card);

      const [updatedCard] = await tx.card.updateManyAndReturn({
        where: {
          id: cardId,
          userId: session.user.id,
          updatedAt: card.updatedAt,
        },
        data: {
          fsrsState: newSRS.card.fsrsState,
          stability: newSRS.card.stability,
          difficulty: newSRS.card.difficulty,
          elapsedDays: newSRS.card.elapsedDays,
          scheduledDays: newSRS.card.scheduledDays,
          reps: newSRS.card.reps,
          lapses: newSRS.card.lapses,
          learningSteps: newSRS.card.learningSteps,
          due: newSRS.card.due,
          lastReview: newSRS.card.lastReview,
        },
      });

      if (!updatedCard) {
        return { status: "conflict" as const };
      }

      const createdLog = await tx.reviewLog.create({
        select: { id: true },
        data: {
          userId: session.user.id,
          cardId,
          rating,
          reviewedAt,
          previousState: srsSnapshot(previousSRS),
          nextState,
          fsrsLog: toJsonValue(newSRS.log),
        },
      });

      const date = todayString();
      const updatedStat = await tx.studyStat.upsert({
        select: { id: true, cardsStudied: true, cleanBonusAwarded: true },
        where: {
          userId_date: {
            userId: session.user.id,
            date,
          },
        },
        update: {
          cardsStudied: { increment: 1 },
          correctCount: { increment: rating >= 2 ? 1 : 0 },
          sessionMinutes: { increment: durationMinutes },
        },
        create: {
          userId: session.user.id,
          date,
          cardsStudied: 1,
          correctCount: rating >= 2 ? 1 : 0,
          sessionMinutes: durationMinutes,
          cleanBonusAwarded: false,
        },
      });

      // Award 1 XP for reviewing the card
      await awardXP(session.user.id, 1, "card_review", tx);

      let cleanBonusAwardedNow = false;
      if (!updatedStat.cleanBonusAwarded) {
        const remaining = await tx.card.findFirst({
          select: { due: true },
          orderBy: { due: "asc" },
          where: {
            userId: session.user.id,
            due: { lte: new Date() },
          },
        });

        if (!remaining) {
          // Award +5 XP clean bonus
          await awardXP(session.user.id, 5, "clean_bonus", tx);
          
          await tx.studyStat.update({
            where: { id: updatedStat.id },
            data: { cleanBonusAwarded: true },
          });

          cleanBonusAwardedNow = true;
        }
      }

      return {
        status: "ok" as const,
        updatedCard,
        updatedStat,
        cleanBonusAwardedNow,
        reviewLogId: createdLog.id,
      };
    }, { maxWait: 8_000 });

    if (reviewTxResult.status === "not_found") {
      return NextResponse.json({ error: "Card not found" }, { status: 404 });
    }
    if (reviewTxResult.status === "forbidden") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (reviewTxResult.status === "conflict") {
      return NextResponse.json(
        { error: "Review conflict; reload card and retry" },
        { status: 409 }
      );
    }

    // Update current and best streaks in the database only on first study of the day
    try {
      if (reviewTxResult.updatedStat.cardsStudied === 1) {
        await updateUserStreak(session.user.id);
      }
    } catch {
      console.error("Failed to update user streak during review submission.");
    }

    return NextResponse.json({
      card: reviewTxResult.updatedCard,
      due: reviewTxResult.updatedCard.due,
      scheduledDays: reviewTxResult.updatedCard.scheduledDays,
      xpAwarded: 1 + (reviewTxResult.cleanBonusAwardedNow ? 5 : 0),
      reviewLogId: reviewTxResult.reviewLogId,
    });
  } catch (error) {
    return handleApiError(error, "Failed to submit card review");
  }
}
