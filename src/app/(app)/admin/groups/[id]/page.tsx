import Link from "next/link"
import { notFound } from "next/navigation"
import { requirePermission } from "@/lib/auth/session"
import { AppError } from "@/lib/errors"
import { getGroup, GROUP_KIND_LABELS } from "@/lib/admin/groups"
import { peopleOptions } from "@/lib/admin/users"
import { ActionForm, SubmitButton } from "@/components/client"
import { FormSelect, PageHeader, SectionCard, ToneBadge, When } from "@/components/common"
import { GroupFields } from "../form"
import { addMemberAction, deleteGroupAction, removeMemberAction, updateGroupAction } from "../actions"

export const metadata = { title: "Group" }

export default async function GroupPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePermission("admin.users")
  const { id } = await params
  let data
  try {
    data = await getGroup(actor, id)
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound()
    throw e
  }
  const { group: g, members } = data
  const people = await peopleOptions(actor)
  const candidates = people.filter((p) => !members.some((m) => m.id === p.id))
  const tz = actor.tenant.timezone
  return (
    <>
      <PageHeader
        title={g.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {GROUP_KIND_LABELS[g.kind]}
            {g.is_active ? <ToneBadge tone="green">Active</ToneBadge> : <ToneBadge>Inactive</ToneBadge>}
            <span>
              {g.member_count} member{g.member_count === 1 ? "" : "s"} · {g.open_tickets} open ticket{g.open_tickets === 1 ? "" : "s"}
            </span>
          </span>
        }
        back={{ href: "/admin/groups", label: "Groups" }}
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <SectionCard title="Members">
          {members.length === 0 ? (
            <p className="mb-3 text-sm text-muted-foreground">No members yet.</p>
          ) : (
            <ul className="mb-3 divide-y divide-border">
              {members.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <div className="min-w-0">
                    <Link href={`/admin/users/${m.id}`} className="font-medium">
                      {m.full_name || m.email}
                    </Link>
                    <div className="truncate text-xs text-muted-foreground">
                      {m.email}
                      {m.status !== "active" && ` · ${m.status}`} · added <When value={m.added_at} timeZone={tz} />
                    </div>
                  </div>
                  <ActionForm action={removeMemberAction.bind(null, g.id, m.id)} confirm={`Remove ${m.full_name || m.email} from ${g.name}?`}>
                    <SubmitButton variant="ghost" size="sm">Remove</SubmitButton>
                  </ActionForm>
                </li>
              ))}
            </ul>
          )}
          {candidates.length > 0 && (
            <ActionForm action={addMemberAction.bind(null, g.id)} className="flex gap-2 border-t border-border pt-3" resetOnSuccess>
              <FormSelect name="userId" required defaultValue="" aria-label="Person to add">
                <option value="" disabled>
                  Add a person…
                </option>
                {candidates.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name || p.email} ({p.email})
                  </option>
                ))}
              </FormSelect>
              <SubmitButton variant="outline">Add</SubmitButton>
            </ActionForm>
          )}
        </SectionCard>
        <div className="space-y-6">
          <SectionCard title="Details">
            <ActionForm action={updateGroupAction.bind(null, g.id)} className="space-y-5">
              <GroupFields defaults={g} people={people} />
              <SubmitButton>Save</SubmitButton>
            </ActionForm>
          </SectionCard>
          <SectionCard title="Delete">
            <p className="mb-3 text-sm text-muted-foreground">
              A group that open tickets or pending approvals use cannot be deleted: deactivate it instead. Deleting also removes the group&apos;s OLA policies; closed tickets keep
              their history without the group.
            </p>
            <ActionForm action={deleteGroupAction.bind(null, g.id)} confirm={`Delete the group ${g.name}? This cannot be undone.`}>
              <SubmitButton variant="destructive">Delete group</SubmitButton>
            </ActionForm>
          </SectionCard>
        </div>
      </div>
    </>
  )
}
