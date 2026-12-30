import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "dotenv";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
config({ path: path.join(repoRoot, ".env.test"), override: true });

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set in .env.test.");
  process.exit(1);
}

const blockedProdEndpoint = process.env.PROD_DATABASE_ENDPOINT?.trim();
if (blockedProdEndpoint && process.env.DATABASE_URL.includes(blockedProdEndpoint)) {
  console.error("Refusing to push schema to the configured production database endpoint.");
  process.exit(1);
}

const expectedTestEndpoint = process.env.TEST_DATABASE_ENDPOINT?.trim();
const isLoopback = /^postgres(?:ql)?:\/\/[^@]*@(?:127\.0\.0\.1|localhost)(?::|\/)/i.test(process.env.DATABASE_URL);
if (!isLoopback && (!expectedTestEndpoint || !process.env.DATABASE_URL.includes(expectedTestEndpoint))) {
  console.error("Refusing to push schema: DATABASE_URL must point to loopback or include TEST_DATABASE_ENDPOINT.");
  console.error("Set TEST_DATABASE_ENDPOINT only for a verified isolated test branch.");
  process.exit(1);
}

const command = process.platform === "win32" ? "npx.cmd" : "npx";
const args = ["prisma", "db", "push", "--schema", "prisma/schema.prisma", "--accept-data-loss"];
const result = spawnSync(
  command,
  args,
  {
    cwd: repoRoot,
    stdio: "inherit",
    shell: process.platform === "win32",
    env: {
      ...process.env,
      CHECKPOINT_DISABLE: "1",
      PRISMA_DISABLE_CHECKPOINT: "1",
    },
  }
);

if (result.error) {
  console.error(`Failed to run ${command} ${args.join(" ")}: ${result.error.message}`);
}

process.exit(result.status ?? 1);
