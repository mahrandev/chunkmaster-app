import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";

test("public audit rejects leaks even inside itself and blocks private files", t => {
  const root = mkdtempSync(join(tmpdir(), "release-audit-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const script = "scripts/check-public-release.mjs";
  const source = readFileSync(script, "utf8");
  const run = () => execFileSync(process.execPath, [script, "--public"], {
    cwd: root, encoding: "utf8", stdio: "pipe",
  });
  for (const file of ["LICENSE", "NOTICE.md", "README.md", "CODE_OF_CONDUCT.md", "CONTRIBUTING.md",
    "SECURITY.md", ".env.example", ".github/workflows/ci.yml", ".github/PULL_REQUEST_TEMPLATE.md",
    ".github/ISSUE_TEMPLATE/bug_report.yml", ".github/ISSUE_TEMPLATE/feature_request.yml",
    ".github/ISSUE_TEMPLATE/content_fix.yml", ".github/FUNDING.yml",
    "src/data/placement-forms.enc.json", "scripts/placement-audio.enc.json", script]) {
    mkdirSync(join(root, file, ".."), { recursive: true });
    writeFileSync(join(root, file), readFileSync(file));
  }
  assert.match(run(), /PASS/);
  const domain = "gmail.com";
  const canary = "synthetic@" + domain;
  writeFileSync(join(root, script), source + "\n// " + canary);
  assert.throws(run, error => {
    assert.match(error.stderr, /consumer email in scripts\/check-public-release/);
    assert.ok(!error.stderr.includes(canary));
    return true;
  });
  writeFileSync(join(root, script), source);
  writeFileSync(join(root, ".env.local"), "");
  assert.throws(run, /Disallowed path: \.env\.local/);
});
