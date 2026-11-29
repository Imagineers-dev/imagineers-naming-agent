// STEP 5: apply db/migrations/*.sql to ClickHouse, in file-name order, each one once.
//   node --env-file=.env db/migrate.ts            apply what's new
//   node --env-file=.env db/migrate.ts --status   show applied and pending, apply nothing
//   node db/migrate.ts --dry-run                  print the SQL, no connection, no .env needed
// Applied files are recorded in schema_migrations with a checksum. Editing a file that already
// ran is refused: add a new numbered file instead, so every database ends up the same.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { command, configFromEnv, describe, insert, query, type ClickHouseConfig } from "./clickhouse.ts";

const MIGRATIONS = join(dirname(fileURLToPath(import.meta.url)), "migrations");

interface Migration {
  readonly version: string; // the file name, e.g. 0001_agent_runs.sql
  readonly checksum: string;
  readonly statements: readonly string[];
}

// ClickHouse's HTTP interface runs one statement per request, so split each file on
// semicolons that end a line, after dropping comment lines.
function load(): Migration[] {
  return readdirSync(MIGRATIONS)
    .filter((f) => /^\d{4}_.+\.sql$/.test(f))
    .sort()
    .map((version) => {
      const sql = readFileSync(join(MIGRATIONS, version), "utf8");
      const statements = sql
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .split(/;\s*$/m)
        .map((s) => s.trim())
        .filter(Boolean);
      return { version, checksum: createHash("sha256").update(sql).digest("hex").slice(0, 16), statements };
    });
}

async function applied(c: ClickHouseConfig): Promise<Map<string, string>> {
  await command(
    c,
    `CREATE TABLE IF NOT EXISTS schema_migrations
     (version String, checksum String, applied_at DateTime64(3, 'UTC'))
     ENGINE = MergeTree ORDER BY version`,
  );
  const rows = await query<{ version: string; checksum: string }>(c, "SELECT version, checksum FROM schema_migrations");
  return new Map(rows.map((r) => [r.version, r.checksum]));
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const migrations = load();

  if (args.has("--dry-run")) {
    for (const m of migrations) console.log(`-- ${m.version} (${m.checksum})\n${m.statements.join(";\n\n")};\n`);
    return;
  }

  const c = configFromEnv();
  // The database may not exist yet, so the first call names none.
  await command(c, `CREATE DATABASE IF NOT EXISTS ${c.database}`, { database: null }).catch((e) => {
    throw new Error(`Can't reach ClickHouse at ${new URL(c.url).host}: ${(e as Error).message}`);
  });
  const [{ version }] = await query<{ version: string }>(c, "SELECT version() AS version");
  console.log(`Connected: ${describe(c)} (ClickHouse ${version})`);
  const done = await applied(c);

  for (const m of migrations) {
    const was = done.get(m.version);
    if (was && was !== m.checksum) {
      throw new Error(`${m.version} changed after it was applied. Put the change in a new migration file.`);
    }
    if (was) {
      console.log(`  ok       ${m.version}`);
      continue;
    }
    if (args.has("--status")) {
      console.log(`  pending  ${m.version}`);
      continue;
    }
    for (const sql of m.statements) await command(c, sql);
    await insert(c, "schema_migrations", [{ version: m.version, checksum: m.checksum, applied_at: new Date().toISOString() }], {
      asyncInsert: false,
    });
    console.log(`  applied  ${m.version}`);
  }
}

main().catch((e: unknown) => {
  console.error((e as Error).message);
  process.exit(1);
});
