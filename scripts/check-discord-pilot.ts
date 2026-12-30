import { discordConfig } from "../src/lib/discord/config";
import { auditPilot } from "../src/lib/discord/pilot-audit";

async function main() {
  const config = discordConfig();
  if (!config || config.secure || config.drain) {
    console.error("Pilot disabled. Check test settings and local database. No Discord requests sent.");
    process.exitCode = 2;
    return;
  }
  const result = await auditPilot(config);
  console.log("Visible voice and stage rooms checked:", result.visibleRooms);
  for (const issue of result.issues) console.log(issue);
  if (result.issues.length) process.exitCode = 1;
  console.log("Compare the visible room count with the server and test access as an ordinary student.");
}

main().catch(() => {
  console.error("Audit incomplete. Check the test application, bot membership, invite and rate limits.");
  process.exitCode = 2;
});
