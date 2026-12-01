import Link from "next/link"
import { notFound } from "next/navigation"
import { requirePermission } from "@/lib/auth/session"
import { AppError } from "@/lib/errors"
import { getCustomRole } from "@/lib/admin/roles"
import { ActionForm, SubmitButton } from "@/components/client"
import { FormField, PageHeader, SectionCard } from "@/components/common"
import { Input } from "@/components/ui/input"
import { PermissionChecks } from "../form"
import { deleteRoleAction, updateRoleAction } from "../actions"

export const metadata = { title: "Role" }

export default async function RolePage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePermission("admin.users")
  const { id } = await params
  let r
  try {
    r = await getCustomRole(actor, id)
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound()
    throw e
  }
  return (
    <>
      <PageHeader
        title={r.name}
        description={
          <>
            Custom role <span className="font-mono">{r.key}</span> ·{" "}
            <Link href={`/admin/users?role=${encodeURIComponent(r.key)}`}>
              {r.user_count} {r.user_count === 1 ? "person" : "people"}
            </Link>
          </>
        }
        back={{ href: "/admin/roles", label: "Roles" }}
      />
      <ActionForm action={updateRoleAction.bind(null, r.id)} className="max-w-4xl space-y-4">
        <SectionCard>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Key" hint="The key cannot be changed: accounts refer to it.">
              <Input readOnly value={r.key} className="bg-muted/60 font-mono" />
            </FormField>
            <FormField label="Name" htmlFor="name" required>
              <Input id="name" name="name" required maxLength={100} defaultValue={r.name} />
            </FormField>
            <FormField label="Description" htmlFor="description" className="sm:col-span-2">
              <Input id="description" name="description" maxLength={500} defaultValue={r.description ?? ""} />
            </FormField>
          </div>
        </SectionCard>
        <SectionCard title="Permissions">
          <PermissionChecks selected={r.permissions} held={actor.permissions} superadmin={actor.isSuperadmin} />
        </SectionCard>
        <SubmitButton>Save role</SubmitButton>
      </ActionForm>
      <SectionCard title="Delete" className="max-w-4xl">
        <p className="mb-3 text-sm text-muted-foreground">
          {r.user_count > 0 ? `${r.user_count} ${r.user_count === 1 ? "person holds" : "people hold"} this role. Give them another role before deleting it.` : "Nobody holds this role."}
        </p>
        <ActionForm action={deleteRoleAction.bind(null, r.id)} confirm={`Delete the role ${r.name}?`}>
          <SubmitButton variant="destructive">Delete role</SubmitButton>
        </ActionForm>
      </SectionCard>
    </>
  )
}
