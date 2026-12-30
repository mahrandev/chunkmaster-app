import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { resolveCompletableContent } from "@/data/curriculum-levels";
import { buildCareerUnitId, parseCareerUnitId } from "@/lib/career-units";
import { getUserCompletionSnapshot } from "@/lib/completions";
import {
  computeEffectiveMaxUnlockedLevel,
  isLevelUnlocked,
  resolveActiveCurriculumLevel,
} from "@/lib/active-level";
import { awardXP } from "@/lib/xp";
import { isStaffUser } from "@/lib/staff-access";

const completionPostSchema = z.object({
  contentType: z.enum([
    "VOCAB_UNIT",
    "SHADOWING",
    "LISTENING",
    "READING",
    "READING_CHAPTER",
    "CAREER_UNIT",
  ]),
  contentId: z.string().trim().min(1).max(80),
  score: z.number().int().min(0).max(100).optional(),
});

// GET /api/completions — Single Source of Truth merged completions across all 4 courses
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const snapshot = await getUserCompletionSnapshot(session.user.id);
    return NextResponse.json(snapshot);
  } catch (error) {
    return handleApiError(error, "Failed to load completions");
  }
}

// POST /api/completions — Persist validated 100% completion + 90-day-safe first-completion XP
export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await readApiJson(req);
    } catch {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }

    const parsed = completionPostSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid completion payload" },
        { status: 400 }
      );
    }

    const { contentType, contentId, score } = parsed.data;
    const isCareerUnit = contentType === "CAREER_UNIT";
    let resolved: {
      contentType: string;
      contentId: string;
      level: string;
    } | null = null;

    if (isCareerUnit) {
      const parsedCareer = parseCareerUnitId(contentId);
      if (parsedCareer) {
        resolved = {
          contentType: "CAREER_UNIT",
          contentId: buildCareerUnitId(parsedCareer.trackSlug, parsedCareer.unitNum),
          level: "CAREER",
        };
      }
    } else {
      resolved = resolveCompletableContent(contentType, contentId);
    }

    if (!resolved) {
      return NextResponse.json(
        { error: "Unknown curriculum content item" },
        { status: 400 }
      );
    }

    if (
      (contentType === "VOCAB_UNIT" ||
        contentType === "LISTENING" ||
        contentType === "READING" ||
        contentType === "READING_CHAPTER" ||
        contentType === "CAREER_UNIT") &&
      (typeof score !== "number" || score < 80)
    ) {
      return NextResponse.json(
        { error: "Score of at least 80% is required to complete this lesson" },
        { status: 400 }
      );
    }

    const userId = session.user.id;
    if (!isCareerUnit && typeof prisma.user?.findUnique === "function") {
      const userRow = await prisma.user.findUnique({
        where: { id: userId },
        select: { cefrLevel: true },
      });
      const baseUnlocked = resolveActiveCurriculumLevel(userRow?.cefrLevel) ?? "A1";
      let maxUnlocked = baseUnlocked;
      if (!isLevelUnlocked(resolved.level as "A1" | "A2" | "B1" | "B2", baseUnlocked)) {
        const snapshot = await getUserCompletionSnapshot(userId);
        maxUnlocked = computeEffectiveMaxUnlockedLevel(
          baseUnlocked,
          snapshot.byLevel
        );
        if (!isLevelUnlocked(resolved.level as "A1" | "A2" | "B1" | "B2", maxUnlocked)) {
          const isStaff = await isStaffUser({
            userId,
            email: session.user.email,
          });
          if (!isStaff) {
            return NextResponse.json(
              { error: "Level locked", maxUnlockedLevel: maxUnlocked },
              { status: 403 }
            );
          }
        }
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.userLessonCompletion.findUnique({
        where: {
          userId_contentType_contentId: {
            userId,
            contentType,
            contentId: resolved.contentId,
          },
        },
      });

      const mergedScore =
        typeof score === "number"
          ? existing && typeof existing.score === "number"
            ? Math.max(existing.score, score)
            : score
          : existing?.score ?? null;

      const completion = await tx.userLessonCompletion.upsert({
        where: {
          userId_contentType_contentId: {
            userId,
            contentType,
            contentId: resolved.contentId,
          },
        },
        create: {
          userId,
          contentType,
          contentId: resolved.contentId,
          level: resolved.level,
          score: mergedScore,
        },
        update: {
          level: resolved.level,
          score: mergedScore,
        },
      });

      let xpAwarded = 0;
      if (!existing) {
        const xpRes = await awardXP(
          userId,
          10,
          `Completed ${contentType}: ${resolved.contentId}`,
          tx,
          {
            sourceType: "LESSON_COMPLETION",
            sourceId: `${contentType}:${resolved.contentId}`,
            dedupeKey: `lesson_complete:${contentType}:${resolved.contentId}`,
          }
        );
        xpAwarded = xpRes.awarded ? xpRes.amount : 0;
      }

      return {
        completion,
        alreadyCompleted: Boolean(existing),
        xpAwarded,
      };
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, "Failed to save lesson completion");
  }
}
