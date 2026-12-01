import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { listDeviceGroups } from "@/lib/endpoints/queries"
import { ActionForm, SubmitButton } from "@/components/client"
import { PageHeader, SectionCard } from "@/components/common"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { createGroupAction, deleteGroupAction, updateGroupAction } from "../actions"
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field"

export const metadata = { title: "Device groups" }

export default async function GroupsPage() {
  const actor = await requirePermission("endpoint.manage")
  const groups = await listDeviceGroups(actor.tenantId)

  return (
    <>
      <PageHeader
        back={{ href: "/endpoints", label: "Devices" }}
        title="Device groups"
        description="Groups are deployment rings: ring 0 (pilot) gets patches first, higher rings later."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <SectionCard title={`Groups (${groups.length})`} bodyClassName="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">Ring</TableHead>
                  <TableHead>Name and description</TableHead>
                  <TableHead className="w-20">Devices</TableHead>
                  <TableHead className="w-28"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {groups.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell colSpan={4} className="p-0">
                      <ActionForm action={updateGroupAction.bind(null, g.id)} className="grid grid-cols-[4rem_1fr_5rem_7rem] items-start gap-2 px-3 py-2">
                        <Input name="ring" type="number" min={0} max={9} defaultValue={g.ring} aria-label="Ring" />
                        <div className="space-y-1">
                          <Input name="name" defaultValue={g.name} required maxLength={100} className="font-medium" aria-label="Name" />
                          <Input name="description" defaultValue={g.description ?? ""} maxLength={1000} className="text-xs" placeholder="Description" aria-label="Description" />
                          {g.policies > 0 && <p className="mt-1.5 text-xs text-muted-foreground">{g.policies} patch polic{g.policies === 1 ? "y" : "ies"} target this group.</p>}
                        </div>
                        <Link href={`/endpoints?group=${g.id}`} className="pt-1.5 text-sm">{g.devices}</Link>
                        <SubmitButton variant="outline" size="sm">Save</SubmitButton>
                      </ActionForm>
                      <div className="flex justify-end px-3 pb-2">
                        <ActionForm
                          action={deleteGroupAction.bind(null, g.id)}
                          confirm={`Delete ${g.name}?${g.policies ? ` Its ${g.policies} patch polic${g.policies === 1 ? "y is" : "ies are"} deleted too.` : ""}`}
                        >
                          <SubmitButton variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground hover:text-destructive" disabled={g.devices > 0} title={g.devices > 0 ? "Move its devices out first" : "Delete group"}>Delete</SubmitButton>
                        </ActionForm>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {groups.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={4} className="text-sm text-muted-foreground">No groups yet.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </SectionCard>
        <SectionCard title="New group">
          <ActionForm action={createGroupAction} resetOnSuccess className="space-y-5">
            <Field>
              <FieldLabel htmlFor="gname">Name</FieldLabel>
              <Input id="gname" name="name" required maxLength={100} placeholder="e.g. Servers" />
            </Field>
            <Field>
              <FieldLabel htmlFor="gdesc">Description</FieldLabel>
              <Input id="gdesc" name="description" maxLength={1000} />
            </Field>
            <Field>
              <FieldLabel htmlFor="gring">Ring</FieldLabel>
              <Input id="gring" name="ring" type="number" min={0} max={9} defaultValue={1} />
              <FieldDescription>0 = pilot. Deploy to lower rings first.</FieldDescription>
            </Field>
            <SubmitButton>Create group</SubmitButton>
          </ActionForm>
        </SectionCard>
      </div>
    </>
  )
}
