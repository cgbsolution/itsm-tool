import Link from "next/link"
import { revalidatePath } from "next/cache"
import { requireActor } from "@/lib/auth/session"
import { decideApproval, myPendingApprovals } from "@/lib/itsm/approvals"
import { fail, ok, type FormState } from "@/lib/actions"
import { ActionForm, SubmitButton } from "@/components/client"
import { EmptyState, PageHeader, PriorityBadge, RefPill, ToneBadge, TypeBadge, When } from "@/components/common"
import { Input } from "@/components/ui/input"
import { formatDateTime } from "@/lib/format"
import { humanize } from "@/lib/itsm/vocab"
import { Card } from "@/components/ui/card"
import { Check, CheckCheck, X } from "lucide-react"

export const metadata = { title: "Approvals" }

async function decide(approvalId: string, _: FormState, fd: FormData): Promise<FormState> {
  "use server"
  const actor = await requireActor()
  try {
    const approve = fd.get("decision") === "approve"
    await decideApproval(actor, approvalId, approve, String(fd.get("comment") ?? "") || null)
    revalidatePath("/approvals")
    return ok(approve ? "Approved" : "Rejected")
  } catch (e) {
    return fail(e)
  }
}

export default async function ApprovalsPage() {
  const actor = await requireActor()
  const items = await myPendingApprovals(actor)
  const tz = actor.tenant.timezone
  return (
    <>
      <PageHeader title="Approvals" description="Changes and requests waiting for your decision" />
      {items.length === 0 ? (
        <EmptyState framed icon={CheckCheck} title="Nothing waiting for you">When a change or request needs your approval it appears here and you get an email.</EmptyState>
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((a) => (
            <li key={a.id}>
              <Card className="gap-0 p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <RefPill href={`/tickets/${a.number}`}>{a.number}</RefPill>
                    <TypeBadge type={a.ticket_type} />
                    <PriorityBadge priority={a.priority} />
                    {a.change_type && <ToneBadge tone="blue">{humanize(a.change_type)}</ToneBadge>}
                    {a.risk && <ToneBadge tone={a.risk === "high" ? "red" : a.risk === "medium" ? "amber" : "gray"}>Risk: {a.risk}</ToneBadge>}
                  </div>
                  <div className="mt-2 font-semibold">{a.subject}</div>
                  <div className="text-xs text-muted-foreground">
                    Requested by {a.requested_by_name ?? "—"} <When value={a.requested_at} timeZone={tz} />
                    {a.group_name ? ` · as a member of ${a.group_name}` : ""} · step {a.step}
                    {a.planned_start && ` · planned ${formatDateTime(a.planned_start, tz)} → ${formatDateTime(a.planned_end, tz)}`}
                  </div>
                </div>
                <ActionForm action={decide.bind(null, a.id)} className="flex w-full max-w-sm flex-col gap-2">
                  <Input name="comment" className="h-9" placeholder="Comment (required to reject)" aria-label="Comment" />
                  <div className="flex gap-2">
                    <SubmitButton name="decision" value="approve" size="sm" className="flex-1"><Check /> Approve</SubmitButton>
                    <SubmitButton name="decision" value="reject" size="sm" variant="destructive" className="flex-1"><X /> Reject</SubmitButton>
                  </div>
                </ActionForm>
              </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
