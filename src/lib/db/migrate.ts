/**
 * Schema migrations: plain SQL files `db/migrations/NNNN_name.sql`, applied in
 * order, each in its own transaction, recorded in `schema_migrations` with a
 * checksum. An advisory lock held by that transaction makes concurrent starts
 * safe. (Not a session lock: behind a transaction pooler, it could be taken on
 * one connection and released on another.) When nothing is pending, a start
 * costs a single query.
 */
import fs from "node:fs/promises"
import path from "node:path"
import crypto from "node:crypto"
import { pool, q, tx } from "@/lib/db"
import { config } from "@/lib/config"
import { log } from "@/lib/log"

const LOCK_KEY = 7311000

function checksum(sql: string) {
  return crypto.createHash("sha256").update(sql.replace(/\r\n/g, "\n")).digest("hex")
}

async function migrationFiles(dir: string) {
  const names = (await fs.readdir(dir)).filter((f) => /^\d{4}_[a-z0-9_]+\.sql$/i.test(f)).sort()
  return Promise.all(
    names.map(async (name) => {
      const sql = await fs.readFile(path.join(dir, name), "utf8")
      return { version: name.replace(/\.sql$/i, ""), sql, checksum: checksum(sql) }
    })
  )
}

/** Applied migrations (version -> checksum), or null when the table does not exist yet. */
async function appliedMigrations(): Promise<Map<string, string> | null> {
  try {
    const rows = await q<{ version: string; checksum: string }>("select version, checksum from schema_migrations")
    return new Map(rows.map((r) => [r.version, r.checksum]))
  } catch (err) {
    if ((err as { code?: string }).code === "42P01") return null // undefined_table
    throw err
  }
}

export async function migrate(dir = config.migrationsDir()): Promise<{ applied: string[]; total: number }> {
  const files = await migrationFiles(dir)
  let done = await appliedMigrations()
  if (!done) {
    const schema = config.databaseSchema()
    await tx(async (db) => {
      await db.query("select pg_advisory_xact_lock($1)", [LOCK_KEY])
      if (schema) await db.query(`create schema if not exists "${schema}"`)
      await db.query(
        `create table if not exists schema_migrations (
           version text primary key,
           checksum text not null,
           applied_at timestamptz not null default now()
         )`
      )
    })
    done = (await appliedMigrations()) ?? new Map<string, string>()
  }

  const applied: string[] = []
  for (const f of files) {
    const previous = done.get(f.version)
    if (previous) {
      if (previous !== f.checksum) log.warn("db.migration_changed_after_apply", { version: f.version })
      continue
    }
    try {
      const ran = await tx(async (db) => {
        await db.query("select pg_advisory_xact_lock($1)", [LOCK_KEY])
        // another copy of the app may have applied it while this one waited for the lock
        if ((await db.query("select 1 from schema_migrations where version = $1", [f.version])).rowCount) return false
        await db.query(f.sql)
        await db.query("insert into schema_migrations (version, checksum) values ($1, $2)", [f.version, f.checksum])
        return true
      })
      if (!ran) continue
    } catch (err) {
      throw new Error(`Migration ${f.version} failed: ${(err as Error).message}`)
    }
    applied.push(f.version)
    log.info("db.migration_applied", { version: f.version })
  }
  return { applied, total: files.length }
}

/** Migrations on disk that the database has not applied (for the readiness check). */
export async function pendingMigrations(dir = config.migrationsDir()): Promise<string[]> {
  const files = await migrationFiles(dir)
  let applied = new Set<string>()
  try {
    const res = await pool().query("select version from schema_migrations")
    applied = new Set((res.rows as { version: string }[]).map((r) => r.version))
  } catch {
    // table missing: everything is pending
  }
  return files.map((f) => f.version).filter((v) => !applied.has(v))
}
