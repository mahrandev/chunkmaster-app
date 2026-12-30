import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/error-handler";
import { profileUpdateSchema } from "@/lib/profile-validation";

// PUT /api/user/profile — Update user's name or avatar image
export async function PUT(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req);
  if (rejection) return rejection;
  try {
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

    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { name, image } = parsed.data;

    const updateData: {
      name?: string;
      image?: string | null;
    } = {};

    // 1. Update Name if provided
    if (name !== undefined) {
      updateData.name = name;
    }

    // 2. Update Image (avatar) if provided
    if (image !== undefined) {
      updateData.image = image;
    }

    // Perform database update if there is any change
    if (Object.keys(updateData).length > 0) {
      const updatedUser = await prisma.user.update({
        where: { id: userId },
        data: updateData,
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
        },
      });

      try {
        revalidateTag("leaderboard", "max");
      } catch {
        // Fail-safe for non-Next environments like tests
      }

      return NextResponse.json({ success: true, user: updatedUser });
    }

    return NextResponse.json({ success: true, message: "No changes made" });
  } catch (error) {
    return handleApiError(error, "Failed to update profile settings");
  }
}
