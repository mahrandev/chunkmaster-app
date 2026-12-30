import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/error-handler";

const settingsUpdateSchema = z.object({
  theme: z.enum(["light", "dark"]).optional(),
  language: z.enum(["en", "ar"]).optional(),
  showArabicAlways: z.boolean().optional(),
  reminderEnabled: z.boolean().optional(),
  reminderTime: z
    .string()
    .regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, "Invalid time format (HH:MM)")
    .optional(),
  seenHelpKeys: z
    .string()
    .max(1000, "seenHelpKeys string is too large")
    .refine((val) => {
      try {
        const parsed = JSON.parse(val);
        return Array.isArray(parsed) && parsed.every((item) => typeof item === "string");
      } catch {
        return false;
      }
    }, "seenHelpKeys must be a valid serialized JSON array of strings")
    .optional(),
});

function getInitialLanguage(req?: NextRequest): "en" | "ar" {
  return req?.cookies?.get("chunkmaster_language")?.value === "ar" ? "ar" : "en";
}

// GET /api/settings — Retrieve settings & stats
export async function GET(req?: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  const initialLanguage = getInitialLanguage(req);

  try {
    const userExists = await sessionUserExists(userId);
    if (!userExists) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Read-only GET avoids DB write amplification (`upsert`) on every session boot.
    // Defaults are synthesized in memory until the user explicitly changes a setting.
    const [cardCount, userPref] = await Promise.all([
      prisma.card.count({ where: { userId } }),
      prisma.userPreference.findUnique({
        where: { userId },
      }),
    ]);

    const preferences = userPref ?? {
      userId,
      theme: "light",
      language: initialLanguage,
      showArabicAlways: false,
      reminderEnabled: false,
      reminderTime: "09:00",
      seenHelpKeys: "[]",
    };

    return NextResponse.json(
      {
        cardCount,
        preferences,
      },
      {
        headers: {
          "Cache-Control": "private, max-age=30",
        },
      }
    );
  } catch (error) {
    return handleApiError(error, "Failed to fetch settings");
  }
}

// PUT /api/settings — Update user preferences
export async function PUT(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;
  
  let body;
  try {
    body = await readApiJson(req);
  } catch {
    return NextResponse.json({ error: "Malformed JSON body" }, { status: 400 });
  }

  const parsed = settingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid parameters", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  try {
    const userExists = await sessionUserExists(userId);
    if (!userExists) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const updated = await prisma.userPreference.upsert({
      where: { userId },
      update: parsed.data,
      create: {
        userId,
        theme: parsed.data.theme ?? "light",
        language: parsed.data.language ?? getInitialLanguage(req),
        showArabicAlways: parsed.data.showArabicAlways ?? false,
        reminderEnabled: parsed.data.reminderEnabled ?? false,
        reminderTime: parsed.data.reminderTime ?? "09:00",
        seenHelpKeys: parsed.data.seenHelpKeys ?? "[]",
      },
    });

    return NextResponse.json({ preferences: updated });
  } catch (error) {
    return handleApiError(error, "Failed to update settings");
  }
}

// DELETE /api/settings — Wipe all cards and journey progress for user
export async function DELETE(req: Request) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  try {
    const userExists = await sessionUserExists(userId);
    if (!userExists) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await prisma.$transaction([
      prisma.card.deleteMany({ where: { userId } }),
      prisma.journeyProgress.deleteMany({ where: { userId } }),
      prisma.studyStat.deleteMany({ where: { userId } }),
      prisma.userLessonCompletion.deleteMany({ where: { userId } }),
      prisma.readingProgress.deleteMany({ where: { userId } }),
      prisma.user.update({
        where: { id: userId },
        data: { currentStreak: 0, bestStreak: 0 },
      }),
    ]);

    return NextResponse.json({ success: true, message: "All user data deleted" });
  } catch (error) {
    return handleApiError(error, "Failed to wipe user data");
  }
}

async function sessionUserExists(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true },
  });

  return Boolean(user);
}
