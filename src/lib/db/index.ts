/**
 * PostgreSQL access. Server-side only: the browser never talks to the database.
 * Every query that touches tenant data must filter on tenant_id explicitly.
 */
import pg from "pg"
import { attachDatabasePool } from "@vercel/functions/db-connections"
import { config } from "@/lib/config"
import { isConnectionError, withConnectRetry } from "@/lib/db/retry"
import { log } from "@/lib/log"

const { Pool, types } = pg
export type PoolClient = pg.PoolClient
export type Db = pg.Pool | pg.PoolClient

// numeric -> number, int8 (count(*), bigserial) -> number, date -> 'YYYY-MM-DD' string
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)))
types.setTypeParser(20, (v) => (v === null ? null : Number(v)))
types.setTypeParser(1082, (v) => v)

const g = globalThis as unknown as { __itsmPool?: pg.Pool }

export function pool(): pg.Pool {
  if (!g.__itsmPool) {
    const schema = config.databaseSchema()
    const serverless = config.serverless()
    const p = new Pool({
      connectionString: config.databaseUrl(),
      max: config.databasePoolMax(),
      // a paused serverless copy cannot close idle connections, so it must not keep them for long
      idleTimeoutMillis: serverless ? 5_000 : 30_000,
      connectionTimeoutMillis: 10_000,
      keepAlive: true,
      // only this schema is visible, so a missing table fails instead of resolving to another
      // application's `public` table (startup parameter: both Supabase poolers honour it and
      // never share a connection between clients with different search paths)
      options: schema ? `-c search_path=${schema}` : undefined,
    })
    p.on("error", (err) => log.error("db.pool_error", { err }))
    // on Vercel: closes idle connections before the copy is paused (does nothing elsewhere)
    if (serverless) attachDatabasePool(p)
    g.__itsmPool = p
  }
  return g.__itsmPool
}

/**
 * A pooled connection. A refused or dropped connection (a full pooler, a network blip) is tried
 * again for a few seconds: nothing has been sent yet, so this is safe for writes too.
 */
function connect(p: pg.Pool): Promise<pg.PoolClient> {
  return withConnectRetry(() => p.connect(), (err, attempt) => log.warn("db.connect_retry", { attempt, err }))
}

async function runOnPool(p: pg.Pool, sql: string, params: unknown[]): Promise<pg.QueryResult> {
  const client = await connect(p)
  try {
    const res = await client.query(sql, params)
    client.release()
    return res
  } catch (err) {
    client.release(err as Error)
    throw err
  }
}

async function run(sql: string, params: unknown[], db: Db): Promise<pg.QueryResult> {
  if (!(db instanceof Pool)) return db.query(sql, params)
  try {
    return await runOnPool(db, sql, params)
  } catch (err) {
    // the connection was dropped while idle: repeat reads only, since a write may have been applied
    if (!isConnectionError(err) || !/^\s*select\b/i.test(sql)) throw err
    log.warn("db.read_retry", { err })
    return runOnPool(db, sql, params)
  }
}

/** Rows of a query. */
export async function q<T = Record<string, unknown>>(sql: string, params: unknown[] = [], db: Db = pool()): Promise<T[]> {
  return (await run(sql, params, db)).rows as T[]
}

/** First row, or null. */
export async function q1<T = Record<string, unknown>>(sql: string, params: unknown[] = [], db: Db = pool()): Promise<T | null> {
  return ((await run(sql, params, db)).rows[0] as T) ?? null
}

/** Number of affected rows. */
export async function exec(sql: string, params: unknown[] = [], db: Db = pool()): Promise<number> {
  return (await run(sql, params, db)).rowCount ?? 0
}

/** Runs `fn` in a transaction; rolls back on any error. */
export async function tx<T>(fn: (db: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await connect(pool())
  let broken: Error | undefined
  try {
    await client.query("begin")
    const result = await fn(client)
    await client.query("commit")
    return result
  } catch (err) {
    await client.query("rollback").catch((e) => {
      broken = e as Error // never hand a connection with an open transaction to the next request
    })
    throw err
  } finally {
    client.release(broken)
  }
}

/** Builds positional parameters for dynamic SQL: `where.push(\`x = ${p.add(v)}\`)`. */
export class Params {
  values: unknown[] = []
  add(value: unknown): string {
    this.values.push(value)
    return `$${this.values.length}`
  }
}

export function isUniqueViolation(err: unknown, constraint?: string): boolean {
  const e = err as { code?: string; constraint?: string }
  return e?.code === "23505" && (!constraint || e.constraint === constraint)
}

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function isUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v)
}
