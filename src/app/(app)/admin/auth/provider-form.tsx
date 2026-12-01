import { ActionForm, SubmitButton } from "@/components/client"
import { FormField, FormSelect, SectionCard } from "@/components/common"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { formatGroupRoleMap, DEFAULT_OIDC_SCOPES } from "@/lib/sysadmin/validate"
import type { ProviderKind, ProviderView } from "@/lib/sysadmin/auth-providers"
import { saveProviderAction } from "./actions"

type Cfg = Record<string, unknown>

const s = (v: unknown) => (typeof v === "string" ? v : "")
const list = (v: unknown) => (Array.isArray(v) ? v.map(String).join(", ") : "")

function RoleSelect({ name, roles, value }: { name: string; roles: { key: string; name: string }[]; value: string }) {
  return (
    <FormSelect id={name} name={name} defaultValue={value}>
      {roles.map((r) => (
        <option key={r.key} value={r.key}>
          {r.name} ({r.key})
        </option>
      ))}
    </FormSelect>
  )
}

export function ProviderForm({ kind, provider, roles }: { kind: ProviderKind; provider: ProviderView | null; roles: { key: string; name: string }[] }) {
  const c: Cfg = provider?.config ?? {}
  const secretSet = !!provider?.secret_set
  const roleKeys = roles.map((r) => r.key).join(", ")
  return (
    <ActionForm action={saveProviderAction.bind(null, provider?.id ?? null, kind)} className="space-y-4">
      <SectionCard title={kind === "ldap" ? "LDAP / Active Directory" : "OpenID Connect"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Name" htmlFor="name" required hint="Shown to administrators (for example “Corporate AD”).">
            <Input id="name" name="name" required maxLength={100} defaultValue={provider?.name ?? ""} />
          </FormField>
          <div className="flex items-end pb-2">
            <Label className="font-normal">
              <Checkbox name="enabled" defaultChecked={provider?.enabled ?? false} /> Enabled (people can sign in with it)
            </Label>
          </div>

          {kind === "ldap" ? (
            <>
              <FormField label="Server URL" htmlFor="url" required hint="ldaps://dc1.corp.local:636, or ldap://…:389 with StartTLS.">
                <Input id="url" name="url" required maxLength={500} className="font-mono" defaultValue={s(c.url)} placeholder="ldaps://dc1.corp.local:636" />
              </FormField>
              <div className="flex items-end pb-2">
                <Label className="font-normal">
                  <Checkbox name="start_tls" defaultChecked={c.start_tls === true} /> Use StartTLS (with ldap://)
                </Label>
              </div>
              <FormField label="CA certificate file" htmlFor="ca_file" hint="Optional. Absolute path of a PEM file on this server, for a private certificate authority." className="sm:col-span-2">
                <Input id="ca_file" name="ca_file" maxLength={500} className="font-mono" defaultValue={s(c.ca_file)} placeholder="/etc/itsm/corp-ca.pem" />
              </FormField>
              <FormField label="Bind DN (service account)" htmlFor="bind_dn" required>
                <Input id="bind_dn" name="bind_dn" required maxLength={1000} className="font-mono" defaultValue={s(c.bind_dn)} placeholder="CN=svc-itsm,OU=Service Accounts,DC=corp,DC=local" />
              </FormField>
              <FormField label="Bind password" htmlFor="secret" hint={secretSet ? "A password is set. Leave empty to keep it." : "Stored encrypted; never shown again."}>
                <Input id="secret" name="secret" type="password" autoComplete="new-password" maxLength={1000} placeholder={secretSet ? "•••••••• (set)" : ""} />
                {secretSet && (
                  <Label className="mt-1 text-xs text-foreground/80 font-normal">
                    <Checkbox name="secret_clear" /> Clear the stored password
                  </Label>
                )}
              </FormField>
              <FormField label="Base DN" htmlFor="base_dn" required hint="Where to look for people.">
                <Input id="base_dn" name="base_dn" required maxLength={1000} className="font-mono" defaultValue={s(c.base_dn)} placeholder="OU=Staff,DC=corp,DC=local" />
              </FormField>
              <FormField label="User filter" htmlFor="user_filter" hint="Optional. {{email}} and {{username}} are replaced. Empty = mail, userPrincipalName or sAMAccountName.">
                <Input id="user_filter" name="user_filter" maxLength={1000} className="font-mono" defaultValue={s(c.user_filter)} placeholder="(&(objectClass=person)(mail={{email}}))" />
              </FormField>
              <FormField label="Email attribute" htmlFor="email_attr">
                <Input id="email_attr" name="email_attr" maxLength={64} className="font-mono" defaultValue={s(c.email_attr) || "mail"} />
              </FormField>
              <FormField label="Name attribute" htmlFor="name_attr">
                <Input id="name_attr" name="name_attr" maxLength={64} className="font-mono" defaultValue={s(c.name_attr) || "displayName"} />
              </FormField>
            </>
          ) : (
            <>
              <FormField label="Issuer URL" htmlFor="issuer" required hint="The IdP's issuer, exactly as in its /.well-known/openid-configuration." className="sm:col-span-2">
                <Input id="issuer" name="issuer" type="url" required maxLength={500} className="font-mono" defaultValue={s(c.issuer)} placeholder="https://login.example.com/realms/corp" />
              </FormField>
              <FormField label="Client ID" htmlFor="client_id" required>
                <Input id="client_id" name="client_id" required maxLength={255} className="font-mono" defaultValue={s(c.client_id)} />
              </FormField>
              <FormField label="Client secret" htmlFor="secret" hint={secretSet ? "A secret is set. Leave empty to keep it." : "Stored encrypted; never shown again."}>
                <Input id="secret" name="secret" type="password" autoComplete="new-password" maxLength={1000} placeholder={secretSet ? "•••••••• (set)" : ""} />
                {secretSet && (
                  <Label className="mt-1 text-xs text-foreground/80 font-normal">
                    <Checkbox name="secret_clear" /> Clear the stored secret
                  </Label>
                )}
              </FormField>
              <FormField label="Scopes" htmlFor="scopes" hint='Space-separated; must include "openid".'>
                <Input id="scopes" name="scopes" maxLength={500} className="font-mono" defaultValue={s(c.scopes) || DEFAULT_OIDC_SCOPES} />
              </FormField>
              <div className="flex items-end pb-2">
                <Label className="font-normal">
                  <Checkbox name="allow_create" defaultChecked={c.allow_create === true} /> Create accounts on first sign-in
                </Label>
              </div>
            </>
          )}

          <FormField label="Email domains" htmlFor="email_domains" hint={kind === "ldap" ? "Sign-in emails in these domains go to this directory. Empty = every email." : "Optional. Only accept these domains."}>
            <Input id="email_domains" name="email_domains" maxLength={2000} defaultValue={list(c.email_domains)} placeholder="corp.example.com, example.org" />
          </FormField>
          <FormField label="Default role" htmlFor="default_role" hint="For accounts this provider creates.">
            <RoleSelect name="default_role" roles={roles} value={s(c.default_role) || "user"} />
          </FormField>

          {kind === "ldap" && (
            <FormField
              label="Group → role mapping"
              htmlFor="group_role_map"
              className="sm:col-span-2"
              hint={<>One per line: <code>group DN = role</code>. The first group a person is in decides the role. Roles: {roleKeys}.</>}
            >
              <Textarea
                id="group_role_map"
                name="group_role_map"
                rows={4}
                maxLength={100_000}
                className="font-mono text-xs"
                defaultValue={formatGroupRoleMap(c.group_role_map as { group_dn: string; role: string }[] | undefined)}
                placeholder={"CN=IT Admins,OU=Groups,DC=corp,DC=local = admin\nCN=Service Desk,OU=Groups,DC=corp,DC=local = engineer"}
              />
            </FormField>
          )}
        </div>
      </SectionCard>
      <SubmitButton pendingText="Saving…">{provider ? "Save" : "Add provider"}</SubmitButton>
    </ActionForm>
  )
}
