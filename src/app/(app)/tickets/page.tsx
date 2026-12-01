import Link from "next/link"
import { ArrowDown, Download, Inbox, Layers, ListTodo, Plus, Send, Users, type LucideIcon } from "lucide-react"
import { requireActor, can } from "@/lib/auth/session"
import { listTickets } from "@/lib/itsm/queries"
import { q } from "@/lib/db"
import { TICKET_TYPES, TICKET_TYPE_LABELS, PRIORITIES, PRIORITY_LABELS, isTicketType } from "@/lib/itsm/vocab"
import { STATUSES, STATUS_LABELS, STATE_CATEGORY, TYPE_STATUSES } from "@/lib/itsm/workflow"
import {
  cn, DataCard, EmptyState, FormSelect, initials, NavTabs, PageHeader, PriorityBadge, qs, RefPill, SlaBadge, StatusBadge, TableFooterBar,
  ToneBadge, TypeBadge, When, type NavTab,
} from "@/components/common"
import { FilterBar, SearchField } from "@/components/common/filter-bar"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Tickets" }

type SP = Record<string, string | undefined>
type Queue = { key: string; label: string; icon: LucideIcon; description: string; empty: string; params: SP }

/** The tabs: quick views that only change who the ticket belongs to. */
const QUEUES: Queue[] = [
  { key: "all", label: "All tickets", icon: Layers, description: "Every ticket you can see.", empty: "No tickets match your filters.", params: {} },
  {
    key: "unassigned", label: "Queue", icon: Inbox, description: "Unassigned tickets waiting to be picked up.",
    empty: "The queue is clear: no unassigned tickets match your filters.", params: { assignee: "unassigned" },
  },
  {
    key: "mine", label: "My work", icon: ListTodo, description: "Tickets currently assigned to you.",
    empty: "Tickets you pick up, or that are transferred to you, show up here.", params: { assignee: "me" },
  },
  {
    key: "groups", label: "My groups", icon: Users, description: "Tickets assigned to a group you belong to.",
    empty: "No tickets are assigned to your groups.", params: { group: "mine" },
  },
  {
    key: "raised", label: "Raised by me", icon: Send, description: "Tickets you raised, and who is working on them.",
    empty: "Tickets you raise show up here.", params: { requester: "me" },
  },
]

function currentQueue(sp: SP): string | null {
  const set = (["assignee", "group", "requester"] as const).filter((k) => sp[k])
  if (set.length === 0) return "all"
  if (set.length > 1) return null
  return QUEUES.find((x) => x.params[set[0]] === sp[set[0]])?.key ?? null
}

export default async function TicketsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const actor = await requireActor()
  const sp = await searchParams
  const staff = can(actor, "ticket.view_all")
  const type = isTicketType(sp.type) ? sp.type : undefined
  const view = sp.view ?? "active"
  const [{ rows, total, page, pageSize }, groups] = await Promise.all([
    listTickets(actor, {
      type,
      view,
      assignee: sp.assignee,
      group: sp.group,
      priority: sp.priority,
      requester: sp.requester,
      sla: sp.sla,
      q: sp.q,
      sort: sp.sort,
      page: Number(sp.page) || 1,
    }),
    staff ? q<{ id: string; name: string }>("select id, name from groups where tenant_id = $1 and is_active order by name", [actor.tenantId]) : [],
  ])

  const base: SP = { ...sp, page: undefined }
  const tz = actor.tenant.timezone
  const newTypes = !can(actor, "ticket.create")
    ? []
    : TICKET_TYPES.filter((t) =>
        t === "problem" ? can(actor, "problem.manage") : t === "change" ? can(actor, "change.manage") : staff || t === "incident" || t === "service_request"
      )
  const primary = type && newTypes.includes(type) ? type : newTypes[0]
  const queueKey = currentQueue(sp)
  const queue = QUEUES.find((x) => x.key === queueKey)
  const tabs: NavTab[] = QUEUES.filter((x) => x.key !== "groups" || actor.groupIds.length > 0).map((x) => ({
    href: `/tickets${qs(base, { assignee: undefined, group: undefined, requester: undefined, ...x.params })}`,
    label: x.label,
    icon: x.icon,
    active: x.key === queueKey,
  }))
  const filtered = ["q", "priority", "sla", "view", "assignee", "group", "requester"].some((k) => sp[k])

  const sortLink = (label: string, sort: string | undefined) => {
    const active = sp.sort === sort || (!sp.sort && !sort)
    return (
      <Link href={`/tickets${qs(base, { sort })}`} scroll={false} prefetch={false} data-slot="sort" className={cn("inline-flex items-center gap-1 hover:text-foreground", active && "text-foreground!")}>
        {label}
        <ArrowDown className={cn("size-3.5", !active && "opacity-30")} aria-hidden />
      </Link>
    )
  }

  return (
    <>
      <PageHeader
        title={type ? `${TICKET_TYPE_LABELS[type]}s` : "Tickets"}
        description="Track, pick up and resolve support requests in one place."
        actions={
          <>
            {can(actor, "report.view") && (
              <Button asChild variant="outline">
                <a href={`/api/export/tickets${qs(base)}`}>
                  <Download /> Export CSV
                </a>
              </Button>
            )}
            {newTypes
              .filter((t) => t !== primary)
              .map((t) => (
                <Button key={t} asChild variant="outline" className="hidden 2xl:inline-flex">
                  <Link href={`/tickets/new?type=${t}`}>New {TICKET_TYPE_LABELS[t].toLowerCase()}</Link>
                </Button>
              ))}
            {primary && (
              <Button asChild>
                <Link href={`/tickets/new?type=${primary}`}>
                  <Plus /> New {TICKET_TYPE_LABELS[primary].toLowerCase()}
                </Link>
              </Button>
            )}
          </>
        }
      />

      <DataCard
        title={queue?.label ?? "Filtered tickets"}
        description={queue?.description ?? "Tickets that match your filters."}
        toolbar={
          <FilterBar>
            <FormSelect size="sm" className="w-38" name="type" defaultValue={type ?? ""} aria-label="Type">
              <option value="">All types</option>
              {TICKET_TYPES.map((t) => (
                <option key={t} value={t}>{TICKET_TYPE_LABELS[t]}</option>
              ))}
            </FormSelect>
            <FormSelect size="sm" className="w-40" name="view" defaultValue={view} aria-label="Status">
              <option value="active">Open</option>
              <option value="resolved">Resolved</option>
              <option value="done">Closed or cancelled</option>
              <option value="all">Any status</option>
              <optgroup label="One status">
                {(type ? TYPE_STATUSES[type] : STATUSES)
                  .filter((s) => s !== "resolved")
                  .map((s) => (
                    <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                  ))}
              </optgroup>
            </FormSelect>
            <FormSelect size="sm" className="w-36" name="priority" defaultValue={sp.priority ?? ""} aria-label="Priority">
              <option value="">Any priority</option>
              {[...PRIORITIES].reverse().map((p) => (
                <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>
              ))}
            </FormSelect>
            {staff && (
              <FormSelect size="sm" className="w-36" name="sla" defaultValue={sp.sla ?? ""} aria-label="SLA">
                <option value="">Any SLA</option>
                <option value="breached">Breached</option>
                <option value="at_risk">Due in 2 hours</option>
              </FormSelect>
            )}
            {groups.length > 0 ? (
              <FormSelect size="sm" className="w-40" name="group" defaultValue={sp.group ?? ""} aria-label="Group">
                <option value="">Any group</option>
                <option value="mine">My groups</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </FormSelect>
            ) : (
              <input type="hidden" name="group" value={sp.group ?? ""} />
            )}
            <SearchField defaultValue={sp.q} placeholder="Search subject or number…" />
            <input type="hidden" name="assignee" value={sp.assignee ?? ""} />
            <input type="hidden" name="requester" value={sp.requester ?? ""} />
            <input type="hidden" name="sort" value={sp.sort ?? ""} />
          </FilterBar>
        }
        subHeader={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <NavTabs items={tabs} label="Ticket queues" />
            {filtered && (
              <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
                <Link href={`/tickets${qs({ type })}`}>Clear filters</Link>
              </Button>
            )}
          </div>
        }
        footer={<TableFooterBar page={page} pageSize={pageSize} total={total} entityName="tickets" href={(p) => `/tickets${qs(base, { page: p })}`} />}
      >
        {rows.length === 0 ? (
          <EmptyState icon={queue?.icon} title="No tickets found">
            {queue?.empty ?? "No tickets match your filters."}
          </EmptyState>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{sortLink("Number", undefined)}</TableHead>
                {!type && <TableHead className="hidden 2xl:table-cell">Type</TableHead>}
                <TableHead>Subject</TableHead>
                {staff && <TableHead>Requester</TableHead>}
                <TableHead>Assignee</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>{sortLink("Priority", "priority")}</TableHead>
                <TableHead>{sortLink("SLA", "due")}</TableHead>
                <TableHead>{sortLink("Updated", "updated")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <RefPill href={`/tickets/${t.number}`}>{t.number}</RefPill>
                  </TableCell>
                  {!type && (
                    <TableCell className="hidden 2xl:table-cell">
                      <TypeBadge type={t.ticket_type} />
                    </TableCell>
                  )}
                  <TableCell className="w-full max-w-0 min-w-52">
                    <Link href={`/tickets/${t.number}`} prefetch={false} className="block truncate font-medium text-foreground" title={t.subject}>
                      {t.subject}
                    </Link>
                    <span className="block truncate text-xs text-muted-foreground">
                      {!type && <span className="2xl:hidden">{TICKET_TYPE_LABELS[t.ticket_type]}</span>}
                      {!type && t.category && <span className="2xl:hidden"> · </span>}
                      {t.category}
                      {t.sub_category ? ` › ${t.sub_category}` : ""}
                    </span>
                  </TableCell>
                  {staff && (
                    <TableCell>
                      <span className="flex items-center gap-2.5 whitespace-nowrap">
                        <Avatar className="hidden size-7 2xl:flex">
                          <AvatarFallback className="bg-brand-500 text-[11px] font-semibold text-white">{initials(t.requester_name)}</AvatarFallback>
                        </Avatar>
                        <span className="max-w-36 truncate">{t.requester_name ?? "Unknown"}</span>
                      </span>
                    </TableCell>
                  )}
                  <TableCell className="whitespace-nowrap">
                    {t.assignee_name ?? <ToneBadge tone="amber">Unassigned</ToneBadge>}
                    {t.group_name && <span className="block max-w-40 truncate text-xs text-muted-foreground">{t.group_name}</span>}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={t.status} />
                  </TableCell>
                  <TableCell>
                    <PriorityBadge priority={t.priority} />
                  </TableCell>
                  <TableCell>
                    <SlaBadge
                      due={t.sla_resolution_due}
                      breached={t.sla_resolution_breached || t.sla_response_breached}
                      active={STATE_CATEGORY[t.status] === "open"}
                      timeZone={tz}
                    />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    <When value={t.updated_at} timeZone={tz} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>
    </>
  )
}
