/**
 * Runtime configuration from environment variables. Read lazily so that
 * `next build` can import modules without a configured environment.
 */
import path from "node:path"

function env(name: string): string | undefined {
  const v = process.env[name]
  return v === undefined || v === "" ? undefined : v
}

function bool(name: string, fallback: boolean): boolean {
  const v = env(name)
  if (v === undefined) return fallback
  return ["1", "true", "yes", "on"].includes(v.toLowerCase())
}

/** Supabase's public root CA, relative to the app folder (next.config.ts adds it to the build). */
const SUPABASE_CA = "db/certs/supabase-prod-ca-2021.crt"

function parseUrl(url: string | undefined): URL | null {
  try {
    return url ? new URL(url) : null
  } catch {
    return null
  }
}

function isSupabase(url: URL | null): boolean {
  return url !== null && /\.supabase\.(com|co)$/i.test(url.hostname)
}

export const config = {
  appUrl(): string {
    return (env("APP_URL") ?? "http://localhost:3000").replace(/\/+$/, "")
  },
  /** Serverless hosts (Vercel, AWS Lambda) run many short-lived copies of the app at the same time. */
  serverless(): boolean {
    return env("VERCEL") !== undefined || env("AWS_LAMBDA_FUNCTION_NAME") !== undefined
  },
  /**
   * Two adjustments for Supabase; the rest of the URL (including the password's encoding) is kept.
   *
   * - Supabase signs its database certificates with its own CA, which Node.js does not trust, so
   *   that CA is added unless the URL names one. It goes in the URL because pg lets the URL's TLS
   *   settings override its `ssl` option.
   * - Its session pooler (port 5432) refuses connections beyond 15 in total (EMAXCONNSESSION),
   *   which a few serverless copies use up. There the transaction pooler (port 6543) is used: it
   *   shares those connections between many clients. So app code must not rely on session state
   *   between queries outside a transaction (session advisory locks, SET, temp tables, LISTEN).
   */
  databaseUrl(): string {
    let url = env("DATABASE_URL")
    if (!url) throw new Error("DATABASE_URL is not set")
    const parsed = parseUrl(url)
    if (!parsed || !isSupabase(parsed)) return url
    if (config.serverless() && parsed.hostname.endsWith(".pooler.supabase.com") && parsed.port === "5432") {
      url = url.replace(`${parsed.hostname}:5432`, `${parsed.hostname}:6543`)
    }
    if (parsed.searchParams.has("sslrootcert")) return url
    return `${url}${parsed.search ? "&" : "?"}sslrootcert=${SUPABASE_CA}`
  },
  /** Connections per app process. Small on serverless hosts, where many processes share one limit. */
  databasePoolMax(): number {
    return Number(env("DATABASE_POOL_MAX") ?? (config.serverless() ? 5 : 10))
  },
  /**
   * Schema for every table of this product (default: the server's search_path, normally
   * `public`). Set it when sharing a database with another application, so the two never touch
   * each other's tables. Required on Supabase, whose public API keys can reach `public`.
   */
  databaseSchema(): string | undefined {
    const s = env("DATABASE_SCHEMA")
    if (s !== undefined && !/^[a-z_][a-z0-9_]{0,62}$/.test(s)) throw new Error("DATABASE_SCHEMA must be a lower-case identifier")
    if ((s === undefined || s === "public") && isSupabase(parseUrl(env("DATABASE_URL")))) {
      throw new Error("DATABASE_SCHEMA must be set to a schema other than public (e.g. itsm) when DATABASE_URL is a Supabase database")
    }
    return s
  },
  appSecret(): string {
    const s = env("APP_SECRET")
    if (!s || s.length < 32) {
      if (process.env.NODE_ENV === "production") {
        throw new Error("APP_SECRET must be set to at least 32 characters")
      }
      return "development-only-secret-do-not-use-in-production"
    }
    return s
  },
  productName(): string {
    return env("PRODUCT_NAME") ?? "ITSM Suite"
  },
  storageDir(): string {
    return path.resolve(env("STORAGE_DIR") ?? "./data/files")
  },
  migrationsDir(): string {
    return path.resolve(env("MIGRATIONS_DIR") ?? "./db/migrations")
  },
  migrateOnStart(): boolean {
    return bool("MIGRATE_ON_START", true)
  },
  workerEnabled(): boolean {
    return bool("WORKER_ENABLED", true)
  },
  cookieSecure(): boolean {
    const v = env("COOKIE_SECURE")
    if (v !== undefined) return bool("COOKIE_SECURE", false)
    return config.appUrl().startsWith("https://")
  },
  smtp() {
    return {
      host: env("SMTP_HOST"),
      port: Number(env("SMTP_PORT") ?? 587),
      secure: bool("SMTP_SECURE", false),
      user: env("SMTP_USER"),
      password: env("SMTP_PASSWORD"),
      from: env("SMTP_FROM"),
    }
  },
  clamavAddress(): string | undefined {
    return env("CLAMAV_ADDRESS")
  },
  licensePublicKeyFile(): string | undefined {
    return env("LICENSE_PUBLIC_KEY_FILE")
  },
  licensePublicKeyPem(): string | undefined {
    return env("LICENSE_PUBLIC_KEY")
  },
  logLevel(): string {
    return env("LOG_LEVEL") ?? "info"
  },
  maxUploadBytes(): number {
    return Number(env("MAX_UPLOAD_MB") ?? 25) * 1024 * 1024
  },
  bootstrap() {
    return {
      tenantName: env("BOOTSTRAP_TENANT_NAME") ?? "Default",
      adminEmail: env("BOOTSTRAP_ADMIN_EMAIL"),
      adminPassword: env("BOOTSTRAP_ADMIN_PASSWORD"),
    }
  },
}
