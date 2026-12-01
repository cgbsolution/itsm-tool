import Link from "next/link"
import { revalidatePath } from "next/cache"
import { requireActor } from "@/lib/auth/session"
import { q, q1, exec } from "@/lib/db"
import { ActionForm, SubmitButton } from "@/components/client"
import { KeyValues, PageHeader, SectionCard, When } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { disableMfaAction } from "../../(auth)/actions"
import { fail, ok, type FormState } from "@/lib/actions"
import { str } from "@/lib/validate"
import { isValidTimeZone } from "@/lib/itsm/clock"
import { Field, FieldLabel } from "@/components/ui/field"

export const metadata = { title: "Profile" }

async function saveProfile(_: FormState, fd: FormData): Promise<FormState> {
  "use server"
  const actor = await requireActor()
  try {
    const tz = str(fd.get("timezone"), 64)
    if (tz && !isValidTimeZone(tz)) return { error: "Unknown time zone" }
    await exec("update users set full_name = coalesce($2, full_name), phone = $3, timezone = $4, updated_at = now() where id = $1", [
      actor.id,
      str(fd.get("full_name"), 200),
      str(fd.get("phone"), 50),
      tz,
    ])
    revalidatePath("/profile")
    return ok("Saved")
  } catch (e) {
    return fail(e)
  }
}

async function signOutOthers(): Promise<FormState> {
  "use server"
  const actor = await requireActor()
  await exec("delete from sessions where user_id = $1 and id <> $2", [actor.id, actor.sessionId])
  revalidatePath("/profile")
  return ok("Signed out of all other sessions")
}

export default async function ProfilePage() {
  const actor = await requireActor()
  const [u, sessions] = await Promise.all([
    q1<{ full_name: string; email: string; phone: string | null; timezone: string | null; auth_source: string; mfa_enabled: boolean; last_login_at: Date | null; department: string | null; designation: string | null }>(
      "select full_name, email, phone, timezone, auth_source, mfa_enabled, last_login_at, department, designation from users where id = $1",
      [actor.id]
    ),
    q<{ id: string; created_at: Date; last_seen_at: Date; ip: string | null; user_agent: string | null }>(
      "select id, created_at, last_seen_at, ip, user_agent from sessions where user_id = $1 and expires_at > now() order by last_seen_at desc",
      [actor.id]
    ),
  ])
  const tz = actor.tenant.timezone
  return (
    <>
      <PageHeader title="Profile & security" />
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Your details">
          <ActionForm action={saveProfile} className="space-y-5">
            <Field>
              <FieldLabel htmlFor="full_name">Name</FieldLabel>
              <Input id="full_name" name="full_name" defaultValue={u?.full_name} />
            </Field>
            <Field>
              <FieldLabel htmlFor="phone">Phone</FieldLabel>
              <Input id="phone" name="phone" defaultValue={u?.phone ?? ""} />
            </Field>
            <Field>
              <FieldLabel htmlFor="timezone">Time zone</FieldLabel>
              <Input id="timezone" name="timezone" defaultValue={u?.timezone ?? ""} placeholder={tz} />
            </Field>
            <KeyValues items={[["Email", u?.email], ["Role", actor.roleName], ["Department", u?.department], ["Sign-in", u?.auth_source === "local" ? "Password" : u?.auth_source?.toUpperCase()]]} />
            <SubmitButton>Save</SubmitButton>
          </ActionForm>
        </SectionCard>
        <div className="space-y-6">
          <SectionCard title="Sign-in security">
            <div className="space-y-3 text-sm">
              {u?.auth_source === "local" && (
                <p>
                  <Button asChild variant="outline"><Link href="/account/password">Change password</Link></Button>
                </p>
              )}
              <p>
                Two-step sign-in is <strong>{u?.mfa_enabled ? "on" : "off"}</strong>.
              </p>
              {u?.mfa_enabled ? (
                !actor.tenant.requireMfa && (
                  <ActionForm action={disableMfaAction} className="flex gap-2">
                    {u.auth_source === "local" && <Input type="password" name="current" placeholder="Your password" required />}
                    <SubmitButton variant="destructive">Turn off</SubmitButton>
                  </ActionForm>
                )
              ) : (
                <Button asChild><Link href="/account/mfa">Set up two-step sign-in</Link></Button>
              )}
            </div>
          </SectionCard>
          <SectionCard title={`Active sessions (${sessions.length})`} actions={sessions.length > 1 && <ActionForm action={signOutOthers}><SubmitButton variant="outline" size="sm">Sign out others</SubmitButton></ActionForm>}>
            <ul className="space-y-2 text-sm">
              {sessions.map((s) => (
                <li key={s.id} className="flex justify-between gap-2">
                  <span className="truncate text-foreground/80">
                    {s.id === actor.sessionId && <strong>This device · </strong>}
                    {s.user_agent?.slice(0, 60) ?? "Unknown browser"} {s.ip ? `· ${s.ip}` : ""}
                  </span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    <When value={s.last_seen_at} timeZone={tz} />
                  </span>
                </li>
              ))}
            </ul>
          </SectionCard>
        </div>
      </div>
    </>
  )
}
