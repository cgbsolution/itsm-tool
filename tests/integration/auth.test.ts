/** Password sign-in against a real PostgreSQL database (see tickets.test.ts for the setup). */
import { beforeAll, afterAll, describe, expect, it } from "vitest"
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://itsm:itsm_dev_password@localhost:5544/itsm_test"

const { pool, q1, exec } = await import("@/lib/db")
const { migrate } = await import("@/lib/db/migrate")
const { createTenant } = await import("@/lib/tenants")
const { hashPassword } = await import("@/lib/auth/password")
const { LOGIN_FAILED, passwordLogin } = await import("@/lib/auth/login")

let reachable = true
try {
  await pool().query("select 1")
} catch {
  reachable = false
}

const PASSWORD = "Blue-Kettle-42"
const stamp = Date.now()
// rate limits are per address and last 10 minutes: a new address per run keeps runs independent
const ip = `10.${(stamp >> 16) & 255}.${(stamp >> 8) & 255}.${stamp & 255}`
let tenantId = ""

async function addUser(name: string): Promise<{ id: string; email: string }> {
  const email = `${name}.${stamp}@auth.test`
  const row = await q1<{ id: string }>(
    "insert into users (tenant_id, email, full_name, role, password_hash) values ($1, $2, $3, 'user', $4) returning id",
    [tenantId, email, name, await hashPassword(PASSWORD)]
  )
  return { id: row!.id, email }
}

const state = (id: string) => q1<{ failed_logins: number; locked: boolean }>("select failed_logins, coalesce(locked_until > now(), false) as locked from users where id = $1", [id])

describe.skipIf(!reachable)("password sign-in (integration)", () => {
  beforeAll(async () => {
    await migrate()
    tenantId = await createTenant(`Auth Test ${stamp}`, { timezone: "UTC" })
  })
  afterAll(async () => {
    await pool().end()
  })

  it("locks an account after five wrong passwords, and records it", async () => {
    const u = await addUser("lock")
    for (let i = 1; i <= 4; i++) {
      expect(await passwordLogin(u.email, "wrong-password", ip)).toEqual({ ok: false, error: LOGIN_FAILED })
      expect(await state(u.id)).toEqual({ failed_logins: i, locked: false })
    }
    expect(await passwordLogin(u.email, "wrong-password", ip)).toEqual({ ok: false, error: LOGIN_FAILED })
    expect(await state(u.id)).toEqual({ failed_logins: 5, locked: true })

    // locked means locked, even with the right password
    const locked = await passwordLogin(u.email, PASSWORD, ip)
    expect(locked).toMatchObject({ ok: false, error: expect.stringMatching(/locked/) })
    const audit = await q1<{ failed: number; locked: number }>(
      `select count(*) filter (where action = 'auth.login_failed') as failed, count(*) filter (where action = 'auth.account_locked') as locked
         from audit_log where entity_id = $1`,
      [u.id]
    )
    expect(audit).toEqual({ failed: 4, locked: 1 })

    // it ends by itself
    await exec("update users set locked_until = now() - interval '1 minute' where id = $1", [u.id])
    expect(await passwordLogin(u.email, PASSWORD, ip)).toMatchObject({ ok: true, userId: u.id })
    expect(await state(u.id)).toEqual({ failed_logins: 0, locked: false })
  })

  it("forgets earlier mistakes after a correct password", async () => {
    const u = await addUser("reset")
    await passwordLogin(u.email, "wrong-password", ip)
    expect(await state(u.id)).toEqual({ failed_logins: 1, locked: false })
    expect(await passwordLogin(u.email, PASSWORD, ip)).toMatchObject({ ok: true })
    expect(await state(u.id)).toEqual({ failed_logins: 0, locked: false })
  })
})
