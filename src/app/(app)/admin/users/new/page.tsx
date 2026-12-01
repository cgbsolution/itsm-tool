import { requirePermission } from "@/lib/auth/session"
import { peopleOptions, roleCatalog } from "@/lib/admin/users"
import { organizationOptions } from "@/lib/admin/organizations"
import { loadTenantSettings } from "@/lib/itsm/config"
import { ActionForm, Reveal, SubmitButton } from "@/components/client"
import { FormField, FormSelect, PageHeader, SectionCard } from "@/components/common"
import { Input } from "@/components/ui/input"
import { UserDetailFields } from "../form"
import { createUserAction } from "../actions"

export const metadata = { title: "New user" }

export default async function NewUserPage() {
  const actor = await requirePermission("admin.users")
  const [roles, people, orgs, settings] = await Promise.all([roleCatalog(actor), peopleOptions(actor), organizationOptions(actor), loadTenantSettings(actor.tenantId)])
  const grantable = roles.filter((r) => r.grantable)
  return (
    <>
      <PageHeader title="New user" description={`Creates a local account in ${actor.tenant.name}`} back={{ href: "/admin/users", label: "Users" }} />
      <ActionForm action={createUserAction} className="max-w-3xl space-y-4">
        <SectionCard title="Details">
          <UserDetailFields people={people} organizations={orgs} emailEditable />
        </SectionCard>
        <SectionCard title="Access">
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Role" htmlFor="role" required hint="Roles that hold permissions you do not have are not offered.">
              <FormSelect id="role" name="role" required defaultValue="user">
                <optgroup label="Built-in roles">
                  {grantable
                    .filter((r) => r.system)
                    .map((r) => (
                      <option key={r.key} value={r.key}>
                        {r.name}
                      </option>
                    ))}
                </optgroup>
                {grantable.some((r) => !r.system) && (
                  <optgroup label="Custom roles">
                    {grantable
                      .filter((r) => !r.system)
                      .map((r) => (
                        <option key={r.key} value={r.key}>
                          {r.name}
                        </option>
                      ))}
                  </optgroup>
                )}
              </FormSelect>
            </FormField>
            <FormField label="Password" htmlFor="mode" required>
              <FormSelect id="mode" name="mode" defaultValue="invite">
                <option value="invite">Send an invitation to set a password</option>
                <option value="password">Set a temporary password now</option>
              </FormSelect>
            </FormField>
            <Reveal when="mode=password">
              <FormField
                label="Temporary password"
                htmlFor="password"
                className="sm:col-span-2"
                hint={`At least ${settings.password_min_length} characters. They must change it when they first sign in. Share it securely.`}
              >
                <Input id="password" name="password" type="password" autoComplete="new-password" minLength={settings.password_min_length} maxLength={200} />
              </FormField>
            </Reveal>
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground mt-3">
            An invitation emails a link that is valid for 72 hours; the account shows as “Invited” until a password is set. People who sign in with LDAP or single sign-on can get their
            account automatically at first sign-in, depending on the sign-in provider settings.
          </p>
        </SectionCard>
        <SubmitButton pendingText="Creating…">Create user</SubmitButton>
      </ActionForm>
    </>
  )
}
