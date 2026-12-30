// Invoked only after discord-identity.mjs starts a fresh local PostgreSQL cluster.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const definitions = `SELECT kind, count(*) AS n,md5(string_agg(definition, E'\\n' ORDER BY definition COLLATE "C")) AS digest FROM (
SELECT 'columns' AS kind,concat_ws('|',table_name,column_name,data_type,udt_name,column_default,is_nullable,datetime_precision) AS definition FROM information_schema.columns WHERE table_schema='public'
UNION ALL SELECT 'constraints',concat_ws('|',relname,conname,pg_get_constraintdef(c.oid)) FROM pg_constraint c join pg_class r ON r.oid=c.conrelid WHERE r.relnamespace='public'::regnamespace
UNION ALL SELECT 'indexes',indexdef FROM pg_indexes WHERE schemaname='public'
UNION ALL SELECT 'enums',concat_ws('|',typname,enumlabel,enumsortorder) FROM pg_type t join pg_enum e on t.oid=e.enumtypid where typnamespace='public'::regnamespace
) t GROUP BY kind ORDER BY kind`;

async function seed(db) {
  await db.query(`
    INSERT INTO "User" (id, email, xp, "updatedAt")
      SELECT 'u'||n, n||'@example.invalid', n, now() FROM generate_series(1,500) n;
    INSERT INTO "Card" (id,"userId",chunk,meaning,reps,"updatedAt")
      SELECT 'c'||n, CASE WHEN n <= 2000 THEN 'u1' ELSE 'u'||(2+n%499) END,
        CASE n WHEN 1 THEN 're-sign' WHEN 2 THEN 'resign' WHEN 3 THEN 'عَرَبي'
          ELSE 'sample '||n END, 'meaning', n%7, now() FROM generate_series(1,10000) n;
    INSERT INTO "ReviewLog" (id,"userId","cardId",rating,"previousState","nextState","fsrsLog")
      SELECT 'r'||id,"userId",id,3,'{}','{"reps":2}','{}' FROM "Card" WHERE reps=2;
    INSERT INTO "XpEvent" (id,"userId",amount,reason,"sourceType","dedupeKey") VALUES
      ('a','u1',5,'class','DISCORD_SPEAKING','speaking:2026-12-26'),
      ('b','u1',5,'class','DISCORD_SPEAKING','speaking:2026-12-27'),
      ('c','u2',1,'other','REVIEW','review:1');
    ANALYZE "Card";
  `);
}

// Compare complete legacy rows, including review states, due dates and XP.
async function snapshot(db) {
  const result = {};
  for (const table of ["User", "Card", "ReviewLog", "XpEvent"]) {
    const { rows } = await db.query(`SELECT to_jsonb(t) - 'speakingDays' AS legacy FROM "${table}" t ORDER BY id`);
    result[table] = rows.map(row => row.legacy);
  }
  return result;
}

async function verifyChanges(db) {
  const { rows } = await db.query(`SELECT id, "speakingDays" FROM "User" WHERE "speakingDays" <> 0`);
  assert.deepEqual(rows, [{ id: "u1", speakingDays: 2 }]);
  const history = await db.query(`SELECT migration_name FROM "_prisma_migrations"
    WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL ORDER BY migration_name`);
  assert.equal(history.rowCount, 19);
  const lookup = await db.query(String.raw`EXPLAIN (FORMAT JSON)
    SELECT id FROM "Card" WHERE "userId"='u1' AND
    left(regexp_replace(lower(translate("chunk" COLLATE "C", U&'\212A', 'k')), U&'[^a-z0-9\0600-\06FF]', '', 'g'),128)
      = ANY(ARRAY['resign'])`);
  assert.match(JSON.stringify(lookup.rows), /Card_userId_lookup_idx/);
  await db.query(`INSERT INTO "DiscordLink" ("userId","discordUserId","guildId") VALUES ('u1','student','server');
    INSERT INTO "DiscordClass" (id,"guildId","channelId","lessonTitle") VALUES ('1','server','channel','Lesson');
    INSERT INTO "DiscordCheckIn" ("classId","userId") VALUES ('1','u1');
    INSERT INTO "StudyPlan" ("userId",content) VALUES ('u1','{"weeks":[]}');`);
  for (const sql of [
    `INSERT INTO "DiscordLink" ("userId","discordUserId","guildId") VALUES ('u2','student','server')`,
    `INSERT INTO "DiscordClass" (id,"guildId","channelId","lessonTitle") VALUES ('2','server','channel','Next')`,
    `INSERT INTO "StudyPlan" ("userId") VALUES ('u1')`,
  ]) await assert.rejects(db.query(sql), { code: "23505" });
  await db.query(`DELETE FROM "DiscordLink" WHERE "userId"='u1'`);
  assert.equal((await db.query('SELECT * FROM "DiscordCheckIn"')).rowCount, 0);
  assert.equal((await db.query('SELECT * FROM "StudyPlan"')).rowCount, 1);
}

// Copy just the released history into a temporary Prisma config, never edit project migrations.
export async function verifyUpgrade({ root, dir, env, executable }) {
  const url = new URL(env.DATABASE_URL);
  assert.equal(url.origin === "null" && url.protocol === "postgresql:" &&
    url.host === "127.0.0.1:56293" && url.pathname === "/postgres" && !url.search && !url.hash, true);
  const source = join(root, "prisma", "migrations");
  const folders = readdirSync(source).filter(name => /^\d{14}_/.test(name)).sort();
  assert.equal(folders.length, 19, "Review the new migration range before running this rehearsal.");
  assert.equal(folders[13], "20261214023000_add_push_subscriptions");
  const migrations = join(dir, "migrations");
  mkdirSync(migrations);
  for (const name of [...folders.slice(0,14), "migration_lock.toml"]) {
    cpSync(join(source, name), join(migrations, name), { recursive: true });
  }
  const config = join(dir, "prisma.config.mjs");
  writeFileSync(config, `export default {
    schema: ${JSON.stringify(join(root, "prisma", "schema.prisma"))},
    migrations: { path: ${JSON.stringify(migrations)} }, datasource: { url: process.env.DATABASE_URL }
  };`);
  const options = { cwd: root, windowsHide: true, stdio: "inherit", env };
  const prisma = (...args) => execFileSync(process.execPath, [
    "node_modules/prisma/build/index.js", "migrate", ...args, "--config", config,
  ], options);
  prisma("deploy");
  const db = new pg.Client({ connectionString: url.href });
  await db.connect();
  try {
    assert.equal((await db.query('SELECT * FROM "_prisma_migrations"')).rowCount, 14);
    console.log("Baseline definitions", (await db.query(definitions)).rows);
    await seed(db);
    const before = await snapshot(db);
    const archive = join(dir, "baseline.dump");
    const pgEnv = { ...env, PGPASSWORD: url.password, PGHOSTADDR: "127.0.0.1" };
    delete pgEnv.PGSERVICE;
    const pgTool = (name, ...args) => execFileSync(executable(name),
      ["-h", "127.0.0.1", "-p", "56293", "-U", "postgres", "-w", ...args],
      { ...options, env: pgEnv });
    pgTool("pg_dump", "-Fc", "-f", archive, "postgres");
    await db.query("CREATE DATABASE recovery");
    pgTool("pg_restore", "--exit-on-error", "-d", "recovery", archive);
    const restored = new pg.Client({ connectionString: new URL("/recovery",url).href });
    await restored.connect();
    try {
      assert.deepEqual(await snapshot(restored), before);
      assert.equal((await restored.query('SELECT * FROM "_prisma_migrations"')).rowCount, 14);
    } finally {
      await restored.end();
    }
    console.log("PASS local backup and restore, 500 users / 10,000 cards");
    for (const name of folders.slice(14)) cpSync(join(source,name), join(migrations,name), { recursive: true });
    prisma("deploy");
    prisma("deploy");
    prisma("diff", "--from-config-datasource", "--to-schema", "prisma/schema.prisma", "--exit-code");
    assert.deepEqual(await snapshot(db), before);
    await verifyChanges(db);
    assert.deepEqual(await snapshot(db), before);
    console.log("PASS 14 -> 19, repeat deploy, schema parity, index use, backfill, constraints, preserved rows");
  } finally {
    await db.end();
  }
}
