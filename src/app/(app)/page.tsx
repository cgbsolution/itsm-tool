import { Suspense, type ReactNode } from "react"
import Link from "next/link"
import {
  AlarmClock, AlertTriangle, BookOpen, CalendarPlus, CheckCheck, CheckSquare, CircleCheck, Clock, Inbox, Monitor, Plus, RotateCw,
  ShieldAlert, ShoppingBag, Ticket, UserCheck, UserX, Wrench,
} from "lucide-react"
import { requireActor, can, type Actor } from "@/lib/auth/session"
import { q, q1 } from "@/lib/db"
import { listTickets } from "@/lib/itsm/queries"
import { PRIORITY_LABELS, type Priority } from "@/lib/itsm/vocab"
import {
  cn, EmptyState, HeroPanel, initials, LinkCard, PriorityBadge, RefPill, SectionCard, StatCard, StatCardSkeleton, StatusBadge, ToneBadge, When,
} from "@/components/common"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Dashboard" }

const PRIORITY_BAR: Record<Priority, string> = { critical: "bg-red-500", high: "bg-orange-500", medium: "bg-amber-400", low: "bg-slate-400" }

function greeting(timeZone: string): { hello: string; today: string } {
  const now = new Date()
  const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "numeric", hourCycle: "h23" }).format(now))
  return {
    hello: hour < 5 ? "Working late" : hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening",
    today: new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "long", day: "numeric", month: "long" }).format(now),
  }
}

function Greeting({ actor, subtitle, actions }: { actor: Actor; subtitle: string; actions: ReactNode }) {
  const { hello, today } = greeting(actor.tenant.timezone)
  return (
    <HeroPanel>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span className="relative shrink-0">
            <Avatar className="size-12 shadow-md ring-4 ring-white sm:size-14 dark:ring-card">
              <AvatarFallback className="bg-brand-500 text-sm font-semibold text-white sm:text-base">{initials(actor.name)}</AvatarFallback>
            </Avatar>
            <span className="absolute right-0.5 bottom-0.5 size-3 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-card" aria-hidden />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-muted-foreground">
              <span>{today}</span>
              <ToneBadge tone="brand" className="px-2 text-[10px] tracking-wider uppercase">
                {actor.roleName}
              </ToneBadge>
            </div>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              {hello}, <span className="text-link">{actor.name.split(/\s+/)[0]}</span>
            </h1>
            <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      </div>
    </HeroPanel>
  )
}

function NewTicketButton() {
  return (
    <Button asChild className="group rounded-xl font-semibold">
      <Link href="/tickets/new">
        <Plus className="transition-transform duration-200 group-hover:rotate-90" />
        New ticket
      </Link>
    </Button>
  )
}

export default async function Dashboard() {
  const actor = await requireActor()
  const create = can(actor, "ticket.create")

  if (!can(actor, "ticket.view_all")) {
    return (
      <>
        <Greeting actor={actor} subtitle="How can we help today?" actions={create && <NewTicketButton />} />
        <div className="grid gap-4 sm:grid-cols-3">
          {create && <LinkCard href="/tickets/new?type=incident" icon={Wrench} tone="red" title="Report a problem" description="Something is broken or not working" />}
          <LinkCard href="/catalog" icon={ShoppingBag} tone="violet" title="Request something" description="Access, software, hardware and more" />
          <LinkCard href="/kb" icon={BookOpen} tone="green" title="Find an answer" description="Search the knowledge base" />
        </div>
        <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
          <MyTickets actor={actor} />
        </Suspense>
      </>
    )
  }

  return (
    <>
      <Greeting
        actor={actor}
        subtitle={`Here’s what’s happening at ${actor.tenant.brandName}.`}
        actions={
          <>
            <Button asChild variant="outline" className="rounded-xl font-semibold">
              <Link href="/tickets">
                <Ticket /> View tickets
              </Link>
            </Button>
            {create && <NewTicketButton />}
          </>
        }
      />
      {/* each block loads on its own, so the page appears at once */}
      <Suspense fallback={<StatGridSkeleton count={8} className={TICKET_GRID} />}>
        <TicketStats actor={actor} />
      </Suspense>
      {can(actor, "endpoint.view") && (
        <Suspense fallback={<StatGridSkeleton count={3} className={DEVICE_GRID} />}>
          <DeviceStats actor={actor} />
        </Suspense>
      )}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-8">
          <Suspense fallback={<Skeleton className="h-80 rounded-2xl" />}>
            <MyQueue actor={actor} />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
            <RaisedPerDay actor={actor} />
          </Suspense>
        </div>
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-4">
          <Suspense fallback={<Skeleton className="h-60 rounded-2xl" />}>
            <OpenByPriority actor={actor} />
          </Suspense>
          <Suspense fallback={<Skeleton className="h-60 rounded-2xl" />}>
            <Breaches actor={actor} />
          </Suspense>
        </div>
      </div>
    </>
  )
}

const TICKET_GRID = "grid grid-cols-2 gap-3 md:grid-cols-4"
const DEVICE_GRID = "grid grid-cols-1 gap-3 sm:grid-cols-3"

function StatGridSkeleton({ count, className }: { count: number; className: string }) {
  return (
    <div className={className} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <StatCardSkeleton key={i} />
      ))}
    </div>
  )
}

async function MyTickets({ actor }: { actor: Actor }) {
  const { rows } = await listTickets(actor, { requester: "me", view: "active", pageSize: 10 })
  return (
    <SectionCard
      flush
      icon={Ticket}
      title="My open tickets"
      description="Requests you raised that are still being worked on"
      actions={
        <Button asChild variant="outline" size="sm">
          <Link href="/tickets">View all</Link>
        </Button>
      }
    >
      {rows.length === 0 ? (
        <EmptyState title="You have no open tickets">Anything you raise appears here until it is closed.</EmptyState>
      ) : (
        <ul className="divide-y">
          {rows.map((t) => (
            <li key={t.id} className="flex items-center gap-3 px-5 py-3 text-sm transition-colors hover:bg-muted/40">
              <RefPill href={`/tickets/${t.number}`}>{t.number}</RefPill>
              <Link href={`/tickets/${t.number}`} prefetch={false} className="min-w-0 flex-1 truncate font-medium text-foreground">
                {t.subject}
              </Link>
              <StatusBadge status={t.status} />
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}

async function TicketStats({ actor }: { actor: Actor }) {
  const c = (await q1<{ open: number; unassigned: number; mine: number; breached: number; at_risk: number; resolved_today: number; created_today: number; approvals: number }>(
    `select
       count(*) filter (where status not in ('resolved','closed','cancelled','rejected')) as open,
       count(*) filter (where status not in ('resolved','closed','cancelled','rejected','draft') and assignee_id is null) as unassigned,
       count(*) filter (where status not in ('resolved','closed','cancelled','rejected') and assignee_id = $2) as mine,
       count(*) filter (where status not in ('resolved','closed','cancelled','rejected') and (sla_resolution_breached or sla_response_breached)) as breached,
       count(*) filter (where status not in ('resolved','closed','cancelled','rejected','on_hold','pending_approval') and not sla_resolution_breached
                        and sla_resolution_due between now() and now() + interval '2 hours') as at_risk,
       count(*) filter (where resolved_at >= date_trunc('day', now())) as resolved_today,
       count(*) filter (where created_at >= date_trunc('day', now())) as created_today,
       (select count(*) from approvals where tenant_id = $1 and status = 'pending' and (approver_id = $2 or group_id = any($3::uuid[]))) as approvals
     from tickets where tenant_id = $1`,
    [actor.tenantId, actor.id, actor.groupIds]
  ))!
  return (
    <div className={TICKET_GRID}>
      <StatCard icon={Inbox} label="Open" value={c.open} href="/tickets" />
      <StatCard icon={UserX} tone={c.unassigned ? "amber" : "gray"} label="Unassigned" value={c.unassigned} href="/tickets?assignee=unassigned" />
      <StatCard icon={UserCheck} tone="violet" label="Mine" value={c.mine} href="/tickets?assignee=me" />
      <StatCard icon={AlertTriangle} tone={c.breached ? "red" : "gray"} label="SLA breached" value={c.breached} href="/tickets?sla=breached" />
      <StatCard icon={AlarmClock} tone={c.at_risk ? "orange" : "gray"} label="Due in 2 h" value={c.at_risk} href="/tickets?sla=at_risk&sort=due" />
      <StatCard icon={CalendarPlus} tone="sky" label="Raised today" value={c.created_today} />
      <StatCard icon={CircleCheck} tone="green" label="Resolved today" value={c.resolved_today} />
      <StatCard icon={CheckSquare} tone={c.approvals ? "amber" : "gray"} label="My approvals" value={c.approvals} href="/approvals" />
    </div>
  )
}

async function DeviceStats({ actor }: { actor: Actor }) {
  const [devices, patches] = await Promise.all([
    q1<{ total: number; online: number; reboot: number }>(
      `select count(*) as total, count(*) filter (where last_seen_at > now() - interval '10 minutes') as online,
              count(*) filter (where reboot_pending) as reboot from devices where tenant_id = $1 and status = 'active'`,
      [actor.tenantId]
    ),
    q1<{ critical_missing: number; devices_missing: number }>(
      `select count(*) filter (where p.severity = 'critical') as critical_missing, count(distinct dp.device_id) as devices_missing
         from device_patches dp join patches p on p.id = dp.patch_id join devices d on d.id = dp.device_id
        where p.tenant_id = $1 and dp.state = 'missing' and d.status = 'active' and p.approval <> 'declined'`,
      [actor.tenantId]
    ),
  ])
  if (!devices?.total) return null // nothing to show until a device is enrolled
  return (
    <div className={DEVICE_GRID}>
      <StatCard icon={Monitor} label="Devices online" value={`${devices.online} / ${devices.total}`} href="/endpoints" />
      <StatCard
        icon={ShieldAlert}
        tone={patches?.critical_missing ? "red" : "green"}
        label="Critical patches missing"
        value={patches?.critical_missing ?? 0}
        hint={`${patches?.devices_missing ?? 0} devices need patches`}
        href="/patches?severity=critical"
      />
      <StatCard icon={RotateCw} tone={devices.reboot ? "amber" : "gray"} label="Reboot pending" value={devices.reboot} href="/endpoints?reboot=1" />
    </div>
  )
}

async function MyQueue({ actor }: { actor: Actor }) {
  const tz = actor.tenant.timezone
  const { rows } = await listTickets(actor, { assignee: "me", view: "active", sort: "due", pageSize: 8 })
  return (
    <SectionCard
      flush
      icon={UserCheck}
      tone="violet"
      title="My queue"
      description="Assigned to you, soonest due first"
      actions={
        <Button asChild variant="outline" size="sm">
          <Link href="/tickets?assignee=me">Open my work</Link>
        </Button>
      }
    >
      {rows.length === 0 ? (
        <EmptyState
          icon={CheckCheck}
          title="Nothing assigned to you"
          action={
            <Button asChild size="sm" variant="outline">
              <Link href="/tickets?assignee=unassigned">See unassigned tickets</Link>
            </Button>
          }
        >
          Pick up an unassigned ticket to get started.
        </EmptyState>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Number</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Due</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <RefPill href={`/tickets/${r.number}`}>{r.number}</RefPill>
                </TableCell>
                <TableCell className="max-w-xs">
                  <Link href={`/tickets/${r.number}`} prefetch={false} className="block truncate font-medium text-foreground" title={r.subject}>
                    {r.subject}
                  </Link>
                </TableCell>
                <TableCell>
                  <PriorityBadge priority={r.priority} />
                </TableCell>
                <TableCell>
                  <StatusBadge status={r.status} />
                </TableCell>
                <TableCell className="text-muted-foreground">
                  <When value={r.sla_resolution_due} timeZone={tz} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </SectionCard>
  )
}

async function OpenByPriority({ actor }: { actor: Actor }) {
  const rows = await q<{ priority: Priority; n: number }>(
    "select priority, count(*) as n from tickets where tenant_id = $1 and status not in ('resolved','closed','cancelled','rejected') group by priority",
    [actor.tenantId]
  )
  const max = Math.max(1, ...rows.map((r) => r.n))
  return (
    <SectionCard icon={AlertTriangle} tone="amber" title="Open by priority">
      <ul className="flex flex-col gap-4">
        {(["critical", "high", "medium", "low"] as Priority[]).map((p) => {
          const n = rows.find((r) => r.priority === p)?.n ?? 0
          return (
            <li key={p}>
              <Link href={`/tickets?priority=${p}`} data-slot="bar" className="group block">
                <span className="mb-1.5 flex items-center justify-between text-sm">
                  <span className="font-medium group-hover:text-link">{PRIORITY_LABELS[p]}</span>
                  <span className="font-semibold tabular-nums">{n}</span>
                </span>
                <span className="block h-2 overflow-hidden rounded-full bg-muted">
                  <span className={cn("block h-full rounded-full", PRIORITY_BAR[p])} style={{ width: n ? `${Math.max(2, (n / max) * 100)}%` : 0 }} />
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </SectionCard>
  )
}

async function RaisedPerDay({ actor }: { actor: Actor }) {
  const days = await q<{ day: string; n: number }>(
    `select to_char(d, 'DD Mon') as day, coalesce(c.n, 0) as n
       from generate_series(date_trunc('day', now()) - interval '13 days', date_trunc('day', now()), interval '1 day') d
       left join (select date_trunc('day', created_at) as day, count(*) as n from tickets
                   where tenant_id = $1 and created_at > now() - interval '14 days' group by 1) c on c.day = d
      order by d`,
    [actor.tenantId]
  )
  const max = Math.max(1, ...days.map((d) => d.n))
  const total = days.reduce((sum, d) => sum + d.n, 0)
  return (
    <SectionCard icon={CalendarPlus} tone="sky" title="Raised per day" description={`${total} in the last 14 days`}>
      <ol className="flex h-44 items-end gap-1.5 sm:gap-2" aria-label="Tickets raised per day">
        {days.map((d) => (
          <li key={d.day} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={`${d.day}: ${d.n}`}>
            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">{d.n || ""}</span>
            <span className="w-full max-w-10 rounded-t-md bg-brand-500" style={{ height: `${(d.n / max) * 70}%`, minHeight: d.n ? 4 : 2, opacity: d.n ? 1 : 0.2 }} />
            <span className="text-[11px] text-muted-foreground" aria-hidden>
              {d.day.slice(0, 2)}
            </span>
            <span className="sr-only">
              {d.day}: {d.n}
            </span>
          </li>
        ))}
      </ol>
    </SectionCard>
  )
}

async function Breaches({ actor }: { actor: Actor }) {
  const { rows } = await listTickets(actor, { sla: "breached", view: "active", sort: "due", pageSize: 5 })
  return (
    <SectionCard
      flush
      icon={Clock}
      tone="red"
      title="SLA breaches"
      actions={
        rows.length > 0 && (
          <Button asChild variant="outline" size="sm">
            <Link href="/tickets?sla=breached">View all</Link>
          </Button>
        )
      }
    >
      {rows.length === 0 ? (
        <EmptyState icon={CircleCheck} title="No breaches" className="py-8">
          No open tickets have missed their SLA.
        </EmptyState>
      ) : (
        <ul className="divide-y">
          {rows.map((r) => (
            <li key={r.id} className="px-5 py-3">
              <div className="flex items-center justify-between gap-2">
                <RefPill href={`/tickets/${r.number}`}>{r.number}</RefPill>
                <span className="truncate text-xs text-muted-foreground">{r.assignee_name ?? "Unassigned"}</span>
              </div>
              <p className="mt-1.5 truncate text-sm font-medium" title={r.subject}>
                {r.subject}
              </p>
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  )
}
