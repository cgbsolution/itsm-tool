import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { listOrganizations } from "@/lib/admin/organizations"
import { ActionForm, SubmitButton } from "@/components/client"
import { DataCard, EmptyState, FormField, FormSelect, PageHeader, SectionCard, TableFooterBar, ToneBadge } from "@/components/common"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { createOrganizationAction } from "./actions"
import { FilterBar, SearchField } from "@/components/common/filter-bar"

export const metadata = { title: "Organisations" }

export default async function OrganizationsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const actor = await requirePermission("admin.users")
  const sp = await searchParams
  const orgs = await listOrganizations(actor, { q: sp.q })
  return (
    <>
      <PageHeader
        title="Organisations"
        description="Client companies inside this tenant. A label on people, tickets and CIs, not an access boundary."
        back={{ href: "/admin", label: "Administration" }}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div>
          <DataCard
            title="Client companies"
            toolbar={
              <FilterBar>
                <SearchField defaultValue={sp.q} placeholder="Name or domain…" />
              </FilterBar>
            }
            footer={<TableFooterBar total={orgs.length} entityName="organisations" />}
          >
            {orgs.length === 0 ? (
              <EmptyState title={sp.q ? "No organisations match" : "No organisations yet"}>{sp.q ? undefined : "Add the first one with the form."}</EmptyState>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Domain</TableHead>
                    <TableHead>People</TableHead>
                    <TableHead>Tickets</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orgs.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell>
                        <Link href={`/admin/organizations/${o.id}`} className="font-medium">
                          {o.name}
                        </Link>
                      </TableCell>
                      <TableCell className="text-foreground/80">{o.domain ?? "—"}</TableCell>
                      <TableCell>
                        <Link href={`/admin/users?org=${o.id}`}>{o.user_count}</Link>
                      </TableCell>
                      <TableCell>{o.ticket_count}</TableCell>
                      <TableCell>{o.status === "active" ? <ToneBadge tone="green">Active</ToneBadge> : <ToneBadge>Inactive</ToneBadge>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </DataCard>
        </div>
        <SectionCard title="Add organisation">
          <ActionForm action={createOrganizationAction} className="space-y-5" resetOnSuccess>
            <FormField label="Name" htmlFor="name" required>
              <Input id="name" name="name" required maxLength={200} />
            </FormField>
            <FormField label="Email domain" htmlFor="domain" hint="For example example.com">
              <Input id="domain" name="domain" maxLength={253} />
            </FormField>
            <FormField label="Status" htmlFor="status">
              <FormSelect id="status" name="status" defaultValue="active">
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </FormSelect>
            </FormField>
            <SubmitButton>Add</SubmitButton>
          </ActionForm>
        </SectionCard>
      </div>
    </>
  )
}
