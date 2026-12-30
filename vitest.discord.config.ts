import { defineConfig } from "vitest/config";
import { isPilotDatabase } from "./src/lib/discord/config";

if (!isPilotDatabase(process.env.DATABASE_URL)) {
  throw new Error("Discord integration tests require an isolated local PostgreSQL on port 56293");
}
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["__tests__/discord/flow.local.ts"],
    environment: "node", testTimeout: 15000,
    unstubGlobals: true, unstubEnvs: true,
  },
});
