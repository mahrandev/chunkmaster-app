import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { todayString } from "@/lib/utils";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const undoSchema = z.object({
  cardId: z.string().min(1, "Card ID is required"),
  reviewLogId: z.string().min(1).optional(),
  wasCorrect: z.boolean(),
  durationMinutes: z.number().min(0).max(2).optional().default(0.05),
});

interface PreviousCardState {
  fsrsState: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  learningSteps: number;
  due: string;
  lastReview: string | null;
}

function isValidPreviousState(val: unknown): val is PreviousCardState {
  if (!val || typeof val !== "object" || Array.isArray(val)) return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.fsrsState === "number" &&
    typeof obj.stability === "number" &&
    typeof obj.difficulty === "number" &&
    typeof obj.elapsedDays === "number" &&
    typeof obj.scheduledDays === "number" &&
    typeof obj.reps === "number" &&
    typeof obj.lapses === "number" &&
    typeof obj.learningSteps === "number" &&
    typeof obj.due === "string"
  );
}

// POST /api/cards/review/undo — Undo the most recent card review rating
export async function POST(req: NextRequest) {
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

    const parsed = undoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid undo payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { cardId, reviewLogId, wasCorrect, durationMinutes } = parsed.data;
    const userId = session.user.id;

    const txResult = await prisma.$transaction(async (tx) => {
      const reviewLog = reviewLogId
        ? await tx.reviewLog.findFirst({
            where: { id: reviewLogId, cardId, userId },
          })
        : await tx.reviewLog.findFirst({
            where: {
              cardId,
              userId,
              reviewedAt: { gte: new Date(Date.now() - 15 * 60 * 1000) },
            },
            orderBy: { reviewedAt: "desc" },
          });

      if (!reviewLog) {
        return { status: "not_found" as const };
      }

      if (!isValidPreviousState(reviewLog.previousState)) {
        return { status: "invalid_state" as const };
      }

      const prev = reviewLog.previousState;
      const dueDate = new Date(prev.due);
      const lastReviewDate = prev.lastReview ? new Date(prev.lastReview) : null;

      if (Number.isNaN(dueDate.getTime())) {
        return { status: "invalid_state" as const };
      }

      const restoredCard = await tx.card.update({
        where: { id: cardId },
        data: {
          fsrsState: prev.fsrsState,
          stability: prev.stability,
          difficulty: prev.difficulty,
          elapsedDays: prev.elapsedDays,
          scheduledDays: prev.scheduledDays,
          reps: prev.reps,
          lapses: prev.lapses,
          learningSteps: prev.learningSteps,
          due: dueDate,
          lastReview: lastReviewDate && !Number.isNaN(lastReviewDate.getTime()) ? lastReviewDate : null,
        },
      });

      await tx.reviewLog.delete({ where: { id: reviewLog.id } });

      const todayStat = await tx.studyStat.findUnique({
        where: { userId_date: { userId, date: todayString() } },
      });

      if (todayStat) {
        await tx.studyStat.update({
          where: { id: todayStat.id },
          data: {
            cardsStudied: Math.max(0, todayStat.cardsStudied - 1),
            correctCount: Math.max(0, todayStat.correctCount - (wasCorrect ? 1 : 0)),
            sessionMinutes: Math.max(0, Number((todayStat.sessionMinutes - durationMinutes).toFixed(3))),
          },
        });
      }

      return { status: "ok" as const, restoredCard };
    });

    if (txResult.status === "not_found") {
      return NextResponse.json({ error: "No recent review log found to undo" }, { status: 404 });
    }
    if (txResult.status === "invalid_state") {
      return NextResponse.json({ error: "Saved state cannot be restored" }, { status: 422 });
    }

    return NextResponse.json({ card: txResult.restoredCard });
  } catch (error) {
    return handleApiError(error, "Failed to undo card review");
  }
}
