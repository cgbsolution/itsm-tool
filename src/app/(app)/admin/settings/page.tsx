import { requirePermission } from "@/lib/auth/session"
import { getGeneralSettings } from "@/lib/sysadmin/settings"
import { ActionForm, SubmitButton } from "@/components/client"
import { FormField, PageHeader, SectionCard } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatDateTime } from "@/lib/format"
import { saveSettingsAction } from "./actions"

export const metadata = { title: "Tenant settings" }

export default async function SettingsPage() {
  const actor = await requirePermission("admin.settings")
  const s = await getGeneralSettings(actor)
  return (
    <>
      <PageHeader
        title="Tenant settings"
        description={<>Branding, sign-in policy and email-to-ticket for {actor.tenant.name}{s.updated_at ? ` · last saved ${formatDateTime(s.updated_at, actor.tenant.timezone)}` : ""}</>}
        back={{ href: "/admin", label: "Administration" }}
      />
      <ActionForm action={saveSettingsAction} className="max-w-3xl space-y-4">
        <SectionCard title="Branding">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Brand name" htmlFor="brand_name" hint={`Shown in the sidebar and in emails. Empty = the tenant name (${actor.tenant.name}).`}>
              <Input id="brand_name" name="brand_name" maxLength={100} defaultValue={s.brand_name ?? ""} />
            </FormField>
            <FormField label="Brand colour" htmlFor="brand_color" hint="Buttons, links and the email header.">
              <div className="flex items-center gap-2">
                <input id="brand_color" name="brand_color" type="color" className="h-11 w-16 cursor-pointer rounded-lg border bg-card p-1" defaultValue={s.brand_color} />
                <code className="text-xs text-muted-foreground">{s.brand_color}</code>
              </div>
            </FormField>
            <FormField label="Support email" htmlFor="support_email" hint="Where people can write to the service desk." className="sm:col-span-2">
              <Input id="support_email" name="support_email" type="email" maxLength={254} defaultValue={s.support_email ?? ""} placeholder="servicedesk@example.com" />
            </FormField>
          </div>
        </SectionCard>

        <SectionCard title="Sign-in policy">
          <div className="space-y-4">
            <Label className="items-start font-normal">
              <Checkbox name="require_mfa" defaultChecked={s.require_mfa} className="mt-0.5" />
              <span>
                <span className="font-medium">Require two-step sign-in</span>
                <span className="block text-xs text-muted-foreground">Everyone must set up an authenticator app at their next sign-in (including you, if you have not yet).</span>
              </span>
            </Label>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Minimum password length" htmlFor="password_min_length" hint="8 to 128 characters. Applies to new passwords.">
                <Input id="password_min_length" name="password_min_length" type="number" min={8} max={128} required defaultValue={s.password_min_length} />
              </FormField>
              <FormField label="Session length (hours)" htmlFor="session_hours" hint="1 to 720. People are signed out after this long.">
                <Input id="session_hours" name="session_hours" type="number" min={1} max={720} required defaultValue={s.session_hours} />
              </FormField>
            </div>
          </div>
        </SectionCard>

        <SectionCard title="Email-to-ticket">
          <Label className="items-start font-normal">
            <Checkbox name="inbound_create_users" defaultChecked={s.inbound_create_users} className="mt-0.5" />
            <span>
              <span className="font-medium">Create accounts for unknown senders</span>
              <span className="block text-xs text-muted-foreground">
                When an email arrives from an address without an account, create a requester account for it. Otherwise the ticket keeps only the sender&apos;s name and address.
              </span>
            </span>
          </Label>
        </SectionCard>

        <div>
          <SubmitButton pendingText="Saving…">Save settings</SubmitButton>
        </div>
      </ActionForm>
    </>
  )
}
