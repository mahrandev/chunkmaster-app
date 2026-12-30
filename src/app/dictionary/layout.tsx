import type { ReactNode } from "react";
import { DictionaryTopBar } from "@/components/dictionary/dictionary-top-bar";

export default function DictionaryLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <DictionaryTopBar />
      <div className="flex-1">{children}</div>
    </div>
  );
}
