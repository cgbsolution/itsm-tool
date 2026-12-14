/**
 * Ticket exports, up to 50 000 rows: the CSV of the /tickets list, and the export dialog of
 * /reports, where people choose the dates, filters, columns and file type.
 */
import type { Actor } from "@/lib/auth/session"
import { audit } from "@/lib/audit"
import { Params, q, q1 } from "@/lib/db"
import { AppError, forbidden } from "@/lib/errors"
import { formatDate, formatDateTime } from "@/lib/format"
import { isValidTimeZone } from "@/lib/itsm/clock"
import { listTickets, ticketConditions, ticketOrder, type TicketFilters, type TicketListRow } from "@/lib/itsm/queries"
import { CHANGE_TYPE_LABELS, humanize, isPriority, isTicketType, PRIORITY_LABELS, TICKET_TYPE_LABELS, type ChangeType, type Priority, type TicketType } from "@/lib/itsm/vocab"
import { STATUS_LABELS, type Status } from "@/lib/itsm/workflow"
import {
  CUSTOM_PREFIX,
  DATE_BASES,
  EXPORT_FORMATS,
  EXPORT_VIEWS,
  exportGroups,
  groupsForType,
  type DateBasis,
  type ExportCustomField,
  type ExportField,
  type ExportFieldKey,
  type ExportFormat,
  type ExportGroup,
} from "@/lib/reports/export-fields"
import { addDays, daysBetween, dayStart, isYmd } from "@/lib/reports/helpers"

export const TICKET_EXPORT_LIMIT = 50_000
const PAGE = 200

export const TICKET_FILTER_KEYS = ["type", "view", "assignee", "group", "priority", "requester", "sla", "q", "sort"] as const

/** The /tickets query parameters (same defaults as the list page). */
export function ticketFiltersFrom(sp: URLSearchParams): TicketFilters {
  const f: Record<string, string | undefined> = {}
  for (const k of TICKET_FILTER_KEYS) f[k] = sp.get(k)?.slice(0, 200) || undefined
  return { ...f, view: f.view ?? "active" }
}

export const TICKET_EXPORT_HEADER = [
  "number", "type", "status", "priority", "subject", "category", "sub_category", "requester", "assignee", "group",
  "created_at", "updated_at", "sla_due", "breached",
]

export function ticketExportRow(t: TicketListRow): unknown[] {
  return [
    t.number, t.ticket_type, t.status, t.priority, t.subject, t.category, t.sub_category, t.requester_name, t.assignee_name, t.group_name,
    t.created_at, t.updated_at, t.sla_resolution_due, t.sla_resolution_breached || t.sla_response_breached ? "yes" : "no",
  ]
}

export async function exportTickets(actor: Actor, filters: TicketFilters): Promise<TicketListRow[]> {
  if (!actor.permissions.has("report.view")) throw forbidden()
  const out: TicketListRow[] = []
  const seen = new Set<string>()
  for (let page = 1; out.length < TICKET_EXPORT_LIMIT; page++) {
    const { rows } = await listTickets(actor, { ...filters, page, pageSize: PAGE })
    for (const r of rows) {
      if (seen.has(r.id)) continue
      seen.add(r.id)
      out.push(r)
      if (out.length >= TICKET_EXPORT_LIMIT) break
    }
    if (rows.length < PAGE) break
  }
  await audit({
    tenantId: actor.tenantId,
    actor: { id: actor.id, email: actor.email },
    action: "report.tickets_exported",
    entityType: "ticket",
    summary: `Exported ${out.length} tickets to CSV`,
    data: { filters, rows: out.length },
  })
  return out
}

/* ── the export dialog of /reports: chosen dates, filters and columns ─── */

export type ExportChoices = { groups: { id: string; name: string }[]; customFields: ExportCustomField[] }

/** Assignment groups and custom fields, for the dialog and to check a request. */
export async function exportChoices(actor: Actor): Promise<ExportChoices> {
  const row = await q1<ExportChoices>(
    `select
       array(select to_json(x) from (select id, name from groups where tenant_id = $1 and is_active order by lower(name)) x) as groups,
       array(select to_json(x) from (
         select key, label, field_type, ticket_types from custom_fields where tenant_id = $1 and is_active order by sort_order, label) x) as "customFields"`,
    [actor.tenantId]
  )
  return row!
}

/** Every column this person may export. */
export function exportGroupsFor(actor: Actor, choices: ExportChoices): ExportGroup[] {
  return exportGroups(choices.customFields, { staff: actor.permissions.has("ticket.view_all") })
}

export type TicketExportRequest = {
  filters: TicketFilters
  basis: DateBasis
  /** first and last day, inclusive, in the tenant's time zone; null = no limit */
  from: string | null
  to: string | null
  fields: ExportField[]
  format: ExportFormat
}

/** Parameters that only the chosen-columns export knows. Without any of them, the old CSV is returned. */
const REQUEST_KEYS = ["fields", "from", "to", "date", "format"]
export function isExportRequest(sp: URLSearchParams): boolean {
  return REQUEST_KEYS.some((k) => sp.has(k))
}

/** Reads and checks the query string. A wrong value is an error, so nobody gets other data than they asked for. */
export function parseExportRequest(sp: URLSearchParams, groups: readonly ExportGroup[]): TicketExportRequest {
  const filters = ticketFiltersFrom(sp)
  const day = (k: string, label: string) => {
    const v = sp.get(k)
    if (!v) return null
    if (!isYmd(v)) throw new AppError(`${label} is not a valid date`)
    return v
  }
  const from = day("from", "From")
  const to = day("to", "To")
  if (from && to && daysBetween(from, to) < 0) throw new AppError("The From date is after the To date")

  const basis = sp.get("date") || "created"
  if (!Object.hasOwn(DATE_BASES, basis)) throw new AppError("Choose which date to filter on: created, updated, resolved or closed")
  const format = sp.get("format") || "csv"
  if (!(EXPORT_FORMATS as readonly string[]).includes(format)) throw new AppError("The format must be xlsx or csv")

  const available = groupsForType(groups, isTicketType(filters.type) ? filters.type : "").flatMap((g) => g.fields)
  let fields = available
  if (sp.has("fields")) {
    const wanted = new Set(sp.get("fields")!.split(",").map((k) => k.trim()).filter(Boolean))
    if (!wanted.size) throw new AppError("Choose at least one field")
    fields = available.filter((f) => wanted.delete(f.key))
    if (wanted.size) throw new AppError(`Field not available: ${[...wanted][0].slice(0, 60)}`)
  }
  return { filters, basis: basis as DateBasis, from, to, fields, format: format as ExportFormat }
}

const DATE_COLUMNS: Record<DateBasis, string> = { created: "t.created_at", updated: "t.updated_at", resolved: "t.resolved_at", closed: "t.closed_at" }

const hoursSinceCreated = (column: string) => `round((extract(epoch from ${column} - t.created_at) / 3600)::numeric, 2)`

/** Where each built-in column comes from. */
const COLUMNS: Record<ExportFieldKey, string> = {
  number: "t.number",
  type: "t.ticket_type",
  status: "t.status",
  priority: "t.priority",
  subject: "t.subject",
  description: "t.description",
  category: "t.category",
  sub_category: "t.sub_category",
  impact: "t.impact",
  urgency: "t.urgency",
  source: "t.source",
  requester: "coalesce(r.full_name, t.requester_name)",
  requester_email: "r.email",
  organization: "o.name",
  contact: "t.contact",
  location: "t.location",
  assignee: "a.full_name",
  group: "g.name",
  created_by: "cb.full_name",
  created_at: "t.created_at",
  updated_at: "t.updated_at",
  assigned_at: "t.assigned_at",
  first_response_at: "t.first_response_at",
  resolved_at: "t.resolved_at",
  closed_at: "t.closed_at",
  response_due: "t.sla_response_due",
  response_breached: "t.sla_response_breached",
  response_hours: hoursSinceCreated("t.first_response_at"),
  resolution_due: "t.sla_resolution_due",
  resolution_breached: "t.sla_resolution_breached",
  resolution_hours: hoursSinceCreated("t.resolved_at"),
  resolution_code: "t.resolution_code",
  resolution_notes: "t.resolution_notes",
  close_comment: "t.close_comment",
  hold_reason: "t.hold_reason",
  hold_until: "t.hold_until",
  catalog_item: "ci.name",
  root_cause: "t.root_cause",
  workaround: "t.workaround",
  known_error: "case when t.ticket_type = 'problem' then t.known_error end",
  change_type: "t.change_type",
  risk: "t.risk",
  change_outcome: "t.change_outcome",
  cab_group: "cg.name",
  planned_start: "t.planned_start",
  planned_end: "t.planned_end",
  actual_start: "t.actual_start",
  actual_end: "t.actual_end",
  justification: "t.justification",
  implementation_plan: "t.implementation_plan",
  backout_plan: "t.backout_plan",
  test_plan: "t.test_plan",
}

/** Stored codes shown the way the app shows them ("in_progress" -> "In progress"). */
const READABLE: Partial<Record<string, (v: string) => string>> = {
  type: (v) => TICKET_TYPE_LABELS[v as TicketType] ?? humanize(v),
  status: (v) => STATUS_LABELS[v as Status] ?? humanize(v),
  priority: (v) => PRIORITY_LABELS[v as Priority] ?? humanize(v),
  change_type: (v) => CHANGE_TYPE_LABELS[v as ChangeType] ?? humanize(v),
  impact: humanize,
  urgency: humanize,
  source: humanize,
  risk: humanize,
  change_outcome: humanize,
}

export type ExportCell = string | number | null

/** A database value as it should read in the file. */
export function exportCell(field: ExportField, v: unknown): ExportCell {
  if (v === null || v === undefined || v === "") return null
  if (typeof v === "boolean") return v ? "Yes" : "No"
  if (typeof v === "number") return v
  if (Array.isArray(v)) return v.map(String).join("; ") || null
  const s = typeof v === "object" ? JSON.stringify(v) : String(v)
  return READABLE[field.key]?.(s) ?? s
}

export type TicketExport = { rows: ExportCell[][]; /** more tickets matched than fit in one export */ truncated: boolean }

/** The chosen columns of the chosen tickets that the actor may see, newest first unless a sort is given. */
export async function exportTicketColumns(actor: Actor, req: TicketExportRequest): Promise<TicketExport> {
  if (!actor.permissions.has("report.view")) throw forbidden()
  const tz = isValidTimeZone(actor.tenant.timezone) ? actor.tenant.timezone : "UTC"
  const p = new Params()
  const where = ticketConditions(actor, req.filters, p)
  const dateColumn = DATE_COLUMNS[req.basis]
  if (req.from) where.push(`${dateColumn} >= ${p.add(dayStart(req.from, tz))}`)
  if (req.to) where.push(`${dateColumn} < ${p.add(dayStart(addDays(req.to, 1), tz))}`)

  let zone: string | undefined
  const select = req.fields.map((f, i) => {
    const source = f.key.startsWith(CUSTOM_PREFIX) ? `t.custom -> ${p.add(f.key.slice(CUSTOM_PREFIX.length))}::text` : COLUMNS[f.key as ExportFieldKey]
    if (f.kind !== "datetime") return `${source} as c${i}`
    zone ??= `${p.add(tz)}::text`
    return `to_char(${source} at time zone ${zone}, 'YYYY-MM-DD HH24:MI:SS') as c${i}`
  })
  const order = req.filters.sort ? ticketOrder(req.filters.sort) : `${dateColumn} desc nulls last`
  const found = await q<Record<string, unknown>>(
    `select ${select.join(", ")}
       from tickets t
       left join users r on r.id = t.requester_id
       left join users a on a.id = t.assignee_id
       left join users cb on cb.id = t.created_by
       left join groups g on g.id = t.assignment_group_id
       left join groups cg on cg.id = t.cab_group_id
       left join organizations o on o.id = t.organization_id
       left join catalog_items ci on ci.id = t.catalog_item_id
      where ${where.join(" and ")}
      order by ${order}, t.number desc
      limit ${TICKET_EXPORT_LIMIT + 1}`,
    p.values
  )
  const truncated = found.length > TICKET_EXPORT_LIMIT
  if (truncated) found.length = TICKET_EXPORT_LIMIT
  const rows = found.map((row) => req.fields.map((f, i) => exportCell(f, row[`c${i}`])))
  await audit({
    tenantId: actor.tenantId,
    actor: { id: actor.id, email: actor.email },
    action: "report.tickets_exported",
    entityType: "ticket",
    summary: `Exported ${rows.length} tickets to ${req.format === "xlsx" ? "Excel" : "CSV"}`,
    data: { filters: req.filters, date: req.basis, from: req.from, to: req.to, fields: req.fields.map((f) => f.key), format: req.format, rows: rows.length },
  })
  return { rows, truncated }
}

/** What is in the file, for its second sheet: whoever receives it can see which tickets were asked for. */
export function exportDetails(actor: Actor, req: TicketExportRequest, result: TicketExport, choices: ExportChoices, now = new Date()): [string, ExportCell][] {
  const f = req.filters
  const tz = isValidTimeZone(actor.tenant.timezone) ? actor.tenant.timezone : "UTC"
  const period =
    req.from && req.to ? `${formatDate(req.from)} to ${formatDate(req.to)}` : req.from ? `From ${formatDate(req.from)}` : req.to ? `Up to ${formatDate(req.to)}` : "All dates"
  const group = f.group === "mine" ? "My groups" : choices.groups.find((g) => g.id === f.group)?.name
  return [
    ["Exported on", formatDateTime(now, tz)],
    ["Exported by", actor.name],
    ["Time zone", tz],
    ["Dates filtered by", DATE_BASES[req.basis]],
    ["Period", period],
    ["Record type", isTicketType(f.type) ? TICKET_TYPE_LABELS[f.type] : "All types"],
    ["Status", EXPORT_VIEWS[f.view as keyof typeof EXPORT_VIEWS] ?? STATUS_LABELS[f.view as Status] ?? EXPORT_VIEWS.all],
    ["Priority", isPriority(f.priority) ? PRIORITY_LABELS[f.priority] : "All priorities"],
    ["Assignment group", group ?? (f.group ? f.group : "All groups")],
    ["SLA", f.sla === "breached" ? "Breached" : f.sla === "at_risk" ? "At risk" : "Any"],
    ...(f.q ? ([["Search", f.q]] as [string, string][]) : []),
    ["Tickets", result.rows.length],
    ...(result.truncated ? ([["Incomplete", `More tickets matched. Only the first ${TICKET_EXPORT_LIMIT} are in this file.`]] as [string, string][]) : []),
  ]
}

/** "tickets-2026-11-12-to-2026-12-11"; without dates, the day of the export. */
export function exportFileName(req: Pick<TicketExportRequest, "from" | "to">, today: string): string {
  if (req.from && req.to) return `tickets-${req.from}-to-${req.to}`
  if (req.from) return `tickets-from-${req.from}`
  if (req.to) return `tickets-until-${req.to}`
  return `tickets-${today}`
}
