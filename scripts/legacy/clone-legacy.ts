/**
 * Makes an exact copy of the old helpdesk's live Supabase project inside this product's
 * database (DATABASE_URL), in its own schema `legacy`:
 *
 *   - every table of the old `public` schema, all columns and rows;
 *   - the login accounts (`auth.users` and `auth.identities` → `legacy.auth_users` and
 *     `legacy.auth_identities`), which are also added to this project's own Supabase
 *     Authentication. Anything that could let someone into the live old helpdesk is left out:
 *     one-time tokens (password reset, email change, …), sessions and refresh tokens;
 *   - every file in Supabase Storage (`legacy.storage_files`, contents included) and the
 *     bucket settings (`legacy.storage_buckets`);
 *   - the scheduled jobs and their run history (`legacy.cron_job`, `legacy.cron_job_run_details`)
 *     and the definitions of the constraints, indexes, functions, triggers, row-level security, …
 *     (`legacy.database_objects`). These are records only: nothing is scheduled or switched on here.
 *
 *   npm run legacy:clone -- --env-file "E:\cgb-code\CGB-Helpdesk-latest\.env" [--dry-run]
 *
 * Reads PROD_DB_URL, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from that file
 * (or from LEGACY_DATABASE_URL, LEGACY_SUPABASE_URL and LEGACY_SUPABASE_SERVICE_KEY).
 *
 * - The old project is only read, in one read-only snapshot.
 * - The copy is written in one transaction and saved only if the row count and checksum of
 *   every table match. Re-running replaces the previous copy, and sets these logins in this
 *   project's Supabase Authentication to their current state in the old project (including the
 *   password). Other logins there are not touched, and none are deleted.
 * - Afterwards `npm run legacy:import` fills this product's own tables from the copy.
 * Prints counts only, never personal data or connection details.
 */
import "../_env"
import fs from "node:fs"
import crypto from "node:crypto"
import { parseEnv } from "node:util"
import pg from "pg"
import { config } from "@/lib/config"

const ARCHIVE = "legacy"
const MARKER = "Copy of the old helpdesk made by legacy:clone"
const BATCH = 1000

/** Columns holding one-time tokens (password reset, email change, …) for the old project. */
const TOKEN = /(^|_)token(_|$)/
/** Tables outside `public` that are copied too, where the old project has them. */
const EXTRA: { schema: string; name: string; target: string; skip?: RegExp }[] = [
  { schema: "auth", name: "users", target: "auth_users", skip: TOKEN },
  { schema: "auth", name: "identities", target: "auth_identities" },
  { schema: "storage", name: "buckets", target: "storage_buckets" },
  { schema: "cron", name: "job", target: "cron_job" },
  { schema: "cron", name: "job_run_details", target: "cron_job_run_details" },
]

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`)
  return i >= 0 ? process.argv[i + 1] : undefined
}
const DRY = process.argv.includes("--dry-run")
const POOLER = arg("pooler-host") ?? "aws-1-ap-south-1.pooler.supabase.com"
const CA_FILE = arg("ca") ?? "data/certs/supabase-prod-ca-2021.crt"

const id = (name: string) => `"${name.replace(/"/g, '""')}"`

function source() {
  const file = arg("env-file")
  const env = file ? parseEnv(fs.readFileSync(file, "utf8")) : {}
  const url = process.env.LEGACY_DATABASE_URL ?? env.PROD_DB_URL
  const api = (process.env.LEGACY_SUPABASE_URL ?? env.NEXT_PUBLIC_SUPABASE_URL)?.replace(/\/+$/, "")
  const key = process.env.LEGACY_SUPABASE_SERVICE_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !api || !key) throw new Error("Pass --env-file <old helpdesk .env>, or set the LEGACY_* variables")
  return { db: clientConfig(url), api, key }
}

/** Supabase's direct host is IPv6-only: use the IPv4 session pooler, with the certificate verified. */
function clientConfig(url: string): pg.ClientConfig {
  const u = new URL(url)
  const ref = /^db\.([a-z0-9]+)\.supabase\.co$/.exec(u.hostname)?.[1]
  if (!ref) return { connectionString: url }
  return {
    host: POOLER,
    port: 5432,
    user: `postgres.${ref}`,
    password: decodeURIComponent(u.password),
    database: decodeURIComponent(u.pathname.slice(1)) || "postgres",
    ssl: { ca: fs.readFileSync(CA_FILE, "utf8"), rejectUnauthorized: true, servername: POOLER },
  }
}

/** The Supabase project a connection reaches, whichever of its addresses is used. */
function project(c: pg.Client): string {
  return (
    /^db\.([a-z0-9]+)\.supabase\.co$/.exec(c.host)?.[1] ??
    /^[^.]+\.([a-z0-9]+)$/.exec(c.user ?? "")?.[1] ??
    [c.host, c.port, c.user].join("|")
  )
}

/** Whether both connections reach the same server, however they were addressed. */
async function sameServer(from: pg.Client, to: pg.Client): Promise<boolean> {
  if (project(from) === project(to)) return true
  const me = (await to.query("select pid, backend_start::text as started from pg_stat_activity where pid = pg_backend_pid()")).rows[0]
  if (!me?.started) throw new Error("Could not check that the two databases are different. Nothing was changed.")
  return (await from.query("select 1 from pg_stat_activity where pid = $1 and backend_start::text = $2", [me.pid, me.started])).rows.length > 0
}

type Column = { name: string; type: string; notnull: boolean }
type Table = { schema: string; name: string; target: string; columns: Column[]; pk: string[] }

async function describe(db: pg.Client, schema: string, name: string, target: string, skip?: RegExp): Promise<Table> {
  const columns = (
    await db.query(
      // types defined by the old project (enums, …) do not exist here, so they are kept as text
      `select a.attname::text as name, a.attnotnull as notnull,
              case when tn.nspname = 'pg_catalog' then format_type(a.atttypid, a.atttypmod) else 'text' end as type
         from pg_attribute a
         join pg_class c on c.oid = a.attrelid
         join pg_namespace n on n.oid = c.relnamespace
         join pg_type t on t.oid = a.atttypid
         join pg_namespace tn on tn.oid = t.typnamespace
        where n.nspname = $1 and c.relname = $2 and a.attnum > 0 and not a.attisdropped
        order by a.attnum`,
      [schema, name]
    )
  ).rows as Column[]
  const pk = (
    await db.query(
      `select a.attname::text as name
         from pg_constraint k
         join pg_class c on c.oid = k.conrelid
         join pg_namespace n on n.oid = c.relnamespace
         cross join lateral unnest(k.conkey) with ordinality as x(attnum, ord)
         join pg_attribute a on a.attrelid = c.oid and a.attnum = x.attnum
        where n.nspname = $1 and c.relname = $2 and k.contype = 'p'
        order by x.ord`,
      [schema, name]
    )
  ).rows.map((r) => r.name as string)
  return { schema, name, target, columns: columns.filter((c) => !skip?.test(c.name)), pk }
}

/** Row count and an order-independent checksum over every column's text value. */
async function fingerprint(db: pg.Client, schema: string, table: string, columns: { name: string }[], where = "true") {
  const row = columns.map((c) => `${id(c.name)}::text`).join(", ")
  const r = (
    await db.query(
      `select count(*)::int as rows, coalesce(md5(string_agg(h, '' order by h collate "C")), '') as hash
         from (select md5(row(${row})::text) as h from ${id(schema)}.${id(table)} where ${where}) x`
    )
  ).rows[0] as { rows: number; hash: string }
  return r
}

/** Copies a table value by value as text, which PostgreSQL reads back exactly. */
async function copyTable(from: pg.Client, to: pg.Client, t: Table) {
  const cols = t.columns.map((c) => `${id(c.name)} ${c.type}${c.notnull ? " not null" : ""}`)
  if (t.pk.length) cols.push(`primary key (${t.pk.map(id).join(", ")})`)
  await to.query(`create table ${id(ARCHIVE)}.${id(t.target)} (${cols.join(", ")})`)

  const rows = (
    await from.query({ text: `select ${t.columns.map((c) => `${id(c.name)}::text`).join(", ")} from ${id(t.schema)}.${id(t.name)}`, rowMode: "array" })
  ).rows as (string | null)[][]
  const names = t.columns.map((c) => id(c.name)).join(", ")
  const values = t.columns.map((c, i) => `u.c${i}::${c.type}`).join(", ")
  const params = t.columns.map((_, i) => `$${i + 1}::text[]`).join(", ")
  const alias = t.columns.map((_, i) => `c${i}`).join(", ")
  for (let i = 0; i < rows.length; i += BATCH) {
    const batch = rows.slice(i, i + BATCH)
    await to.query(
      `insert into ${id(ARCHIVE)}.${id(t.target)} (${names}) select ${values} from unnest(${params}) as u(${alias})`,
      t.columns.map((_, c) => batch.map((r) => r[c]))
    )
  }

  const before = await fingerprint(from, t.schema, t.name, t.columns)
  const after = await fingerprint(to, ARCHIVE, t.target, t.columns)
  if (before.rows !== after.rows || before.hash !== after.hash) throw new Error(`The copy of ${t.schema}.${t.name} does not match the original. Nothing was saved.`)
  console.log(`  ${`${t.schema}.${t.name}`.padEnd(32)} ${String(after.rows).padStart(6)} rows  checksum matches`)
  return after.rows
}

async function copyFiles(from: pg.Client, to: pg.Client, api: string, key: string) {
  await to.query(
    `create table ${id(ARCHIVE)}.storage_files (
       bucket_id text not null, name text not null, metadata jsonb, created_at timestamptz, updated_at timestamptz,
       size_bytes bigint not null, sha256 text not null, content bytea not null, primary key (bucket_id, name))`
  )
  const objects = (
    await from.query("select bucket_id, name, metadata::text as metadata, created_at::text as created_at, updated_at::text as updated_at from storage.objects order by bucket_id, name")
  ).rows as { bucket_id: string; name: string; metadata: string | null; created_at: string | null; updated_at: string | null }[]
  let bytes = 0
  for (const [i, o] of objects.entries()) {
    const url = `${api}/storage/v1/object/${encodeURIComponent(o.bucket_id)}/${o.name.split("/").map(encodeURIComponent).join("/")}`
    const res = await fetch(url, { headers: { Authorization: `Bearer ${key}`, apikey: key }, signal: AbortSignal.timeout(120_000) })
    if (!res.ok) throw new Error(`Stored file ${i + 1} of ${objects.length} could not be read (HTTP ${res.status}). Nothing was saved.`)
    const buf = Buffer.from(await res.arrayBuffer())
    const expected = o.metadata ? Number(JSON.parse(o.metadata).size) : NaN
    if (Number.isFinite(expected) && expected !== buf.length) throw new Error(`Stored file ${i + 1} of ${objects.length} has the wrong size. Nothing was saved.`)
    const sha = crypto.createHash("sha256").update(buf).digest("hex")
    const saved = await to.query(
      `insert into ${id(ARCHIVE)}.storage_files (bucket_id, name, metadata, created_at, updated_at, size_bytes, sha256, content)
       values ($1, $2, $3::jsonb, $4::timestamptz, $5::timestamptz, $6, $7, $8)
       returning encode(sha256(content), 'hex') = sha256 as ok`,
      [o.bucket_id, o.name, o.metadata, o.created_at, o.updated_at, buf.length, sha, buf]
    )
    if (!saved.rows[0].ok) throw new Error(`Stored file ${i + 1} of ${objects.length} was not saved correctly. Nothing was saved.`)
    bytes += buf.length
  }
  console.log(`  ${"stored files".padEnd(32)} ${String(objects.length).padStart(6)} files (${bytes} bytes)  checksums match`)
  return objects.length
}

/** Adds the copied login accounts to this project's own Supabase Authentication. Sends no emails. */
async function addLogins(from: pg.Client, to: pg.Client) {
  const ready = (await to.query("select to_regclass('auth.users') is not null and to_regclass('auth.identities') is not null as ok")).rows[0].ok
  if (!ready) {
    console.log("  This database has no Supabase Authentication, so the logins are only in the copy.")
    return
  }
  for (const [name, copy] of [["users", "auth_users"], ["identities", "auth_identities"]]) {
    const own = (
      await to.query(
        `select attname::text as name, attgenerated <> '' as generated
           from pg_attribute where attrelid = $1::regclass and attnum > 0 and not attisdropped order by attnum`,
        [`auth.${name}`]
      )
    ).rows as { name: string; generated: boolean }[]
    const copied = (await describe(to, ARCHIVE, copy, copy)).columns.map((c) => c.name)
    const missing = copied.filter((c) => !own.some((o) => o.name === c))
    if (missing.length) throw new Error(`auth.${name} here has no column ${missing.join(", ")}. Nothing was saved.`)
    const cols = own.filter((c) => !c.generated && copied.includes(c.name)).map((c) => c.name)
    // Supabase Auth expects unused tokens to be empty, not null
    const tokens = name === "users" ? own.filter((c) => TOKEN.test(c.name)).map((c) => c.name) : []
    await to.query(
      `insert into auth.${id(name)} (${[...cols, ...tokens].map(id).join(", ")})
       select ${[...cols.map(id), ...tokens.map(() => "''")].join(", ")} from ${id(ARCHIVE)}.${id(copy)}
       on conflict (id) do update set ${cols.filter((c) => c !== "id").map((c) => `${id(c)} = excluded.${id(c)}`).join(", ")}`
    )
    const shared = own.filter((c) => copied.includes(c.name))
    const before = await fingerprint(from, "auth", name, shared)
    const after = await fingerprint(to, "auth", name, shared, `id in (select id from ${id(ARCHIVE)}.${id(copy)})`)
    if (before.rows !== after.rows || before.hash !== after.hash) throw new Error(`The logins in auth.${name} do not match the originals. Nothing was saved.`)
    console.log(`  ${`Authentication (${name})`.padEnd(32)} ${String(after.rows).padStart(6)} rows  checksum matches`)
  }
}

const DEFINITIONS = `
  with rel as (
    select c.oid, c.relname::text as name, c.relacl, c.relrowsecurity, c.relforcerowsecurity
      from pg_catalog.pg_class c
     where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
  ), fn as (
    select p.oid, p.oid::regprocedure::text as name, p.proacl
      from pg_catalog.pg_proc p
     where p.pronamespace = 'public'::regnamespace and p.prokind in ('f', 'p')
       and not exists (select 1 from pg_catalog.pg_depend d where d.objid = p.oid and d.deptype = 'e')
  )
  select 'constraint' as kind, rel.name as table_name, k.conname::text as name, pg_get_constraintdef(k.oid) as definition
    from pg_catalog.pg_constraint k join rel on rel.oid = k.conrelid
  union all
  select 'index', rel.name, i.indexrelid::regclass::text, pg_get_indexdef(i.indexrelid)
    from pg_catalog.pg_index i join rel on rel.oid = i.indrelid
  union all
  select 'column default', rel.name, a.attname::text, pg_get_expr(d.adbin, d.adrelid)
    from pg_catalog.pg_attrdef d
    join rel on rel.oid = d.adrelid
    join pg_catalog.pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
  union all
  select 'function', null, fn.name, pg_get_functiondef(fn.oid) from fn
  union all
  select 'function privileges', null, fn.name, fn.proacl::text from fn where fn.proacl is not null
  union all
  select 'trigger', t.tgrelid::regclass::text, t.tgname::text, pg_get_triggerdef(t.oid)
    from pg_catalog.pg_trigger t join pg_catalog.pg_class c on c.oid = t.tgrelid
   where not t.tgisinternal and c.relnamespace in ('public'::regnamespace, to_regnamespace('auth'))
  union all
  select 'row-level security', rel.name, null, case when relforcerowsecurity then 'forced' when relrowsecurity then 'on' else 'off' end from rel
  union all
  select 'table privileges', rel.name, null, rel.relacl::text from rel where rel.relacl is not null
  union all
  select 'policy', tablename::text, policyname::text,
         format('create policy %I on %I.%I as %s for %s to %s', policyname, schemaname, tablename, permissive, cmd,
                (select string_agg(case when r = 'public' then 'public' else quote_ident(r::text) end, ', ') from unnest(roles) r))
         || coalesce(' using (' || qual || ')', '') || coalesce(' with check (' || with_check || ')', '')
    from pg_catalog.pg_policies where schemaname in ('public', 'storage')
  union all
  select 'realtime publication', tablename::text, pubname::text, format('alter publication %I add table %I.%I', pubname, schemaname, tablename)
    from pg_catalog.pg_publication_tables where schemaname = 'public'
  union all
  select 'extension', null, extname::text, extversion from pg_catalog.pg_extension`

/** Saves the definitions of the old project's database objects as text. Nothing is created from them. */
async function copyDefinitions(from: pg.Client, to: pg.Client) {
  // with an empty search path, PostgreSQL writes every name with its schema
  await from.query("set local search_path = ''")
  const rows = (await from.query(DEFINITIONS)).rows as { kind: string; table_name: string | null; name: string | null; definition: string }[]
  await to.query(`create table ${id(ARCHIVE)}.database_objects (kind text not null, table_name text, name text, definition text not null)`)
  const saved = await to.query(
    `insert into ${id(ARCHIVE)}.database_objects (kind, table_name, name, definition)
     select * from unnest($1::text[], $2::text[], $3::text[], $4::text[])`,
    [rows.map((r) => r.kind), rows.map((r) => r.table_name), rows.map((r) => r.name), rows.map((r) => r.definition)]
  )
  if (saved.rowCount !== rows.length) throw new Error("The database definitions could not be saved completely. Nothing was saved.")
  console.log(`  ${"database definitions".padEnd(32)} ${String(rows.length).padStart(6)} saved as text`)
}

async function main() {
  const src = source()
  const from = new pg.Client({ ...src.db, connectionTimeoutMillis: 20_000 })
  const to = new pg.Client({ connectionString: config.databaseUrl(), connectionTimeoutMillis: 20_000 })

  try {
    await to.connect()
    await from.connect()
    await from.query("begin isolation level repeatable read read only")
    await from.query("set local timezone = 'UTC'")
    if (await sameServer(from, to)) throw new Error("DATABASE_URL is the old helpdesk's own database. Point it at the new database first.")
    await to.query("begin")
    await to.query("set local timezone = 'UTC'")

    // only ever replace a copy this script made
    const existing = (await to.query("select obj_description(oid, 'pg_namespace') as note from pg_namespace where nspname = $1", [ARCHIVE])).rows[0] as
      | { note: string | null }
      | undefined
    if (existing && !existing.note?.startsWith(MARKER)) throw new Error(`The database already has a schema "${ARCHIVE}" that this script did not create.`)
    if (existing) await to.query(`drop schema ${id(ARCHIVE)} cascade`)
    await to.query(`create schema ${id(ARCHIVE)}`)
    await to.query(`revoke all on schema ${id(ARCHIVE)} from public`)

    const names = (
      await from.query(
        `select c.relname::text as name from pg_class c join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relispartition order by 1`
      )
    ).rows.map((r) => r.name as string)
    const extra: typeof EXTRA = []
    for (const t of EXTRA) {
      if ((await from.query("select to_regclass($1) is not null as ok", [`${t.schema}.${t.name}`])).rows[0].ok) extra.push(t)
    }
    const tables = names.length + extra.length
    console.log(`Copying ${tables} tables, the stored files and the database definitions into schema "${ARCHIVE}":`)
    let rows = 0
    for (const name of names) rows += await copyTable(from, to, await describe(from, "public", name, name))
    for (const t of extra) rows += await copyTable(from, to, await describe(from, t.schema, t.name, t.target, t.skip))
    const files = await copyFiles(from, to, src.api, src.key)
    await addLogins(from, to)
    await copyDefinitions(from, to)

    // Supabase's API roles (used by the publishable and anon keys) must not be able to read the copy
    const open = (
      await to.query("select rolname from pg_roles where rolname in ('anon', 'authenticated') and has_schema_privilege(oid, $1, 'usage')", [ARCHIVE])
    ).rows
    if (open.length) throw new Error(`Supabase's API roles could read the copy. Nothing was saved.`)

    const note = `${MARKER} on ${new Date().toISOString()}: ${tables} tables, ${rows} rows, ${files} files`
    await to.query(`comment on schema ${id(ARCHIVE)} is '${note.replace(/'/g, "''")}'`)
    await to.query(DRY ? "rollback" : "commit")
    await from.query("commit")
    console.log(`${DRY ? "DRY RUN (nothing was saved). Checked" : "Saved"}: ${tables} tables, ${rows} rows and ${files} files, all identical to the original.`)
  } finally {
    // an open transaction is rolled back when its connection closes
    await Promise.allSettled([from.end(), to.end()])
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exitCode = 1
})
