// STEP 1: one small ClickHouse client for the whole repo: the agent, the evals and the scripts.
// It talks to ClickHouse's HTTP interface with plain fetch, so it adds no dependency to the
// bundle (AGENTS.md: keep the bundle small). Swap in @clickhouse/client later if you need
// streaming or the native format; the three functions below are the whole surface.
// Evals lesson: an eval is only as good as the record it leaves. One place for every run,
// verdict and score means you can compare today's run with last week's in one SQL query.

export interface ClickHouseConfig {
  readonly url: string; // e.g. https://abc123.eu-west-1.aws.clickhouse.cloud:8443
  readonly user: string;
  readonly password: string;
  readonly database: string;
}

// STEP 2: settings come only from the environment (.env locally, Vercel env vars when deployed).
// Missing values fail loudly, naming the variable but never printing a value.
export function configFromEnv(env: NodeJS.ProcessEnv = process.env): ClickHouseConfig {
  const need = (key: string): string => {
    const value = env[key]?.trim();
    if (!value) throw new Error(`${key} is not set. Add it to .env (see .tours/clickhouse.tour).`);
    return value;
  };
  return {
    url: need("CLICKHOUSE_URL").replace(/\/+$/, ""),
    user: env.CLICKHOUSE_USER?.trim() || "default",
    password: need("CLICKHOUSE_PASSWORD"),
    database: database(env.CLICKHOUSE_DATABASE?.trim() || "naming_agent"),
  };
}

// The database name is spliced into CREATE DATABASE, so allow only a plain identifier.
const database = (name: string): string => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error("CLICKHOUSE_DATABASE must be letters, digits and _ only.");
  return name;
};

// The host only, safe to print in logs: never log the URL's credentials or the password.
export const describe = (c: ClickHouseConfig): string => `${new URL(c.url).host} / ${c.database}`;

type Params = Record<string, string | number | boolean>;

interface RequestOptions {
  readonly params?: Params; // bound to {name:Type} placeholders, so values are never spliced into SQL
  readonly body?: string;
  readonly database?: string | null; // null = no default database (for CREATE DATABASE)
  readonly settings?: Params; // ClickHouse settings, sent as URL parameters
}

// STEP 3: every call is one HTTP POST. The SQL goes in the `query` parameter, the user and
// password in headers, and typed parameters as param_<name>. ClickHouse answers 200 or an error.
async function send(c: ClickHouseConfig, sql: string, opts: RequestOptions = {}): Promise<string> {
  const url = new URL(c.url);
  url.searchParams.set("query", sql);
  const db = opts.database === undefined ? c.database : opts.database;
  if (db) url.searchParams.set("database", db);
  url.searchParams.set("date_time_input_format", "best_effort"); // accept ISO timestamps
  for (const [k, v] of Object.entries(opts.settings ?? {})) url.searchParams.set(k, String(v));
  for (const [k, v] of Object.entries(opts.params ?? {})) url.searchParams.set(`param_${k}`, String(v));

  const res = await fetch(url, {
    method: "POST",
    headers: { "X-ClickHouse-User": c.user, "X-ClickHouse-Key": c.password },
    body: opts.body ?? "",
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`ClickHouse ${res.status}: ${text.slice(0, 500)}`);
  return text;
}

// DDL and other statements that return nothing useful.
export async function command(c: ClickHouseConfig, sql: string, opts: RequestOptions = {}): Promise<void> {
  await send(c, sql, opts);
}

// SELECTs: rows come back as JSONEachRow, one object per line.
export async function query<T = Record<string, unknown>>(
  c: ClickHouseConfig,
  sql: string,
  params?: Params,
): Promise<T[]> {
  const text = await send(c, `${sql}\nFORMAT JSONEachRow`, params ? { params } : {});
  return text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line) as T);
}

// STEP 4: inserts send many rows in one request. ClickHouse likes few, big inserts; for
// one-row-at-a-time logging from the agent, turn on async_insert so the server batches them.
export async function insert(
  c: ClickHouseConfig,
  table: string,
  rows: readonly object[],
  { asyncInsert = true }: { asyncInsert?: boolean } = {},
): Promise<void> {
  if (rows.length === 0) return;
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table)) throw new Error(`Bad table name: ${table}`);
  await send(c, `INSERT INTO ${table} FORMAT JSONEachRow`, {
    body: rows.map((r) => JSON.stringify(r)).join("\n"),
    ...(asyncInsert ? { settings: { async_insert: 1, wait_for_async_insert: 1 } } : {}),
  });
}
