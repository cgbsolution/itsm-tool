import { redirect } from "next/navigation"
import { requirePermission } from "@/lib/auth/session"
import { listTenants } from "@/lib/sysadmin/tenants"
import { ActionForm, SubmitButton } from "@/components/client"
import { DataCard, FormField, PageHeader, SectionCard, ToneBadge } from "@/components/common"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDate } from "@/lib/format"
import { createTenantAction, setTenantStatusAction, switchBackAction, switchTenantAction } from "./actions"

export const metadata = { title: "Tenants" }

export default async function TenantsPage() {
  const actor = await requirePermission("admin.tenants")
  if (!actor.isSuperadmin) redirect("/denied")
  const tenants = await listTenants(actor)
  const tz = actor.tenant.timezone
  const switched = actor.tenantId !== actor.homeTenantId
  return (
    <>
      <PageHeader title="Tenants" description="Separate organisations on this installation. Super administrators only." back={{ href: "/admin", label: "Administration" }} />

      {switched && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-amber-50 dark:bg-amber-500/15 px-4 py-3 text-sm text-amber-900 dark:text-amber-300 ring-1 ring-amber-200 dark:ring-amber-500/30">
          <span>
            You are working in <strong>{actor.tenant.name}</strong>. Everything you see and change applies to that tenant.
          </span>
          <ActionForm action={switchBackAction}>
            <SubmitButton variant="outline" size="sm">Back to my tenant</SubmitButton>
          </ActionForm>
        </div>
      )}

      <DataCard>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Slug</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Users</TableHead>
              <TableHead className="text-right">Tickets</TableHead>
              <TableHead>Created</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {tenants.map((t) => {
              const current = t.id === actor.tenantId
              const home = t.id === actor.homeTenantId
              return (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">
                    {t.name}
                    {home && <span className="ml-2 text-xs text-muted-foreground">(your tenant)</span>}
                    {current && !home && <span className="ml-2 text-xs text-amber-700 dark:text-amber-300">(working here)</span>}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{t.slug}</TableCell>
                  <TableCell>{t.status === "active" ? <ToneBadge tone="green">Active</ToneBadge> : <ToneBadge tone="red">Suspended</ToneBadge>}</TableCell>
                  <TableCell className="text-right tabular-nums">{t.users}</TableCell>
                  <TableCell className="text-right tabular-nums">{t.tickets}</TableCell>
                  <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{formatDate(t.created_at, tz)}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap justify-end gap-2">
                      {!current && (
                        <ActionForm action={switchTenantAction.bind(null, t.id)}>
                          <SubmitButton variant="outline" size="sm">{home ? "Back to my tenant" : "Switch to"}</SubmitButton>
                        </ActionForm>
                      )}
                      {!home &&
                        (t.status === "active" ? (
                          <ActionForm action={setTenantStatusAction.bind(null, t.id, "suspended")} confirm={`Suspend ${t.name}?`}>
                            <SubmitButton variant="destructive" size="sm">Suspend</SubmitButton>
                          </ActionForm>
                        ) : (
                          <ActionForm action={setTenantStatusAction.bind(null, t.id, "active")}>
                            <SubmitButton variant="outline" size="sm">Activate</SubmitButton>
                          </ActionForm>
                        ))}
                    </div>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </DataCard>

      <SectionCard title="Create a tenant" className="max-w-3xl">
        <ActionForm action={createTenantAction} className="grid gap-4 sm:grid-cols-2" resetOnSuccess>
          <FormField label="Name" htmlFor="name" required>
            <Input id="name" name="name" required maxLength={200} placeholder="Acme Ltd" />
          </FormField>
          <FormField label="Slug" htmlFor="slug" hint="Lowercase letters, digits and hyphens. Empty = from the name.">
            <Input id="slug" name="slug" maxLength={63} pattern="[a-z0-9][a-z0-9-]{1,62}" className="font-mono" placeholder="acme" />
          </FormField>
          <FormField label="Time zone" htmlFor="timezone" hint="IANA name, e.g. Asia/Kolkata, Europe/London. Used for SLAs and dates.">
            <Input id="timezone" name="timezone" maxLength={100} defaultValue={tz} />
          </FormField>
          <div />
          <FormField label="First administrator's email" htmlFor="adminEmail" required>
            <Input id="adminEmail" name="adminEmail" type="email" required maxLength={254} />
          </FormField>
          <FormField label="First administrator's name" htmlFor="adminName" required>
            <Input id="adminName" name="adminName" required maxLength={200} />
          </FormField>
          <p className="mt-1.5 text-xs text-muted-foreground sm:col-span-2">
            The tenant gets the default categories, priority matrix, SLAs and groups. The administrator receives an email invitation (valid 72 hours) to set a password.
          </p>
          <div className="sm:col-span-2">
            <SubmitButton pendingText="Creating…">Create tenant</SubmitButton>
          </div>
        </ActionForm>
      </SectionCard>
    </>
  )
}
