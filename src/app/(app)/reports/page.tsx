import Link from "next/link"
import type { ReactNode } from "react"
import { requirePermission, can } from "@/lib/auth/session"
import { ticketReport } from "@/lib/reports/queries"
import { exportChoices, exportGroupsFor } from "@/lib/reports/export"
import { addDays, formatPercent, localDay, resolveRange, type ReportRange } from "@/lib/reports/helpers"
import { formatMinutes } from "@/lib/itsm/clock"
import { formatDate } from "@/lib/format"
import { PRIORITY_LABELS, TICKET_TYPES, TICKET_TYPE_LABELS, humanize, type Priority, type TicketType } from "@/lib/itsm/vocab"
import { EmptyState, FormSelect, NavTabs, PageHeader, qs, SectionCard, StatCard } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHeader, TableRow } from "@/components/ui/table"
import { Field, FieldLabel } from "@/components/ui/field"
import { FilterBar } from "@/components/common/filter-bar"
import { CalendarPlus, CircleCheck, Gauge, Inbox, Timer } from "lucide-react"
import { ExportDialog } from "./export-dialog"

export const metadata = { title: "Reports" }

type SP = Record<string, string | undefined>

function Bars({ rows, empty = "No data in this period" }: { rows: { label: string; value: number; sub?: string }[]; empty?: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value))
  if (!rows.length || max === 0) return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <ul className="space-y-1.5">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[9rem_1fr_3.5rem] items-center gap-2 text-sm" title={`${r.label}: ${r.value}${r.sub ? ` (${r.sub})` : ""}`}>
          <span className="truncate text-foreground/80">{r.label}</span>
          <span className="h-2.5 rounded bg-muted">
            <span className="block h-2.5 rounded bg-brand" style={{ width: `${Math.max(r.value ? 2 : 0, (r.value / max) * 100)}%` }} />
          </span>
          <span className="text-right text-foreground/80 tabular-nums">{r.value}</span>
        </li>
      ))}
    </ul>
  )
}

function label(dim: "type" | "priority" | "source" | "category", key: string) {
  if (dim === "type") return TICKET_TYPE_LABELS[key as TicketType] ?? humanize(key)
  if (dim === "priority") return PRIORITY_LABELS[key as Priority] ?? humanize(key)
  if (dim === "source") return humanize(key)
  return key
}

function Pct({ v }: { v: number | null }) {
  if (v === null) return <span className="text-muted-foreground">—</span>
  const tone = v >= 95 ? "text-emerald-700 dark:text-emerald-300" : v >= 80 ? "text-amber-700 dark:text-amber-300" : "text-red-700 dark:text-red-300"
  return <span className={`font-medium tabular-nums ${tone}`}>{formatPercent(v)}</span>
}

function Th({ children, right }: { children?: ReactNode; right?: boolean }) {
  return <th className={right ? "text-right" : undefined}>{children}</th>
}

function presets(today: string): { label: string; from: string; to: string }[] {
  const [y, m] = today.split("-")
  return [
    { label: "7 days", from: addDays(today, -6), to: today },
    { label: "30 days", from: addDays(today, -29), to: today },
    { label: "90 days", from: addDays(today, -89), to: today },
    { label: "This month", from: `${y}-${m}-01`, to: today },
    { label: "12 months", from: addDays(today, -364), to: today },
  ]
}

function RaisedResolvedChart({ series, range }: { series: { key: string; raised: number; resolved: number }[]; range: ReportRange }) {
  const max = Math.max(1, ...series.map((d) => Math.max(d.raised, d.resolved)))
  const every = Math.ceil(series.length / 15)
  const fmt = (k: string) => (range.granularity === "week" ? `week of ${formatDate(k)}` : formatDate(k))
  return (
    <div>
      <div className="mb-2 flex items-center gap-4 text-xs text-foreground/80">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-brand" /> Raised
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm bg-slate-400" /> Resolved
        </span>
        <span className="ml-auto text-muted-foreground">per {range.granularity} · max {max}</span>
      </div>
      <div className="flex h-40 items-end gap-0.5 border-b border-border">
        {series.map((d) => (
          <div key={d.key} className="flex h-full flex-1 items-end justify-center gap-px hover:bg-muted/50" title={`${fmt(d.key)}: ${d.raised} raised, ${d.resolved} resolved`}>
            <div className="w-1/2 max-w-3 rounded-t bg-brand" style={{ height: `${(d.raised / max) * 100}%`, minHeight: d.raised ? 2 : 0 }} />
            <div className="w-1/2 max-w-3 rounded-t bg-slate-400" style={{ height: `${(d.resolved / max) * 100}%`, minHeight: d.resolved ? 2 : 0 }} />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-0.5">
        {series.map((d, i) => (
          <span key={d.key} className="flex-1 truncate text-center text-[10px] text-muted-foreground">
            {i % every === 0 ? d.key.slice(8, 10) + "/" + d.key.slice(5, 7) : ""}
          </span>
        ))}
      </div>
    </div>
  )
}

export default async function ReportsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const actor = await requirePermission("report.view")
  const sp = await searchParams
  const tz = actor.tenant.timezone
  const range = resolveRange({ from: sp.from, to: sp.to }, tz)
  const type = sp.type && (TICKET_TYPES as readonly string[]).includes(sp.type) ? sp.type : ""
  const [r, choices] = await Promise.all([ticketReport(actor, { range, type: type || null }), exportChoices(actor)])
  const today = localDay(new Date(), tz)
  const base = { from: range.from, to: range.to, type }
  const sla = r.sla
  const changesShown = !type || type === "change"

  return (
    <>
      <PageHeader
        title="Reports"
        description={`${formatDate(range.from)} – ${formatDate(range.to)} (${range.days} days, ${tz})${type ? ` · ${TICKET_TYPE_LABELS[type as TicketType]}s only` : ""}`}
        actions={
          <>
            {can(actor, "audit.view") && (
              <Button asChild variant="outline"><Link href="/reports/audit">
                Audit log
              </Link></Button>
            )}
            <ExportDialog fieldGroups={exportGroupsFor(actor, choices)} assignmentGroups={choices.groups} periods={presets(today)} initial={base} />
          </>
        }
      />

      <SectionCard bodyClassName="flex flex-col gap-4 py-4 lg:flex-row lg:items-end lg:justify-between">
        <FilterBar className="items-end xl:justify-start">
          <Field className="w-40">
            <FieldLabel htmlFor="from">From</FieldLabel>
            <Input key={range.from} id="from" name="from" type="date" defaultValue={range.from} max={today} className="h-9" />
          </Field>
          <Field className="w-40">
            <FieldLabel htmlFor="to">To</FieldLabel>
            <Input key={range.to} id="to" name="to" type="date" defaultValue={range.to} className="h-9" />
          </Field>
          <Field className="w-44">
            <FieldLabel htmlFor="type">Record type</FieldLabel>
            <FormSelect size="sm" id="type" name="type" defaultValue={type}>
              <option value="">All types</option>
              {TICKET_TYPES.map((t) => (
                <option key={t} value={t}>{TICKET_TYPE_LABELS[t]}</option>
              ))}
            </FormSelect>
          </Field>
        </FilterBar>
        <NavTabs
          label="Period"
          items={presets(today).map((p) => ({
            href: `/reports${qs({ ...base, from: p.from, to: p.to })}`,
            label: p.label,
            active: p.from === range.from && p.to === range.to,
          }))}
        />
      </SectionCard>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={CalendarPlus} label="Raised" value={r.totals.raised} />
        <StatCard icon={CircleCheck} label="Resolved" value={r.totals.resolved} tone="green" hint={r.resolvedRate !== null ? `${formatPercent(r.resolvedRate)} of raised` : undefined} />
        <StatCard icon={Inbox} label="Open now" value={r.totals.open} href={`/tickets${qs({ type })}`} />
        <StatCard
          icon={Gauge}
          label="Response SLA met"
          value={formatPercent(sla.byKind.response.pct)}
          tone={sla.byKind.response.pct === null ? undefined : sla.byKind.response.pct >= 95 ? "green" : sla.byKind.response.pct >= 80 ? "amber" : "red"}
          hint={`${sla.byKind.response.total} clocks`}
        />
        <StatCard
          icon={Gauge}
          label="Resolution SLA met"
          value={formatPercent(sla.byKind.resolution.pct)}
          tone={sla.byKind.resolution.pct === null ? undefined : sla.byKind.resolution.pct >= 95 ? "green" : sla.byKind.resolution.pct >= 80 ? "amber" : "red"}
          hint={`${sla.byKind.resolution.total} clocks`}
        />
        <StatCard icon={Timer} label="Mean time to resolve" value={r.times.overall.mttr === null ? "—" : formatMinutes(r.times.overall.mttr)} hint={`${r.times.overall.resolved} resolved`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <SectionCard title={`Raised and resolved per ${range.granularity}`} className="lg:col-span-3">
          <RaisedResolvedChart series={r.series} range={range} />
        </SectionCard>

        <SectionCard title="By type">
          <Bars rows={r.volume.byType.map((v) => ({ label: label("type", v.key), value: v.n }))} />
        </SectionCard>
        <SectionCard title="By priority">
          <Bars rows={r.volume.byPriority.map((v) => ({ label: label("priority", v.key), value: v.n }))} />
        </SectionCard>
        <SectionCard title="By source">
          <Bars rows={r.volume.bySource.map((v) => ({ label: label("source", v.key), value: v.n }))} />
        </SectionCard>
        <SectionCard title="By category (top 15)">
          <Bars rows={r.volume.byCategory.map((v) => ({ label: v.key, value: v.n }))} />
        </SectionCard>
        <SectionCard title="Backlog ageing (open now)">
          <Bars rows={r.ageing.map((a) => ({ label: a.label, value: a.n }))} empty="No open tickets" />
        </SectionCard>
        <SectionCard title="Change success (closed in period)">
          {!changesShown ? (
            <p className="text-sm text-muted-foreground">Choose all types or changes to see change outcomes.</p>
          ) : r.changes.total === 0 ? (
            <p className="text-sm text-muted-foreground">No changes were closed with an outcome in this period.</p>
          ) : (
            <>
              <div className="mb-3 text-sm">
                Success rate <Pct v={r.changes.successRate} /> <span className="text-muted-foreground">of {r.changes.total}</span>
              </div>
              <Bars rows={r.changes.rows.map((c) => ({ label: humanize(c.outcome), value: c.n, sub: formatPercent(c.pct) }))} />
            </>
          )}
        </SectionCard>

        <SectionCard title="SLA compliance (clocks stopped in period)" className="lg:col-span-2" bodyClassName="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <Th>Priority</Th>
                  <Th right>Response met</Th>
                  <Th right>Breached</Th>
                  <Th right>Compliance</Th>
                  <Th right>Resolution met</Th>
                  <Th right>Breached</Th>
                  <Th right>Compliance</Th>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(["critical", "high", "medium", "low"] as Priority[]).map((p) => {
                  const resp = sla.byPriority[p].response
                  const res = sla.byPriority[p].resolution
                  return (
                    <TableRow key={p}>
                      <TableCell>{PRIORITY_LABELS[p]}</TableCell>
                      <TableCell className="text-right tabular-nums">{resp.met}</TableCell>
                      <TableCell className="text-right tabular-nums">{resp.breached}</TableCell>
                      <TableCell className="text-right"><Pct v={resp.pct} /></TableCell>
                      <TableCell className="text-right tabular-nums">{res.met}</TableCell>
                      <TableCell className="text-right tabular-nums">{res.breached}</TableCell>
                      <TableCell className="text-right"><Pct v={res.pct} /></TableCell>
                    </TableRow>
                  )
                })}
                <TableRow className="font-medium">
                  <TableCell>All</TableCell>
                  <TableCell className="text-right tabular-nums">{sla.byKind.response.met}</TableCell>
                  <TableCell className="text-right tabular-nums">{sla.byKind.response.breached}</TableCell>
                  <TableCell className="text-right"><Pct v={sla.byKind.response.pct} /></TableCell>
                  <TableCell className="text-right tabular-nums">{sla.byKind.resolution.met}</TableCell>
                  <TableCell className="text-right tabular-nums">{sla.byKind.resolution.breached}</TableCell>
                  <TableCell className="text-right"><Pct v={sla.byKind.resolution.pct} /></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </div>
        </SectionCard>

        <SectionCard title="Resolution and first response times" bodyClassName="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <Th>Priority</Th>
                  <Th right>MTTR</Th>
                  <Th right>First response</Th>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...r.times.byPriority, { priority: "all", ...r.times.overall }].map((t) => (
                  <TableRow key={t.priority} className={t.priority === "all" ? "font-medium" : undefined}>
                    <TableCell>{t.priority === "all" ? "All" : PRIORITY_LABELS[t.priority as Priority]}</TableCell>
                    <TableCell className="text-right tabular-nums" title={`${t.resolved} resolved`}>
                      {t.mttr === null ? <span className="text-muted-foreground">—</span> : formatMinutes(t.mttr)}
                      <div className="text-[11px] font-normal text-muted-foreground">{t.resolved} resolved</div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums" title={`${t.responded} responded`}>
                      {t.mtfr === null ? <span className="text-muted-foreground">—</span> : formatMinutes(t.mtfr)}
                      <div className="text-[11px] font-normal text-muted-foreground">{t.responded} responded</div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <p className="px-4 py-2 text-[11px] text-muted-foreground">Wall-clock time from creation (not business hours).</p>
        </SectionCard>

        <SectionCard title="Agent workload" className="lg:col-span-2" bodyClassName="p-0">
          {r.workload.agents.length === 0 ? (
            <div className="p-4">
              <EmptyState title="No assigned work">Nothing was open or resolved by an assignee in this period.</EmptyState>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <Th>Assignee</Th>
                    <Th right>Open now</Th>
                    <Th right>Resolved in period</Th>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {r.workload.agents.map((a) => (
                    <TableRow key={a.id}>
                      <TableCell>
                        <Link href={`/tickets${qs({ assignee: a.id, type })}`}>{a.name}</Link>
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{a.open}</TableCell>
                      <TableCell className="text-right tabular-nums">{a.resolved}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell className="text-muted-foreground">
                      <Link href={`/tickets${qs({ assignee: "unassigned", type })}`}>Unassigned</Link>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.workload.unassigned}</TableCell>
                    <TableCell />
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          )}
        </SectionCard>

        <SectionCard title="Group workload" bodyClassName="p-0">
          {r.workload.groups.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">No group work in this period.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <Th>Group</Th>
                    <Th right>Open</Th>
                    <Th right>Resolved</Th>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {r.workload.groups.map((g) => (
                    <TableRow key={g.id ?? "none"}>
                      <TableCell>{g.id ? <Link href={`/tickets${qs({ group: g.id, type })}`}>{g.name}</Link> : <span className="text-muted-foreground">{g.name}</span>}</TableCell>
                      <TableCell className="text-right tabular-nums">{g.open}</TableCell>
                      <TableCell className="text-right tabular-nums">{g.resolved}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </SectionCard>
      </div>
    </>
  )
}
