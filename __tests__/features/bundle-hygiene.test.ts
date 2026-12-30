import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("bundle hygiene", () => {
  it("keeps reading UI from importing all lucide icons", () => {
    const files = [
      "src/app/(app)/reading/reading-client.tsx",
      "src/app/(app)/reading/[id]/reader-client.tsx",
      "src/components/reading/ReaderInfo.tsx",
      "src/components/reading/ReaderToolbar.tsx",
      "src/components/reading/ReaderCanvas.tsx",
      "src/components/reading/TranslationSidebar.tsx",
      "src/components/reading/SmartSelectionBanner.tsx",
      "src/components/reading/FloatingSelectionPopup.tsx",
    ];

    for (const file of files) {
      expect(read(file), file).not.toContain('import * as Icons from "lucide-react"');
    }
  });

  it("keeps first-load layout helpers lazy", () => {
    expect(read("src/app/layout.tsx")).not.toContain('import { Toaster } from "sonner"');
    expect(read("src/app/layout.tsx")).not.toContain('import { AuthModal }');

    const authSync = read("src/components/shared/auth-sync.tsx");
    expect(authSync).not.toContain('from "@/lib/db/guest-db"');
    expect(authSync).not.toContain('from "@/lib/db/migrate-guest-data"');
    expect(authSync).not.toContain('from "sonner"');

    const autoUnlocker = read("src/components/shared/auto-unlocker.tsx");
    expect(autoUnlocker).not.toContain('from "@/lib/journey-unlock"');
  });

  it("keeps guest IndexedDB out of authenticated first-load bundles", () => {
    const files = [
      "src/hooks/use-dashboard-data.ts",
      "src/hooks/use-live-due-count.ts",
      "src/app/(app)/study/study-client.tsx",
      "src/hooks/use-card-form.ts",
      "src/app/(app)/cards/cards-client.tsx",
      "src/components/layout/app-sidebar.tsx",
      "src/components/layout/mobile-bottom-nav.tsx",
    ];

    for (const file of files) {
      expect(read(file), file).not.toContain('from "@/lib/db/guest-db"');
    }
  });

  it("keeps curriculum-levels free of 4000-essential-words.json and vocabulary-server", () => {
    const curriculumSource = read("src/data/curriculum-levels.ts");
    expect(curriculumSource).not.toContain("4000-essential-words.json");
    expect(curriculumSource).not.toContain("vocabulary-server");
  });

  it("keeps Phase 6 client modules free of server dictionary/exam engines and lazy-loads QuickDictionaryModal", () => {
    const headerSource = read("src/components/layout/mobile-header.tsx");
    expect(headerSource).toContain("dynamic(");
    expect(headerSource).not.toContain("import { QuickDictionaryModal }");

    const phase6ClientFiles = [
      "src/components/layout/mobile-header.tsx",
      "src/components/shared/quick-dictionary-modal.tsx",
      "src/lib/weekly-exam-types.ts",
      "src/components/hub/level-hub-client.tsx",
      "src/components/tests/weekly-exam-runner.tsx",
      "src/components/tests/weekly-exam-result.tsx",
      "src/app/(app)/tests/tests-client.tsx",
    ];

    for (const file of phase6ClientFiles) {
      const src = read(file);
      expect(src, file).not.toContain("weekly-exam-engine");
      expect(src, file).not.toContain("dictionary-data");
      expect(src, file).not.toContain("vocabulary-server");
      expect(src, file).not.toContain("4000-essential-words.json");
      expect(src, file).not.toContain('from "@/lib/db/guest-db"');
    }
  });
});
