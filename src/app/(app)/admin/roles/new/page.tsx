import { requirePermission } from "@/lib/auth/session"
import { ActionForm, SubmitButton } from "@/components/client"
import { FormField, PageHeader, SectionCard } from "@/components/common"
import { Input } from "@/components/ui/input"
import { PermissionChecks } from "../form"
import { createRoleAction } from "../actions"

export const metadata = { title: "New role" }

export default async function NewRolePage() {
  const actor = await requirePermission("admin.users")
  return (
    <>
      <PageHeader title="New custom role" back={{ href: "/admin/roles", label: "Roles" }} />
      <ActionForm action={createRoleAction} className="max-w-4xl space-y-4">
        <SectionCard>
          <div className="grid gap-5 sm:grid-cols-2">
            <FormField label="Key" htmlFor="key" required hint="Lowercase letters, digits and underscores, starting with a letter (e.g. service_desk_lead). It cannot be changed later.">
              <Input id="key" name="key" className="font-mono" required pattern="[a-z][a-z0-9_]{1,40}" maxLength={41} />
            </FormField>
            <FormField label="Name" htmlFor="name" required>
              <Input id="name" name="name" required maxLength={100} />
            </FormField>
            <FormField label="Description" htmlFor="description" className="sm:col-span-2">
              <Input id="description" name="description" maxLength={500} />
            </FormField>
          </div>
        </SectionCard>
        <SectionCard title="Permissions">
          <PermissionChecks selected={[]} held={actor.permissions} superadmin={actor.isSuperadmin} />
        </SectionCard>
        <SubmitButton>Create role</SubmitButton>
      </ActionForm>
    </>
  )
}
