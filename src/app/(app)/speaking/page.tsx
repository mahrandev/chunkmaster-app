import { Suspense } from "react";
import { SpeakingClub } from "@/components/discord/speaking-club";

export const metadata = {
  title: "Speaking Club",
  robots: { index: false, follow: false },
};

export default function SpeakingPage() {
  return (
    <Suspense fallback={<div className="m-6 h-64 animate-pulse rounded-3xl bg-muted" />}>
      <SpeakingClub />
    </Suspense>
  );
}
