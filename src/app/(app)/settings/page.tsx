import { auth } from "@/lib/auth";
import type { Metadata } from "next";
import { SettingsClient } from "./settings-client";
import { discordOAuthConfig } from "@/lib/discord/config";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = {
  title: "Settings",
  description: "Configure your ChunkMaster preferences, theme, reminders, and data backups.",
  robots: { index: false, follow: false },
};

export default async function SettingsPage() {
  const session = await auth();
  const isGuest = !session?.user?.id;

  let userProfile = null;
  if (!isGuest && session?.user?.id) {
    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        name: true,
        email: true,
        image: true,
        cefrLevel: true,
        cefrUpdatedAt: true,
      },
    });

    if (dbUser) {
      userProfile = {
        name: dbUser.name ?? "",
        email: dbUser.email,
        image: dbUser.image ?? "",
        cefrLevel: dbUser.cefrLevel ?? null,
        cefrUpdatedAt: dbUser.cefrUpdatedAt?.toISOString() ?? null,
      };
    }
  }

  const config = discordOAuthConfig();
  return <SettingsClient isGuest={isGuest} userProfile={userProfile}
    discord={config ? { invite: config.invite, drain: config.drain } : null} />;
}
