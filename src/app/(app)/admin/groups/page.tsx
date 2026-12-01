import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { listGroups, GROUP_KIND_LABELS } from "@/lib/admin/groups"
import { peopleOptions } from "@/lib/admin/users"
import { ActionForm, SubmitButton } from "@/components/client"
import { DataCard, EmptyState, PageHeader, SectionCard, ToneBadge } from "@/components/common"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { GroupFields } from "./form"
import { createGroupAction } from "./actions"

export const metadata = { title: "Groups" }

export default async function GroupsPage() {
  const actor = await requirePermission("admin.users")
  const [groups, people] = await Promise.all([listGroups(actor), peopleOptions(actor)])
  return (
    <>
      <PageHeader title="Groups" description="Support groups receive tickets; CAB and approver groups decide approvals" back={{ href: "/admin", label: "Administration" }} />
      {groups.length === 0 ? (
        <EmptyState framed title="No groups yet">Create the first group below.</EmptyState>
      ) : (
        <DataCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Used for</TableHead>
                <TableHead>Manager</TableHead>
                <TableHead>Members</TableHead>
                <TableHead>Open tickets</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map((g) => (
                <TableRow key={g.id}>
                  <TableCell>
                    <Link href={`/admin/groups/${g.id}`} className="font-medium">
                      {g.name}
                    </Link>
                    {g.description && <div className="text-xs text-muted-foreground">{g.description}</div>}
                  </TableCell>
                  <TableCell className="text-foreground/80">{GROUP_KIND_LABELS[g.kind]}</TableCell>
                  <TableCell className="text-foreground/80">{g.manager_name ?? "—"}</TableCell>
                  <TableCell>{g.member_count}</TableCell>
                  <TableCell>{g.open_tickets}</TableCell>
                  <TableCell>{g.is_active ? <ToneBadge tone="green">Active</ToneBadge> : <ToneBadge>Inactive</ToneBadge>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataCard>
      )}
      <SectionCard title="New group" className="max-w-3xl">
        <ActionForm action={createGroupAction} className="space-y-5">
          <GroupFields people={people} />
          <SubmitButton>Create group</SubmitButton>
        </ActionForm>
      </SectionCard>
    </>
  )
}
