import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      migratedAt: Date | null;
    } & DefaultSession["user"];
  }

  interface User {
    id?: string;
    migratedAt?: Date | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id?: string;
    migratedAt?: number | null;
  }
}
