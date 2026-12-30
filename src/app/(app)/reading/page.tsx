import type { Metadata } from "next";
import { getStaticReadingCatalog } from "@/lib/reading-static";
import { ReadingStaticShell } from "./reading-static-shell";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Books & Articles Library",
  description:
    "Browse and read graded English books and articles, look up definitions, and build your vocabulary card library.",
  alternates: {
    canonical: "/reading",
  },
};

export default function ReadingPage() {
  const books = getStaticReadingCatalog();
  return <ReadingStaticShell books={books} />;
}
