import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Brain } from "lucide-react";
import { Button } from "@/components/ui/button";

interface PublicPageShellProps {
  children: ReactNode;
  activePath?: "/about" | "/contact" | "/privacy" | "/terms";
}

const FOOTER_LINKS = [
  { href: "/about", label: "About · من نحن" },
  { href: "/contact", label: "Contact · تواصل معنا" },
  { href: "/privacy", label: "Privacy Policy · الخصوصية" },
  { href: "/terms", label: "Terms of Use · الشروط" },
  { href: "/tests", label: "CEFR Placement Test" },
  { href: "/blog", label: "Blog" },
] as const;

export function PublicPageShell({ children, activePath }: PublicPageShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 font-extrabold text-foreground tracking-tight hover:opacity-90 transition-opacity shrink-0"
          >
            <span className="size-8 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <Brain className="size-4" aria-hidden="true" />
            </span>
            <span className="text-sm sm:text-base font-outfit">ChunkMaster</span>
          </Link>

          <nav
            dir="ltr"
            aria-label="Public navigation"
            className="hidden md:flex items-center gap-4 text-xs font-medium text-muted-foreground"
          >
            <Link href="/tests" className="hover:text-foreground transition-colors">
              Placement Test
            </Link>
            <Link
              prefetch={false}
              href="/dictionary"
              className="hover:text-foreground transition-colors"
            >
              Dictionary
            </Link>
            <Link href="/blog" className="hover:text-foreground transition-colors">
              Blog
            </Link>
            <Link
              href="/about"
              className={
                activePath === "/about"
                  ? "text-foreground font-semibold"
                  : "hover:text-foreground transition-colors"
              }
            >
              About
            </Link>
            <Link
              href="/contact"
              className={
                activePath === "/contact"
                  ? "text-foreground font-semibold"
                  : "hover:text-foreground transition-colors"
              }
            >
              Contact
            </Link>
          </nav>

          <Button
            asChild
            size="sm"
            variant="outline"
            className="h-9 px-3.5 rounded-xl text-xs font-bold gap-1.5 shrink-0"
          >
            <Link href="/">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>App · الرئيسية</span>
            </Link>
          </Button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14">
        {children}
      </main>

      <footer className="border-t border-border/60 bg-muted/20 py-8 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-muted-foreground">
          <div className="space-y-1">
            <p className="font-bold text-foreground font-outfit">ChunkMaster</p>
            <p>
              Free bilingual English vocabulary, FSRS spaced repetition, and CEFR A1–B2 platform.
            </p>
          </div>
          <nav
            dir="ltr"
            aria-label="Trust and legal links"
            className="flex flex-wrap items-center gap-x-4 gap-y-2"
          >
            {FOOTER_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="hover:text-foreground hover:underline transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
