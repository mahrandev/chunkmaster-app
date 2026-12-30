import { rejectUnsafeWrite, readApiText, readApiJson } from "@/lib/api-write";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { todayString } from "@/lib/utils";
import { createNewCardFields } from "@/lib/srs";
import { handleApiError } from "@/lib/error-handler";
import { normalizeCategory } from "@/lib/category-normalizer";
import {
  getJourneyCategoryNames,
  getJourneyTotalWords,
  isKnownJourneyLevel,
} from "@/lib/journey-tracks";
import {
  mergeLegacyJourneyProgress,
  normalizeLegacyLevel,
} from "@/lib/legacy-level";

const journeyUpdateSchema = z.object({
  level: z.string().max(40).optional(),
  dailyTarget: z.number().int().min(1).max(50).optional(),
  action: z.enum(["activate", "unlock", "deactivate"]).optional(),
  wordsToAdd: z
    .array(
      z.object({
        chunk: z.string().min(1).max(300),
        ipa: z.string().max(300).optional(),
        meaning: z.string().min(1).max(1000),
        meaningAr: z.string().max(500).nullable().optional(),
        example: z.string().max(2000).optional(),
        category: z.string().min(1).max(100),
        wordType: z.string().max(60).optional(),
        imageRef: z.string().max(500).optional(),
      })
    )
    .max(50)
    .optional(),
});

const journeyPatchSchema = z.object({
  level: z.string().trim().min(1).max(40),
  action: z.enum(["pause", "resume", "update_target"]),
  dailyTarget: z.number().int().min(1).max(50).optional(),
});

// GET /api/journey?level=A1 — Get journey progress for a level
export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const level = searchParams.get("level");

    const where: Record<string, unknown> = { userId: session.user.id };
    if (level) {
      const normalizedLevel = normalizeLegacyLevel(level);
      where.level =
        normalizedLevel === "B2" ? { in: ["B2", "C1"] } : normalizedLevel;
    }

    const progress = await prisma.journeyProgress.findMany({
      where,
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({
      progress: mergeLegacyJourneyProgress(progress),
    });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve journey progress");
  }
}

// POST /api/journey — Create or activate a journey level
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
    const parsed = journeyUpdateSchema.safeParse(body);
    if (!parsed.success)
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });

    const { level, dailyTarget } = parsed.data;
    if (!level) return NextResponse.json({ error: "Level required" }, { status: 400 });
    if (!isKnownJourneyLevel(level)) {
      return NextResponse.json({ error: "Invalid journey level" }, { status: 400 });
    }

    const journey = await prisma.journeyProgress.upsert({
      where: { userId_level: { userId: session.user.id, level } },
      update: { isActive: true, dailyTarget: dailyTarget ?? 10 },
      create: {
        userId: session.user.id,
        level,
        progress: 0,
        dailyTarget: dailyTarget ?? 10,
        isActive: true,
      },
    });

    return NextResponse.json({ journey });
  } catch (error) {
    return handleApiError(error, "Failed to update journey level");
  }
}

// PUT /api/journey — Unlock words batch or update settings
export async function PUT(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    let putBody: unknown;
    try {
      putBody = await readApiJson(req);
    } catch {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }
    const parsed = journeyUpdateSchema.safeParse(putBody);
    if (!parsed.success)
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });

    const { level, dailyTarget, wordsToAdd } = parsed.data;
    if (!level) return NextResponse.json({ error: "Level required" }, { status: 400 });
    if (!isKnownJourneyLevel(level)) {
      return NextResponse.json({ error: "Invalid journey level" }, { status: 400 });
    }

    const journey = await prisma.journeyProgress.findUnique({
      where: { userId_level: { userId: session.user.id, level } },
    });
    if (!journey) return NextResponse.json({ error: "Journey not found" }, { status: 404 });

    // Add new cards to user's deck
    let addedCount = 0;
    const userId = session.user.id;
    if (wordsToAdd && wordsToAdd.length > 0) {
      const cards = wordsToAdd.map((w) => ({
        userId,
        chunk: w.chunk,
        ipa: w.ipa ?? "",
        meaning: w.meaning,
        meaningAr: w.meaningAr?.trim() || null,
        example: w.example ?? "",
        category: normalizeCategory(w.category),
        wordType: w.wordType ?? "N/A",
        tense: "N/A",
        language: "en-US",
        ...createNewCardFields(),
      }));

      const result = await prisma.card.createMany({
        data: cards,
        skipDuplicates: true,
      });
      addedCount = result.count;
    }

    // Advance journey progress by requested batch size (capped by track total)
    // so previously saved /vocabulary cards do not freeze AutoUnlocker.
    const requestedCount = wordsToAdd?.length ?? 0;
    const totalTrackWords = getJourneyTotalWords(level);
    const progressIncrement =
      totalTrackWords > 0
        ? Math.min(requestedCount, Math.max(0, totalTrackWords - journey.progress))
        : requestedCount;

    const updatedJourney = await prisma.journeyProgress.update({
      where: { userId_level: { userId: session.user.id, level } },
      data: {
        progress: { increment: progressIncrement },
        dailyTarget: dailyTarget ?? journey.dailyTarget,
        lastUnlock: todayString(),
      },
    });

    return NextResponse.json({ journey: updatedJourney, addedCount });
  } catch (error) {
    return handleApiError(error, "Failed to unlock journey words");
  }
}

// PATCH /api/journey — Pause, resume, or update daily target for a journey level
export async function PATCH(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    let patchBody: unknown;
    try {
      patchBody = await readApiJson(req);
    } catch {
      return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
    }

    const parsed = journeyPatchSchema.safeParse(patchBody);
    if (!parsed.success)
      return NextResponse.json({ error: "Invalid data" }, { status: 400 });

    const { level, action, dailyTarget } = parsed.data;
    if (!isKnownJourneyLevel(level)) {
      return NextResponse.json({ error: "Invalid journey level" }, { status: 400 });
    }
    if (action === "update_target" && dailyTarget === undefined) {
      return NextResponse.json({ error: "dailyTarget is required" }, { status: 400 });
    }

    const userId = session.user.id;
    const journey = await prisma.journeyProgress.findUnique({
      where: { userId_level: { userId, level } },
    });
    if (!journey) return NextResponse.json({ error: "Journey not found" }, { status: 404 });

    const updateData =
      action === "pause"
        ? { isActive: false }
        : action === "resume"
        ? { isActive: true, ...(dailyTarget !== undefined ? { dailyTarget } : {}) }
        : { dailyTarget: dailyTarget! };

    const updatedJourney = await prisma.journeyProgress.update({
      where: { userId_level: { userId, level } },
      data: updateData,
    });

    return NextResponse.json({ journey: updatedJourney });
  } catch (error) {
    return handleApiError(error, "Failed to update journey status");
  }
}

// DELETE /api/journey?level=4000_Book_2 — Remove a journey track and its cards for the current user
export async function DELETE(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    let level = searchParams.get("level")?.trim() ?? "";

    if (!level) {
      const rawBody = await readApiText(req).catch(() => null);
      if (rawBody === null) return NextResponse.json({ error: "Invalid body" }, { status: 400 });
      if (rawBody.trim().length > 0) {
        let parsedBody: unknown;
        try {
          parsedBody = JSON.parse(rawBody);
        } catch {
          return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
        }
        if (
          parsedBody &&
          typeof parsedBody === "object" &&
          "level" in parsedBody &&
          typeof (parsedBody as { level: unknown }).level === "string"
        ) {
          level = (parsedBody as { level: string }).level.trim();
        }
      }
    }

    if (!level || level.length > 40 || !isKnownJourneyLevel(level)) {
      return NextResponse.json({ error: "Invalid journey level" }, { status: 400 });
    }

    const categoryNames = getJourneyCategoryNames(level);
    if (categoryNames.length === 0) {
      return NextResponse.json({ error: "Invalid journey level" }, { status: 400 });
    }

    const userId = session.user.id;
    const [deletedCards, deletedProgress] = await prisma.$transaction([
      prisma.card.deleteMany({
        where: {
          userId,
          category: { in: categoryNames },
        },
      }),
      prisma.journeyProgress.deleteMany({
        where: {
          userId,
          level,
        },
      }),
    ]);

    if (deletedCards.count === 0 && deletedProgress.count === 0) {
      return NextResponse.json({ error: "Journey not found" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      level,
      deletedCardsCount: deletedCards.count,
      removedProgress: deletedProgress.count > 0,
    });
  } catch (error) {
    return handleApiError(error, "Failed to remove journey track");
  }
}
