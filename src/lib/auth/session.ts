/**
 * Cookie sessions. The cookie holds a random token; the database stores only
 * its SHA-256. httpOnly + SameSite=Lax (+ Secure behind HTTPS).
 */
import { cookies, headers } from "next/headers"
import { redirect } from "next/navigation"
import { after } from "next/server"
import { cache } from "react"
import { q1, exec, isUuid } from "@/lib/db"
import { config } from "@/lib/config"
import { randomToken, sha256Hex } from "@/lib/crypto"
import { log } from "@/lib/log"
import { permissionsFor, SYSTEM_ROLES, isSystemRole, type Permission } from "@/lib/auth/permissions"

export const SESSION_COOKIE = "itsm_session"
export const TENANT_COOKIE = "itsm_tenant"

export type TenantInfo = {
  id: string
  name: string
  slug: string
  brandName: string
  brandColor: string
  timezone: string
  requireMfa: boolean
  strictAssignment: boolean
  status: string
}

export type Actor = {
  id: string
  email: string
  name: string
  role: string
  roleName: string
  /** The tenant the actor is working in (a super admin can switch) */
  tenantId: string
  homeTenantId: string
  tenant: TenantInfo
  permissions: Set<Permission>
  groupIds: string[]
  isSuperadmin: boolean
  mfaEnabled: boolean
  mustChangePassword: boolean
  sessionId: string
  /** Background jobs act as the system (no user id is recorded) */
  isSystem?: boolean
}

/** Everything an Actor needs, from one query (ACTOR_COLUMNS + ACTOR_JOINS). */
type ActorRow = {
  user_id: string
  email: string
  full_name: string
  role: string
  status: string
  home_tenant_id: string
  mfa_enabled: boolean
  must_change_password: boolean
  tenant_id: string
  tenant_name: string
  tenant_slug: string
  tenant_status: string
  brand_name: string | null
  brand_color: string | null
  timezone: string | null
  require_mfa: boolean | null
  strict_assignment: boolean | null
  custom_role_name: string | null
  custom_permissions: string[] | null
  group_ids: string[]
}

const ACTOR_COLUMNS = `
  u.id as user_id, u.email, u.full_name, u.role, u.status, u.tenant_id as home_tenant_id, u.mfa_enabled, u.must_change_password,
  t.id as tenant_id, t.name as tenant_name, t.slug as tenant_slug, t.status as tenant_status,
  ts.brand_name, ts.brand_color, ts.timezone, ts.require_mfa, ts.strict_assignment,
  cr.name as custom_role_name, cr.permissions as custom_permissions,
  array(select gm.group_id::text from group_members gm join groups g on g.id = gm.group_id
         where gm.user_id = u.id and g.tenant_id = t.id and g.is_active) as group_ids`

/**
 * Joins for ACTOR_COLUMNS, after `users u`. $2 is the tenant to work in (or null): only a super
 * admin can choose one, and only one that exists. Everyone else works in their own tenant.
 */
const ACTOR_JOINS = `
  join tenants t on t.id = coalesce((select x.id from tenants x where u.role = 'superadmin' and x.id = $2::uuid), u.tenant_id)
  left join tenant_settings ts on ts.tenant_id = t.id
  left join custom_roles cr on cr.tenant_id = u.tenant_id and cr.key = u.role`

export function can(actor: Actor | null | undefined, perm: Permission): boolean {
  return !!actor && actor.permissions.has(perm)
}

export async function clientIp(): Promise<string | null> {
  const h = await headers()
  const fwd = h.get("x-forwarded-for")
  if (fwd) return fwd.split(",")[0].trim().slice(0, 64)
  return h.get("x-real-ip")?.slice(0, 64) ?? null
}

/** Builds the actor for a user id (also used by API-token requests). */
export async function actorForUser(userId: string, sessionId: string, tenantOverride?: string | null): Promise<Actor | null> {
  const row = await q1<ActorRow>(`select ${ACTOR_COLUMNS} from users u ${ACTOR_JOINS} where u.id = $1`, [
    userId,
    isUuid(tenantOverride) ? tenantOverride : null,
  ])
  return row && buildActor(row, sessionId)
}

function buildActor(row: ActorRow, sessionId: string): Actor | null {
  if (row.status !== "active") return null
  const isSuperadmin = row.role === "superadmin"
  // a suspended tenant's people cannot sign in or use the API (super admins can still manage it)
  if (row.tenant_status === "suspended" && !isSuperadmin) return null
  return {
    id: row.user_id,
    email: row.email,
    name: row.full_name || row.email,
    role: row.role,
    roleName: isSystemRole(row.role) ? SYSTEM_ROLES[row.role].name : (row.custom_role_name ?? row.role),
    tenantId: row.tenant_id,
    homeTenantId: row.home_tenant_id,
    tenant: {
      id: row.tenant_id,
      name: row.tenant_name,
      slug: row.tenant_slug,
      brandName: row.brand_name || row.tenant_name || config.productName(),
      brandColor: row.brand_color || "#2563eb",
      timezone: row.timezone || "UTC",
      requireMfa: !!row.require_mfa,
      strictAssignment: row.strict_assignment ?? true,
      status: row.tenant_status,
    },
    permissions: permissionsFor(row.role, row.custom_permissions),
    groupIds: row.group_ids,
    isSuperadmin,
    mfaEnabled: row.mfa_enabled,
    mustChangePassword: row.must_change_password,
    sessionId,
  }
}

type Session = { actor: Actor; mfaPending: boolean }

/** The signed-in session for this request: one query, cached per request. */
export const getSession = cache(async (): Promise<Session | null> => {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (!token || token.length > 200) return null
  const tenant = store.get(TENANT_COOKIE)?.value
  const row = await q1<ActorRow & { session_id: string; mfa_pending: boolean; last_seen_at: Date }>(
    `select s.id as session_id, s.mfa_pending, s.last_seen_at, ${ACTOR_COLUMNS}
       from sessions s join users u on u.id = s.user_id ${ACTOR_JOINS}
      where s.id = $1 and s.expires_at > now()`,
    [sha256Hex(token), isUuid(tenant) ? tenant : null]
  )
  const actor = row && buildActor(row, row.session_id)
  if (!actor) return null
  if (Date.now() - new Date(row.last_seen_at).getTime() > 5 * 60_000) after(() => touchLastSeen(row.session_id))
  return { actor, mfaPending: row.mfa_pending }
})

/** Records activity. Runs after the response, so the page does not wait for it. */
async function touchLastSeen(sessionId: string) {
  try {
    await exec(
      `with s as (update sessions set last_seen_at = now() where id = $1 returning user_id)
       update users set last_seen_at = now() from s where users.id = s.user_id`,
      [sessionId]
    )
  } catch (err) {
    log.warn("session.touch_failed", { err })
  }
}

/** The fully signed-in actor (MFA done), or null. */
export async function currentActor(): Promise<Actor | null> {
  const s = await getSession()
  if (!s || s.mfaPending) return null
  return s.actor
}

/** For pages and server actions: the actor, or a redirect to sign-in. */
export async function requireActor(): Promise<Actor> {
  const s = await getSession()
  if (!s) redirect("/login")
  if (s.mfaPending) redirect("/login/mfa")
  // enforced here (not only in the layout) so no page renders before these steps are done
  if (s.actor.mustChangePassword) redirect("/account/password")
  if (s.actor.tenant.requireMfa && !s.actor.mfaEnabled) redirect("/account/mfa")
  return s.actor
}

export async function requirePermission(perm: Permission): Promise<Actor> {
  const actor = await requireActor()
  if (!actor.permissions.has(perm)) redirect("/denied")
  return actor
}

export async function requireAnyPermission(perms: Permission[]): Promise<Actor> {
  const actor = await requireActor()
  if (!perms.some((p) => actor.permissions.has(p))) redirect("/denied")
  return actor
}

/** Creates a session and sets the cookie (server actions / route handlers only). */
export async function startSession(userId: string, opts: { mfaPending: boolean; hours: number }): Promise<void> {
  const token = randomToken(32)
  const h = await headers()
  await exec(
    `insert into sessions (id, user_id, mfa_pending, expires_at, ip, user_agent)
     values ($1, $2, $3, now() + make_interval(hours => $4), $5, $6)`,
    [sha256Hex(token), userId, opts.mfaPending, opts.hours, await clientIp(), (h.get("user-agent") ?? "").slice(0, 300)]
  )
  const store = await cookies()
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.cookieSecure(),
    path: "/",
    maxAge: opts.hours * 3600,
  })
}

export async function completeMfa(sessionId: string): Promise<void> {
  await exec("update sessions set mfa_pending = false where id = $1", [sessionId])
}

export async function endSession(): Promise<void> {
  const store = await cookies()
  const token = store.get(SESSION_COOKIE)?.value
  if (token) await exec("delete from sessions where id = $1", [sha256Hex(token)])
  store.delete(SESSION_COOKIE)
  store.delete(TENANT_COOKIE)
}

/** Signs a user out everywhere (password change, disable, role change). */
export async function revokeUserSessions(userId: string, exceptSessionId?: string): Promise<void> {
  if (exceptSessionId) await exec("delete from sessions where user_id = $1 and id <> $2", [userId, exceptSessionId])
  else await exec("delete from sessions where user_id = $1", [userId])
}
