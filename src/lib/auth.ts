import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import Google from "next-auth/providers/google";
import { prisma } from "@/lib/prisma";
import { toJwtSafeAvatar } from "@/lib/profile-validation";
import { sanitizeEnglishDisplayName } from "@/lib/profile-name";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),

  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID!,
      clientSecret: process.env.AUTH_GOOGLE_SECRET!,
      allowDangerousEmailAccountLinking: true,
      profile(profile) {
        const rawName =
          profile.name ?? profile.nickname ?? profile.preferred_username ?? null;
        return {
          id: profile.sub,
          name: sanitizeEnglishDisplayName(rawName, profile.email),
          email: profile.email,
          image: profile.picture ?? null,
        };
      },
    }),
  ],

  session: {
    strategy: "jwt",
  },

  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.name = user.name;
        token.picture = toJwtSafeAvatar(user.image);
        token.migratedAt = user.migratedAt ? (user.migratedAt as Date).getTime() : null;
      }

      // Handle the client-side session update() trigger to reload profile & migratedAt status
      if (trigger === "update" && token.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id as string },
          select: { migratedAt: true, name: true, image: true },
        });
        if (dbUser) {
          token.name = dbUser.name;
          token.picture = toJwtSafeAvatar(dbUser.image);
          delete (token as Record<string, unknown>).image;
          token.migratedAt = dbUser.migratedAt ? dbUser.migratedAt.getTime() : null;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (token.id && session.user) {
        session.user.id = token.id as string;
        session.user.name = (token.name as string | null | undefined) ?? session.user.name ?? null;
        session.user.image = (token.picture as string | null | undefined) ?? null;
        session.user.migratedAt = token.migratedAt ? new Date(token.migratedAt as number) : null;
      }
      return session;
    },
  },

  pages: {
    signIn: "/login",
    error: "/login",
  },

  secret: process.env.AUTH_SECRET,
});
