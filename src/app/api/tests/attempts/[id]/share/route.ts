import { rejectUnsafeWrite } from "@/lib/api-write";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import { generateShareToken } from "@/lib/certificate";
import { absoluteUrl } from "@/lib/seo";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const attempt = await prisma.testAttempt.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      select: {
        id: true,
        testType: true,
        shareToken: true,
        details: true,
      },
    });

    if (!attempt) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    if (attempt.testType !== "PLACEMENT") {
      return NextResponse.json(
        { error: "Public certificates are only issued for CEFR Placement Tests." },
        { status: 400 }
      );
    }

    const details =
      attempt.details && typeof attempt.details === "object"
        ? (attempt.details as Record<string, unknown>)
        : {};
    const gradingStatus =
      typeof details.gradingStatus === "string"
        ? details.gradingStatus
        : "COMPLETED";

    if (gradingStatus === "GRADING" || gradingStatus === "FAILED") {
      return NextResponse.json(
        { error: "Only completed assessments can be shared" },
        { status: 400 }
      );
    }

    if (attempt.shareToken) {
      return NextResponse.json({
        shareToken: attempt.shareToken,
        shareUrl: absoluteUrl(`/certificate/${attempt.shareToken}`),
      });
    }

    const shareToken = generateShareToken();
    await prisma.testAttempt.update({
      where: { id: attempt.id },
      data: { shareToken },
    });

    return NextResponse.json({
      shareToken,
      shareUrl: absoluteUrl(`/certificate/${shareToken}`),
    });
  } catch (error) {
    return handleApiError(error, "Failed to share assessment certificate");
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const attempt = await prisma.testAttempt.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      select: { id: true },
    });

    if (!attempt) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
    }

    await prisma.testAttempt.update({
      where: { id: attempt.id },
      data: { shareToken: null },
    });

    return NextResponse.json({ shared: false });
  } catch (error) {
    return handleApiError(error, "Failed to revoke shared certificate");
  }
}
