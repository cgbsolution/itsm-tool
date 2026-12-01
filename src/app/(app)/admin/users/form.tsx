/** Shared pieces of the user pages (server components). */
import { FormField, FormSelect, type Tone, ToneBadge } from "@/components/common"
import { Input } from "@/components/ui/input"

type Person = { id: string; full_name: string; email: string }
type Org = { id: string; name: string; status: string }

export function UserDetailFields({
  defaults,
  people,
  organizations,
  emailEditable,
  selfId,
}: {
  defaults?: Partial<{
    full_name: string
    email: string
    department: string | null
    designation: string | null
    phone: string | null
    employee_id: string | null
    location: string | null
    manager_id: string | null
    organization_id: string | null
  }>
  people: Person[]
  organizations: Org[]
  emailEditable: boolean
  selfId?: string
}) {
  const d = defaults ?? {}
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <FormField label="Name" htmlFor="fullName" required>
        <Input id="fullName" name="fullName" required maxLength={200} defaultValue={d.full_name ?? ""} />
      </FormField>
      <FormField label="Email" htmlFor="email" required hint={emailEditable ? undefined : "Comes from the directory or sign-in provider"}>
        {emailEditable ? (
          <Input id="email" name="email" type="email" required maxLength={320} defaultValue={d.email ?? ""} />
        ) : (
          <Input readOnly value={d.email} className="bg-muted/60" />
        )}
      </FormField>
      <FormField label="Department" htmlFor="department">
        <Input id="department" name="department" maxLength={200} defaultValue={d.department ?? ""} />
      </FormField>
      <FormField label="Designation" htmlFor="designation">
        <Input id="designation" name="designation" maxLength={200} defaultValue={d.designation ?? ""} />
      </FormField>
      <FormField label="Phone" htmlFor="phone">
        <Input id="phone" name="phone" maxLength={50} defaultValue={d.phone ?? ""} />
      </FormField>
      {defaults && (
        <>
          <FormField label="Employee ID" htmlFor="employeeId">
            <Input id="employeeId" name="employeeId" maxLength={100} defaultValue={d.employee_id ?? ""} />
          </FormField>
          <FormField label="Location" htmlFor="location">
            <Input id="location" name="location" maxLength={200} defaultValue={d.location ?? ""} />
          </FormField>
        </>
      )}
      <FormField label="Manager" htmlFor="managerId" hint="Used for request approvals by the manager">
        <FormSelect id="managerId" name="managerId" defaultValue={d.manager_id ?? ""}>
          <option value="">— None —</option>
          {people
            .filter((p) => p.id !== selfId)
            .map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name || p.email} ({p.email})
              </option>
            ))}
        </FormSelect>
      </FormField>
      <FormField label="Organisation" htmlFor="organizationId">
        <FormSelect id="organizationId" name="organizationId" defaultValue={d.organization_id ?? ""}>
          <option value="">— None —</option>
          {organizations.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name}
              {o.status === "inactive" ? " (inactive)" : ""}
            </option>
          ))}
        </FormSelect>
      </FormField>
    </div>
  )
}

export function UserStatusBadge({ status }: { status: string }) {
  const tone: Tone = status === "active" ? "green" : status === "invited" ? "blue" : "red"
  const label = status === "active" ? "Active" : status === "invited" ? "Invited" : "Disabled"
  return <ToneBadge tone={tone}>{label}</ToneBadge>
}

export function AuthSourceBadge({ source }: { source: string }) {
  if (source === "ldap") return <ToneBadge tone="purple" title="Signs in with LDAP / Active Directory">LDAP</ToneBadge>
  if (source === "oidc") return <ToneBadge tone="purple" title="Signs in with single sign-on">OIDC</ToneBadge>
  return <span className="text-xs text-muted-foreground">Password</span>
}
