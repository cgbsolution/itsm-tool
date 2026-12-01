import Link from "next/link"
import { notFound } from "next/navigation"
import { requirePermission } from "@/lib/auth/session"
import { AppError } from "@/lib/errors"
import { getOrganization } from "@/lib/admin/organizations"
import { formatDateTime } from "@/lib/format"
import { ActionForm, SubmitButton } from "@/components/client"
import { FormField, FormSelect, KeyValues, PageHeader, SectionCard } from "@/components/common"
import { Input } from "@/components/ui/input"
import { deleteOrganizationAction, updateOrganizationAction } from "../actions"

export const metadata = { title: "Organisation" }

export default async function OrganizationPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePermission("admin.users")
  const { id } = await params
  let o
  try {
    o = await getOrganization(actor, id)
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound()
    throw e
  }
  return (
    <>
      <PageHeader title={o.name} back={{ href: "/admin/organizations", label: "Organisations" }} />
      <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
        <SectionCard title="Details">
          <ActionForm action={updateOrganizationAction.bind(null, o.id)} className="space-y-5">
            <FormField label="Name" htmlFor="name" required hint="Unique in this tenant">
              <Input id="name" name="name" required maxLength={200} defaultValue={o.name} />
            </FormField>
            <FormField label="Email domain" htmlFor="domain">
              <Input id="domain" name="domain" maxLength={253} defaultValue={o.domain ?? ""} />
            </FormField>
            <FormField label="Status" htmlFor="status">
              <FormSelect id="status" name="status" defaultValue={o.status}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </FormSelect>
            </FormField>
            <SubmitButton>Save</SubmitButton>
          </ActionForm>
        </SectionCard>
        <div className="space-y-6">
          <SectionCard title="Usage">
            <KeyValues
              items={[
                ["People", <Link key="p" href={`/admin/users?org=${o.id}`}>{o.user_count}</Link>],
                ["Tickets", String(o.ticket_count)],
                ["Created", formatDateTime(o.created_at, actor.tenant.timezone)],
              ]}
            />
          </SectionCard>
          <SectionCard title="Delete">
            <p className="mb-3 text-sm text-muted-foreground">People, tickets and configuration items of this organisation are kept, without an organisation.</p>
            <ActionForm action={deleteOrganizationAction.bind(null, o.id)} confirm={`Delete ${o.name}? ${o.user_count} people and ${o.ticket_count} tickets lose this organisation.`}>
              <SubmitButton variant="destructive">Delete organisation</SubmitButton>
            </ActionForm>
          </SectionCard>
        </div>
      </div>
    </>
  )
}
