/**
 * The columns a ticket export can contain, and the choices in its dialog. No I/O: the dialog in
 * the browser and the export on the server both read this list. The SQL for each column is in
 * export.ts.
 */
import type { TicketType } from "@/lib/itsm/vocab"

/** How a value is written: real dates and numbers in Excel, plain text in CSV. */
export type ExportKind = "text" | "number" | "datetime" | "date" | "bool"

export type ExportField = {
  key: string
  label: string
  kind?: ExportKind
  /** only these record types have the field (default: all) */
  types?: readonly TicketType[] | null
  /** only for people who may see every ticket */
  staffOnly?: boolean
}

export type ExportGroup = { label: string; types?: readonly TicketType[]; fields: readonly ExportField[] }

export const EXPORT_GROUPS = [
  {
    label: "Ticket",
    fields: [
      { key: "number", label: "Number" },
      { key: "type", label: "Type" },
      { key: "status", label: "Status" },
      { key: "priority", label: "Priority" },
      { key: "subject", label: "Subject" },
      { key: "description", label: "Description" },
      { key: "category", label: "Category" },
      { key: "sub_category", label: "Sub-category" },
      { key: "impact", label: "Impact" },
      { key: "urgency", label: "Urgency" },
      { key: "source", label: "Source" },
    ],
  },
  {
    label: "People and place",
    fields: [
      { key: "requester", label: "Requester" },
      { key: "requester_email", label: "Requester email", staffOnly: true },
      { key: "organization", label: "Organization" },
      { key: "contact", label: "Contact" },
      { key: "location", label: "Location" },
      { key: "assignee", label: "Assignee" },
      { key: "group", label: "Assignment group" },
      { key: "created_by", label: "Created by" },
    ],
  },
  {
    label: "Dates",
    fields: [
      { key: "created_at", label: "Created on", kind: "datetime" },
      { key: "updated_at", label: "Last updated on", kind: "datetime" },
      { key: "assigned_at", label: "Assigned on", kind: "datetime" },
      { key: "first_response_at", label: "First response on", kind: "datetime" },
      { key: "resolved_at", label: "Resolved on", kind: "datetime" },
      { key: "closed_at", label: "Closed on", kind: "datetime" },
    ],
  },
  {
    label: "SLA",
    fields: [
      { key: "response_due", label: "Response due", kind: "datetime" },
      { key: "response_breached", label: "Response SLA breached", kind: "bool" },
      { key: "response_hours", label: "Hours to first response", kind: "number" },
      { key: "resolution_due", label: "Resolution due", kind: "datetime" },
      { key: "resolution_breached", label: "Resolution SLA breached", kind: "bool" },
      { key: "resolution_hours", label: "Hours to resolve", kind: "number" },
    ],
  },
  {
    label: "Outcome",
    fields: [
      { key: "resolution_code", label: "Resolution code" },
      { key: "resolution_notes", label: "Resolution notes" },
      { key: "close_comment", label: "Closing note" },
      { key: "hold_reason", label: "On-hold reason" },
      { key: "hold_until", label: "On hold until", kind: "datetime" },
    ],
  },
  {
    label: "Service request",
    types: ["service_request"],
    fields: [{ key: "catalog_item", label: "Catalogue item" }],
  },
  {
    label: "Problem",
    types: ["problem"],
    fields: [
      { key: "root_cause", label: "Root cause" },
      { key: "workaround", label: "Workaround" },
      { key: "known_error", label: "Known error", kind: "bool" },
    ],
  },
  {
    label: "Change",
    types: ["change"],
    fields: [
      { key: "change_type", label: "Change type" },
      { key: "risk", label: "Risk" },
      { key: "change_outcome", label: "Change outcome" },
      { key: "cab_group", label: "CAB group" },
      { key: "planned_start", label: "Planned start", kind: "datetime" },
      { key: "planned_end", label: "Planned end", kind: "datetime" },
      { key: "actual_start", label: "Actual start", kind: "datetime" },
      { key: "actual_end", label: "Actual end", kind: "datetime" },
      { key: "justification", label: "Reason for change" },
      { key: "implementation_plan", label: "Implementation plan" },
      { key: "backout_plan", label: "Back-out plan" },
      { key: "test_plan", label: "Test plan" },
    ],
  },
] as const satisfies readonly ExportGroup[]

/** The built-in columns (custom fields have keys like `custom.asset_tag`). */
export type ExportFieldKey = (typeof EXPORT_GROUPS)[number]["fields"][number]["key"]

export const CUSTOM_PREFIX = "custom."

export type ExportCustomField = { key: string; label: string; field_type: string; ticket_types: TicketType[] | null }

const CUSTOM_KINDS: Record<string, ExportKind> = { number: "number", date: "date", checkbox: "bool" }

/** Every column this person can choose: the built-in ones, then the tenant's custom fields. */
export function exportGroups(customFields: readonly ExportCustomField[], opts: { staff: boolean }): ExportGroup[] {
  const groups: ExportGroup[] = EXPORT_GROUPS.map((g: ExportGroup) => ({ ...g, fields: g.fields.filter((f) => opts.staff || !f.staffOnly) }))
  if (customFields.length) {
    groups.push({
      label: "Custom fields",
      fields: customFields.map((f) => ({ key: CUSTOM_PREFIX + f.key, label: f.label, kind: CUSTOM_KINDS[f.field_type], types: f.ticket_types })),
    })
  }
  return groups
}

/** The groups that apply to a record type ("" = all types). A change's plans are no use in a list of incidents. */
export function groupsForType(groups: readonly ExportGroup[], type: string): ExportGroup[] {
  const fits = (types?: readonly TicketType[] | null) => !type || !types || (types as readonly string[]).includes(type)
  return groups
    .filter((g) => fits(g.types))
    .map((g) => ({ ...g, fields: g.fields.filter((f) => fits(f.types)) }))
    .filter((g) => g.fields.length)
}

/** Which date the From and To of an export apply to. */
export const DATE_BASES = { created: "Created", updated: "Last updated", resolved: "Resolved", closed: "Closed" } as const
export type DateBasis = keyof typeof DATE_BASES

export const EXPORT_VIEWS = { all: "All statuses", active: "Open or on hold", resolved: "Resolved", done: "Closed, rejected or cancelled" } as const

export const EXPORT_FORMATS = ["xlsx", "csv"] as const
export type ExportFormat = (typeof EXPORT_FORMATS)[number]
