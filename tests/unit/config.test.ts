import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { config } from "@/lib/config"

const POOLER = "postgresql://postgres.ref:p%40ss%2Fword@aws-1-region.pooler.supabase.com:5432/postgres"
const LOCAL = "postgres://itsm:secret@localhost:5544/itsm"
const CA = "sslrootcert=db/certs/supabase-prod-ca-2021.crt"

beforeEach(() => {
  vi.stubEnv("VERCEL", "")
  vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "")
})
afterEach(() => vi.unstubAllEnvs())

describe("databaseUrl on serverless hosts", () => {
  it("uses Supabase's transaction pooler, keeping the rest of the URL", () => {
    vi.stubEnv("DATABASE_URL", `${POOLER}?sslmode=verify-full`)
    vi.stubEnv("VERCEL", "1")
    expect(config.databaseUrl()).toBe(`${POOLER.replace(":5432", ":6543")}?sslmode=verify-full&${CA}`)
    vi.stubEnv("DATABASE_URL", `${POOLER}?sslrootcert=/etc/ssl/own.crt`)
    expect(config.databaseUrl()).toBe(`${POOLER.replace(":5432", ":6543")}?sslrootcert=/etc/ssl/own.crt`)
  })

  it("keeps the session pooler on a normal server", () => {
    vi.stubEnv("DATABASE_URL", POOLER)
    expect(config.databaseUrl()).toContain(":5432/")
  })

  it("leaves direct connections and other databases alone", () => {
    vi.stubEnv("VERCEL", "1")
    vi.stubEnv("DATABASE_URL", LOCAL)
    expect(config.databaseUrl()).toBe(LOCAL)
    const direct = "postgresql://postgres:p@db.ref.supabase.co:5432/postgres"
    vi.stubEnv("DATABASE_URL", direct)
    expect(config.databaseUrl()).toBe(`${direct}?${CA}`)
  })
})

describe("databaseUrl", () => {
  it("adds the bundled CA to Supabase URLs without changing the rest", () => {
    vi.stubEnv("DATABASE_URL", `${POOLER}?sslmode=verify-full`)
    expect(config.databaseUrl()).toBe(`${POOLER}?sslmode=verify-full&${CA}`)
    vi.stubEnv("DATABASE_URL", POOLER)
    expect(config.databaseUrl()).toBe(`${POOLER}?${CA}`)
  })

  it("keeps a CA named in the URL", () => {
    const url = `${POOLER}?sslmode=verify-full&sslrootcert=/etc/ssl/own.crt`
    vi.stubEnv("DATABASE_URL", url)
    expect(config.databaseUrl()).toBe(url)
  })

  it("leaves other databases alone, including lookalike hosts", () => {
    for (const url of [LOCAL, "postgres://u:p@db.supabase.com.example.org/x", "postgres://u:p@notsupabase.com/x"]) {
      vi.stubEnv("DATABASE_URL", url)
      expect(config.databaseUrl()).toBe(url)
    }
  })
})

describe("databaseSchema", () => {
  it("refuses to use public on Supabase", () => {
    for (const url of [POOLER, "postgresql://postgres:p@db.ref.supabase.co:5432/postgres"]) {
      vi.stubEnv("DATABASE_URL", url)
      for (const schema of ["", "public"]) {
        vi.stubEnv("DATABASE_SCHEMA", schema)
        expect(() => config.databaseSchema()).toThrow(/DATABASE_SCHEMA must be set/)
      }
    }
  })

  it("accepts a private schema on Supabase", () => {
    vi.stubEnv("DATABASE_URL", POOLER)
    vi.stubEnv("DATABASE_SCHEMA", "itsm")
    expect(config.databaseSchema()).toBe("itsm")
  })

  it("stays optional on other databases", () => {
    vi.stubEnv("DATABASE_URL", LOCAL)
    vi.stubEnv("DATABASE_SCHEMA", "")
    expect(config.databaseSchema()).toBeUndefined()
  })
})
