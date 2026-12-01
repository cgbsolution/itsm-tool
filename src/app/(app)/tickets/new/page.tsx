import Link from "next/link"
import { redirect } from "next/navigation"
import { requireActor, can } from "@/lib/auth/session"
import { loadItsmConfig } from "@/lib/itsm/config"
import { assignmentOptions, requesterOptions } from "@/lib/itsm/queries"
import { REQUESTER_TICKET_TYPES, TICKET_TYPES, TICKET_TYPE_LABELS, isTicketType, type TicketType } from "@/lib/itsm/vocab"
import { ActionForm, SubmitButton } from "@/components/client"
import { FormField, FormSelect, NavTabs, PageHeader, SectionCard } from "@/components/common"
import { Input } from "@/components/ui/input"
import { TicketFields } from "../fields"
import { createTicketAction } from "../actions"
import { Button } from "@/components/ui/button"
import { AlertCircle, Bug, GitPullRequest, Paperclip, Send, ShoppingBag, UserPlus, UserRound, type LucideIcon } from "lucide-react"

export const metadata = { title: "New ticket" }

const TYPE_ICONS: Record<TicketType, LucideIcon> = { incident: AlertCircle, service_request: ShoppingBag, problem: Bug, change: GitPullRequest }

export default async function NewTicketPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const actor = await requireActor()
  const sp = await searchParams
  const type: TicketType = isTicketType(sp.type) ? sp.type : "incident"
  const staff = can(actor, "ticket.view_all")
  if (!can(actor, "ticket.create")) redirect("/denied")
  if (type === "problem" && !can(actor, "problem.manage")) redirect("/denied")
  if (type === "change" && !can(actor, "change.manage")) redirect("/denied")
  if (!staff && !REQUESTER_TICKET_TYPES.includes(type)) redirect("/denied")

  const [config, options, requesters] = await Promise.all([
    loadItsmConfig(actor.tenantId),
    can(actor, "ticket.work") ? assignmentOptions(actor.tenantId) : Promise.resolve({ people: [], groups: [] }),
    staff ? requesterOptions(actor.tenantId) : Promise.resolve([]),
  ])
  const assets = can(actor, "cmdb.view")
  const types = TICKET_TYPES.filter((t) =>
    t === "problem" ? can(actor, "problem.manage") : t === "change" ? can(actor, "change.manage") : staff || REQUESTER_TICKET_TYPES.includes(t)
  )
  const cabGroups = options.groups.filter((g) => g.kind === "cab")

  return (
    <>
      <PageHeader
        title={`New ${TICKET_TYPE_LABELS[type].toLowerCase()}`}
        back={{ href: "/tickets", label: "Tickets" }}
        description={
          type === "service_request" ? (
            <>
              Tip: the <Link href="/catalog">service catalog</Link> has ready-made request forms with approvals.
            </>
          ) : undefined
        }
      />
      {types.length > 1 && (
        <NavTabs label="Ticket type" items={types.map((t) => ({ href: `/tickets/new?type=${t}`, label: TICKET_TYPE_LABELS[t], icon: TYPE_ICONS[t], active: t === type }))} />
      )}

      {/* the key starts a fresh form when the type changes */}
      <ActionForm key={type} action={createTicketAction} className="flex max-w-5xl flex-col gap-6">
        <input type="hidden" name="type" value={type} />
        {staff && (
          <SectionCard icon={UserRound} title="Requester" description="Who this is for. They are notified about updates.">
            <FormField label="Raised for" htmlFor="requesterId" className="max-w-xl">
              <FormSelect id="requesterId" name="requesterId" defaultValue="">
                <option value="">Me ({actor.name})</option>
                {requesters
                  .filter((r) => r.id !== actor.id)
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.full_name || r.email} · {r.email}
                    </option>
                  ))}
              </FormSelect>
            </FormField>
          </SectionCard>
        )}

        <TicketFields type={type} config={config} staff={staff} cabGroups={cabGroups} timeZone={actor.tenant.timezone} />

        {can(actor, "ticket.work") && (
          <SectionCard icon={UserPlus} tone="sky" title="Assignment" description="Leave both empty to send it to the queue.">
            <div className="grid gap-5 sm:grid-cols-2">
              <FormField label="Group" htmlFor="assignmentGroupId">
                <FormSelect id="assignmentGroupId" name="assignmentGroupId" defaultValue="">
                  <option value="">Unassigned queue</option>
                  {options.groups
                    .filter((g) => g.kind === "support" || g.kind === "other")
                    .map((g) => (
                      <option key={g.id} value={g.id}>{g.name}</option>
                    ))}
                </FormSelect>
              </FormField>
              <FormField label="Assignee" htmlFor="assigneeId">
                <FormSelect id="assigneeId" name="assigneeId" defaultValue="">
                  <option value="">Nobody yet</option>
                  {options.people
                    .filter((p) => can(actor, "ticket.assign") || p.id === actor.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>{p.full_name || p.email}</option>
                    ))}
                </FormSelect>
              </FormField>
            </div>
          </SectionCard>
        )}

        <SectionCard icon={Paperclip} tone="green" title={assets ? "Assets & attachments" : "Attachments"} description="Add anything that helps explain the issue.">
          <div className="grid gap-5 sm:grid-cols-2">
            {assets && (
              <FormField label="Asset codes" htmlFor="ciCodes" hint="Comma-separated, e.g. LAP-0042, SRV-DB01">
                <Input id="ciCodes" name="ciCodes" />
              </FormField>
            )}
            <FormField label="Files" htmlFor="files" hint="Up to 10 files, 25 MB each. Programs and scripts are not accepted.">
              <Input id="files" type="file" name="files" multiple />
            </FormField>
          </div>
        </SectionCard>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button asChild variant="outline">
            <Link href="/tickets">Cancel</Link>
          </Button>
          <SubmitButton pendingText="Creating…">
            <Send /> Create {TICKET_TYPE_LABELS[type].toLowerCase()}
          </SubmitButton>
        </div>
      </ActionForm>
    </>
  )
}
