/**
 * Read-only pre-release audit for publishing ChunkMaster to a new clean public
 * GitHub repository (orphan commit, zero private history, zero internal docs).
 *
 * Usage: node scripts/check-public-release.mjs
 */
import fs from "node:fs";

const ROOT = process.cwd();
const errors = [];

const REQUIRED_PUBLIC_FILES = [
  "LICENSE",
  "NOTICE.md",
  "README.md",
  "CODE_OF_CONDUCT.md",
  "CONTRIBUTING.md",
  "SECURITY.md",
  ".env.example",
  ".github/workflows/ci.yml",
  ".github/PULL_REQUEST_TEMPLATE.md",
  ".github/ISSUE_TEMPLATE/bug_report.yml",
  ".github/ISSUE_TEMPLATE/feature_request.yml",
  ".github/ISSUE_TEMPLATE/content_fix.yml",
  ".github/FUNDING.yml",
  "src/data/placement-forms.enc.json",
  "scripts/placement-audio.enc.json",
];


const publicTree = process.argv.includes("--public");
const allowedMarkdown = new Set(REQUIRED_PUBLIC_FILES.filter(file => file.endsWith(".md")));
const bundles = new Set(REQUIRED_PUBLIC_FILES.filter(file => file.endsWith(".enc.json")));
const privateFiles = new Set([
  "scripts/english-agency-sync.js", "scripts/send-update-email.ts",
  "src/data/placement-recordings.ts", "src/data/placement-scenes.ts",
  "scripts/generate-placement-scenes.ts", "scripts/generate-placement-audio.ts",
  "scripts/placement-scenes.ts", "scripts/encrypt-placement-bank.ts", "scripts/placement-scenes.enc.json",
  "skills-lock.json",
]);
const privateDirectory = /^(?:docs|\.agents?|\.specify|\.superpowers|_bmad(?:-output)?|cloudflare-(?:campaign|audio)|output|scripts\/backups|public\/audio\/placement)(?:\/|$)/i;
const patterns = [
  ["consumer email", /@(?:gmail|googlemail|yahoo|hotmail|outlook|live|icloud|protonmail|proton)(?:\\?\.)[a-z]{2,}/i],
  ["database endpoint", /\bep-[a-z]+-[a-z]+-[a-z0-9]{6,}\b/i],
  ["embedded Discord configuration", /\bDISCORD_(?:LIVE_)?GUILD_ID["']?\s*[:=]\s*["']?\d{17,20}/],
  ["local user path", /(?:[A-Z]:[\\/]+Users[\\/]+|\/(?:Users|home)\/)[^\\/\s]+/],
  ["credential", /\b(?:AIzaSy[\w-]{20,}|gsk_[\w-]{20,}|GOCSPX-[\w-]{15,}|gh[pousr]_\w{30,}|github_pat_\w{30,}|sk-[\w-]{32,})\b/],
  ["private key", /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
  ["placement key", /PLACEMENT_BANK_KEY["']?\s*[:=]\s*["']?[a-f0-9]{64}/i],
  ["database password", /postgres(?:ql)?:\/\/[^/\s:@]+:[^/\s@]+@(?!(?:localhost|127\.0\.0\.1|\[::1\])[:/])/i],
];

function validateBundle(file, contents) {
  try {
    const bundle = JSON.parse(contents);
    const base64 = str => typeof str === "string" && str.length > 0 &&
      Buffer.from(str, "base64").toString("base64") === str;
    if (Object.keys(bundle).sort().join() === "algorithm,authTag,ciphertext,iv,version" &&
        bundle.version === 1 && bundle.algorithm === "aes-256-gcm" &&
        base64(bundle.iv) && Buffer.from(bundle.iv, "base64").length === 12 &&
        base64(bundle.authTag) && Buffer.from(bundle.authTag, "base64").length === 16 &&
        base64(bundle.ciphertext)) return;
  } catch { /* Report only the path, never the input. */ }
  errors.push("Invalid encrypted bundle: " + file);
}

function scanFile(file) {
  if (/\.(?:mp3|m4a|png|jpg|jpeg|webp|ico|woff2?)$/i.test(file)) return;
  const contents = fs.readFileSync(file, "utf8");
  if (bundles.has(file)) return validateBundle(file, contents);
  for (const [label, pattern] of patterns) {
    if (pattern.test(contents)) errors.push(label + " in " + file);
  }
}

function walk(dir = "") {
  for (const entry of fs.readdirSync(dir || ROOT, { withFileTypes: true })) {
    const file = dir ? dir + "/" + entry.name : entry.name;
    if (file === ".git" || entry.name === "node_modules") continue;
    if (!publicTree && /^(\.next|\.vercel|coverage|\.cache|\.turbo|\.wrangler|\.git|\.vitest|dist|build|\.tmp|\.temp|tmp|temp)$/.test(entry.name)) continue;
    const blocked = privateDirectory.test(file) || privateFiles.has(file) ||
      (/\.md$/i.test(file) && !allowedMarkdown.has(file)) ||
      (/^\.(env|dev\.vars)/i.test(entry.name) && file !== ".env.example") ||
      /(?:\.(?:pem|key|pfx|p12|db|sqlite3?|bak|log|tsbuildinfo)|^\.neon)$/i.test(file);
    if (blocked || entry.isSymbolicLink()) {
      if (publicTree) errors.push("Disallowed path: " + file);
      continue;
    }
    if (entry.isDirectory()) walk(file);
    else if (entry.isFile()) scanFile(file);
  }
}

for (const file of REQUIRED_PUBLIC_FILES) {
  if (!fs.existsSync(file)) errors.push("Missing required file: " + file);
}
walk();
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log("PASS: Release checks passed (" + (publicTree ? "public tree" : "local sources") + ").");
}
