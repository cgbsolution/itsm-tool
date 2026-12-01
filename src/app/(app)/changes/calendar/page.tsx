import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { changeCalendar, type CalendarEvent } from "@/lib/reports/calendar"
import { localDay, monthKey, parseMonth, shiftMonth } from "@/lib/reports/helpers"
import { STATUS_LABELS, type Status } from "@/lib/itsm/workflow"
import { humanize } from "@/lib/itsm/vocab"
import { cn, DataCard, EmptyState, PageHeader, qs, RefPill, StatusBadge, ToneBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Change calendar" }

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

/** Pill colours per change status (solid enough to read at a glance on the grid). */
function changeClass(status: string | undefined): string {
  switch (status) {
    case "draft":
    case "assessment":
      return "bg-muted text-foreground/80 ring-border"
    case "pending_approval":
      return "bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 ring-amber-200 dark:ring-amber-500/30"
    case "approved":
    case "scheduled":
      return "bg-blue-50 dark:bg-blue-500/15 text-blue-800 dark:text-blue-300 ring-blue-200 dark:ring-blue-500/30"
    case "implementing":
      return "bg-violet-50 dark:bg-violet-500/15 text-violet-800 dark:text-violet-300 ring-violet-200 dark:ring-violet-500/30"
    case "review":
    case "closed":
      return "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 ring-emerald-200 dark:ring-emerald-500/30"
    case "rejected":
    case "cancelled":
      return "bg-muted/50 text-muted-foreground line-through ring-border"
    default:
      return "bg-muted text-foreground/80 ring-border"
  }
}

function time(d: Date, tz: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d)
}

function when(e: CalendarEvent, tz: string) {
  const f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
  if (!e.end) return f.format(e.start)
  const sameDay = localDay(e.start, tz) === localDay(new Date(e.end.getTime() - 1), tz)
  return `${f.format(e.start)} – ${sameDay ? time(e.end, tz) : f.format(e.end)}`
}

function EventPill({ e, day, tz }: { e: CalendarEvent; day: string; tz: string }) {
  const startsToday = localDay(e.start, tz) === day
  const prefix = startsToday ? time(e.start, tz) : "…"
  if (e.kind === "change") {
    return (
      <Link
        href={`/tickets/${e.number}`}
        title={`${e.number} ${e.title}\n${STATUS_LABELS[e.status as Status] ?? e.status} · ${when(e, tz)}${e.risk ? ` · risk ${e.risk}` : ""}`}
        className={cn("block truncate rounded px-1.5 py-0.5 text-[11px] leading-4 no-underline ring-1 hover:no-underline hover:brightness-95", changeClass(e.status))}
      >
        <span className="tabular-nums opacity-70">{prefix}</span> <span className="font-mono font-medium">{e.number}</span> {e.title}
      </Link>
    )
  }
  const freeze = e.kind === "blackout"
  return (
    <div
      title={`${freeze ? "Change freeze" : "Maintenance window"}: ${e.title}\n${when(e, tz)}${e.description ? `\n${e.description}` : ""}`}
      className={cn(
        "truncate rounded px-1.5 py-0.5 text-[11px] leading-4 ring-1",
        freeze ? "bg-red-600 font-medium text-white ring-red-700" : "bg-teal-50 text-teal-800 ring-teal-200"
      )}
    >
      {freeze ? "Freeze" : "Window"}: {e.title}
    </div>
  )
}

export default async function ChangeCalendarPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const actor = await requirePermission("change.manage")
  const sp = await searchParams
  const tz = actor.tenant.timezone
  const month = parseMonth(sp.month, tz)
  const all = sp.all === "1"
  const cal = await changeCalendar(actor, month, { includeClosed: all })
  const today = localDay(new Date(), tz)
  const thisMonth = monthKey(parseMonth(undefined, tz))
  const key = monthKey(month)
  const title = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(month.year, month.month - 1, 1)))
  const freezeDays = new Set(cal.freezeDays)
  const nav = (m: string) => `/changes/calendar${qs({ month: m, all: all ? "1" : undefined })}`

  return (
    <>
      <PageHeader
        title="Change calendar"
        description={`Planned changes, maintenance windows and change freezes · times in ${tz}`}
        actions={
          <>
            <Button asChild variant="outline"><Link href="/tickets?type=change">
              All changes
            </Link></Button>
            <Button asChild><Link href="/tickets/new?type=change">
              New change
            </Link></Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline" size="sm"><Link href={nav(monthKey(shiftMonth(month, -1)))} aria-label="Previous month">
          ← Previous
        </Link></Button>
        <h2 className="min-w-40 text-center text-base font-semibold">{title}</h2>
        <Button asChild variant="outline" size="sm"><Link href={nav(monthKey(shiftMonth(month, 1)))} aria-label="Next month">
          Next →
        </Link></Button>
        {key !== thisMonth && (
          <Button asChild variant="ghost" size="sm"><Link href={nav(thisMonth)}>
            Today
          </Link></Button>
        )}
        <form method="get" className="flex items-center gap-2">
          <Input type="month" name="month" defaultValue={key} className="w-auto" aria-label="Month" />
          {all && <input type="hidden" name="all" value="1" />}
          <Button variant="outline" size="sm">Go</Button>
        </form>
        <Link className="ml-auto text-xs" href={`/changes/calendar${qs({ month: key, all: all ? undefined : "1" })}`}>
          {all ? "Hide cancelled and rejected" : "Show cancelled and rejected"}
        </Link>
      </div>

      <div className="flex flex-wrap gap-3 text-xs text-foreground/80">
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-red-600" /> Change freeze</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-teal-50 ring-1 ring-teal-200" /> Maintenance window</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-amber-50 dark:bg-amber-500/15 ring-1 ring-amber-200 dark:ring-amber-500/30" /> Awaiting approval</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-blue-50 dark:bg-blue-500/15 ring-1 ring-blue-200 dark:ring-blue-500/30" /> Approved / scheduled</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-violet-50 dark:bg-violet-500/15 ring-1 ring-violet-200 dark:ring-violet-500/30" /> Implementing</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-emerald-50 dark:bg-emerald-500/15 ring-1 ring-emerald-200 dark:ring-emerald-500/30" /> Review / closed</span>
        <span className="flex items-center gap-1"><span className="inline-block h-3 w-3 rounded bg-muted ring-1 ring-border" /> Draft / assessment</span>
      </div>

      <DataCard>
        <div className="grid min-w-[720px] grid-cols-7">
          {WEEKDAYS.map((d) => (
            <div key={d} className="border-b border-border bg-muted/50 px-2 py-1.5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              {d}
            </div>
          ))}
          {cal.weeks.flat().map((day) => {
            const inMonth = day.slice(0, 7) === key
            const events = cal.byDay[day] ?? []
            const freeze = freezeDays.has(day)
            return (
              <div
                key={day}
                className={cn(
                  "min-h-28 border-r border-b border-border p-1.5 [&:nth-child(7n)]:border-r-0",
                  !inMonth && "bg-muted/50",
                  freeze && "bg-red-50 dark:bg-red-500/15"
                )}
              >
                <div className="mb-1 flex items-center justify-between">
                  <span
                    className={cn(
                      "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs",
                      day === today ? "bg-brand font-semibold text-white" : inMonth ? "text-foreground/80" : "text-muted-foreground"
                    )}
                  >
                    {Number(day.slice(8, 10))}
                  </span>
                  {freeze && <span className="text-[10px] font-semibold tracking-wide text-red-700 dark:text-red-300 uppercase">Freeze</span>}
                </div>
                <div className="space-y-0.5">
                  {events.slice(0, 5).map((e) => (
                    <EventPill key={e.key} e={e} day={day} tz={tz} />
                  ))}
                  {events.length > 5 && <div className="px-1 text-[11px] text-muted-foreground">+{events.length - 5} more</div>}
                </div>
              </div>
            )
          })}
        </div>
      </DataCard>

      <h2 className="text-base font-semibold">Agenda for {title}</h2>
      {cal.agenda.length === 0 ? (
        <EmptyState framed title="Nothing planned">No changes, maintenance windows or freezes this month.</EmptyState>
      ) : (
        <DataCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>What</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {cal.agenda.map((e) => (
                <TableRow key={e.key} className={e.kind === "blackout" ? "bg-red-50 dark:bg-red-500/15" : undefined}>
                  <TableCell className="text-xs whitespace-nowrap text-foreground/80">{when(e, tz)}</TableCell>
                  <TableCell>
                    {e.kind === "change" ? (
                      <ToneBadge tone="slate">Change</ToneBadge>
                    ) : e.kind === "blackout" ? (
                      <ToneBadge tone="red">Change freeze</ToneBadge>
                    ) : (
                      <ToneBadge tone="blue">Maintenance window</ToneBadge>
                    )}
                  </TableCell>
                  <TableCell className="max-w-lg">
                    {e.kind === "change" ? (
                      <>
                        <RefPill href={`/tickets/${e.number}`}>
                          {e.number}
                        </RefPill>{" "}
                        {e.title}
                        <div className="text-xs text-muted-foreground">
                          {[e.changeType && humanize(e.changeType), e.risk && `risk ${e.risk}`, e.assignee].filter(Boolean).join(" · ")}
                        </div>
                      </>
                    ) : (
                      <>
                        <span className={e.kind === "blackout" ? "font-medium text-red-800 dark:text-red-300" : undefined}>{e.title}</span>
                        {e.description && <div className="prose-plain text-xs text-muted-foreground">{e.description}</div>}
                      </>
                    )}
                  </TableCell>
                  <TableCell>{e.kind === "change" ? <StatusBadge status={e.status ?? ""} /> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataCard>
      )}
    </>
  )
}
