import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { Brain } from "lucide-react";
import Link from "next/link";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  // Redirect to dashboard if already logged in
  if (session?.user) {
    redirect("/");
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      {/* Background decorative blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 rounded-full bg-primary/5 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-primary/5 blur-3xl" />
      </div>

      {/* Auth card container */}
      <div className="relative w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <Link href="/" className="inline-flex items-center gap-3 text-foreground hover:opacity-80 transition-opacity">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 via-blue-500 to-sky-500 text-white flex items-center justify-center shadow-lg">
              <Brain className="size-5" />
            </div>
            <span className="text-2xl font-bold tracking-tight">ChunkMaster</span>
          </Link>
          <p className="text-muted-foreground mt-2 text-sm">
            Master vocabulary with spaced repetition
          </p>
        </div>

        {children}
      </div>
    </div>
  );
}
