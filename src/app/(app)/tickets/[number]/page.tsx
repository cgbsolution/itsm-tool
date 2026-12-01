import Link from "next/link"
import { notFound } from "next/navigation"
import {
  Boxes, Check, Eye, EyeOff, FileText, Gauge, History, Link2, ListChecks, MessageSquare, Paperclip, Pencil, Plus, Send, ShieldCheck,
  Stethoscope, Ticket, Trash2, UserCheck, UserPlus, Wrench, BookOpen, CheckCircle2, X,
} from "lucide-react"
import { requireActor, can } from "@/lib/auth/session"
import { getTicketDetail, assignmentOptions } from "@/lib/itsm/queries"
import { AppError } from "@/lib/errors"
import { ActionForm, FormDialog, SubmitButton } from "@/components/client"
import {
  cn, EmptyState, FormField, FormSelect, initials, KeyValues, PageHeader, PriorityBadge, priorityDot, RefPill, SectionCard, StatusBadge, statusDot,
  ToneBadge, TypeBadge, When,
} from "@/components/common"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import { Textarea } from "@/components/ui/textarea"
import { formatDate, formatDateTime, bytes } from "@/lib/format"
import { formatMinutes } from "@/lib/itsm/clock"
import {
  CHANGE_OUTCOMES, CHANGE_TYPE_LABELS, LINK_TYPES, LINK_TYPE_LABELS, PRIORITY_LABELS, RESOLUTION_CODES, TICKET_TYPE_LABELS, humanize,
  type ChangeType, type Priority,
} from "@/lib/itsm/vocab"
import { STATUS_LABELS, type Status, type Transition } from "@/lib/itsm/workflow"
import {
  acquireAction, addTaskAction, assignAction, commentAction, deleteTicketAction, linkAction, linkCiAction, taskStatusAction,
  transitionAction, unlinkAction, unlinkCiAction, uploadAction, watchAction,
} from "../actions"

export async function generateMetadata({ params }: { params: Promise<{ number: string }> }) {
  return { title: (await params).number.toUpperCase() }
}

const ACTIVITY_LABEL: Record<string, string> = {
  created: "raised the ticket",
  acquired: "picked it up",
  assigned: "changed the assignment",
  updated: "updated fields",
  status: "changed the status",
  linked: "linked a ticket",
  unlinked: "removed a link",
  ci_linked: "linked a configuration item",
  ci_unlinked: "removed a configuration item",
  approval_requested: "requested approval",
  approval_approved: "approved",
  approval_rejected: "rejected",
  sla_breached: "SLA breached",
  sla_warning: "SLA warning",
  task_added: "added a task",
  task_done: "completed a task",
  task_open: "reopened a task",
  task_cancelled: "cancelled a task",
}

function activityDot(action: string): string {
  if (action === "sla_breached" || action === "approval_rejected") return "bg-red-500"
  if (action === "sla_warning" || action === "approval_requested") return "bg-amber-500"
  if (action === "approval_approved" || action === "task_done") return "bg-emerald-500"
  if (action === "created" || action === "acquired" || action === "status") return "bg-brand-500"
  return "bg-slate-400"
}

type Detail = Awaited<ReturnType<typeof getTicketDetail>>

const CLOCK_LABEL = {
  response: "Response",
  resolution: "Resolution",
  ola_response: "Group response (OLA)",
  ola_resolution: "Group resolution (OLA)",
} as const

/** A status change: a button, or a button that opens a dialog when the change needs details. */
function TransitionButton({ tr, ticketId, number, version, holdMax, isProblem, rootCause, workaround }: {
  tr: Transition; ticketId: string; number: string; version: number; holdMax: number; isProblem: boolean; rootCause: string | null; workaround: string | null
}) {
  const action = transitionAction.bind(null, ticketId, number)
  const req = new Set(tr.requires ?? [])
  const variant = tr.tone === "primary" ? "default" : tr.tone === "danger" ? "destructive" : "outline"
  // in the header a destructive step is a quiet button; its dialog has the red one
  const trigger = tr.tone === "danger" ? ({ variant: "outline", className: "text-destructive hover:text-destructive" } as const) : ({ variant } as const)
  const label = tr.action === "cancel" ? "Cancel ticket" : tr.label
  const hidden = (
    <>
      <input type="hidden" name="action" value={tr.action} />
      <input type="hidden" name="version" value={version} />
    </>
  )
  const needsForm = req.has("hold") || req.has("resolution") || req.has("comment") || req.has("workaround") || req.has("root_cause") || req.has("outcome")
  if (!needsForm) {
    return (
      <ActionForm action={action}>
        {hidden}
        <SubmitButton size="sm" {...trigger}>{label}</SubmitButton>
      </ActionForm>
    )
  }
  const hours = [4, 8, 24, 48, 72, 168, 336, 720].filter((h) => h <= holdMax)
  const id = (field: string) => `${tr.action}-${field}`
  return (
    <FormDialog trigger={<Button size="sm" {...trigger}>{label}</Button>} title={label} description={`${number} moves to “${STATUS_LABELS[tr.to]}”.`}>
      <ActionForm action={action} className="space-y-5">
        {hidden}
        {req.has("hold") && (
          <>
            <FormField label="Reason" htmlFor={id("reason")} required>
              <FormSelect id={id("reason")} name="holdReason" required defaultValue="">
                <option value="" disabled>Why is it on hold?</option>
                <option>Awaiting requester</option>
                <option>Awaiting vendor</option>
                <option>Awaiting parts</option>
                <option>Awaiting change</option>
                <option>Scheduled for later</option>
              </FormSelect>
            </FormField>
            <FormField label="How long" htmlFor={id("hours")} hint="It resumes by itself when this time is up.">
              <FormSelect id={id("hours")} name="holdHours" defaultValue={String(Math.min(24, holdMax))}>
                {hours.map((h) => (
                  <option key={h} value={h}>{h < 48 ? `${h} hours` : `${h / 24} days`}</option>
                ))}
              </FormSelect>
            </FormField>
          </>
        )}
        {req.has("resolution") && !isProblem && (
          <>
            <FormField label="Resolution code" htmlFor={id("code")} required>
              <FormSelect id={id("code")} name="resolutionCode" required defaultValue="">
                <option value="" disabled>Choose a code</option>
                {RESOLUTION_CODES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </FormSelect>
            </FormField>
            <FormField label="What fixed it?" htmlFor={id("notes")} hint="The requester sees this." required>
              <Textarea id={id("notes")} name="resolutionNotes" rows={3} required className="min-h-24" />
            </FormField>
          </>
        )}
        {(req.has("root_cause") || (req.has("resolution") && isProblem)) && (
          <FormField label="Root cause" htmlFor={id("cause")} required>
            <Textarea id={id("cause")} name="rootCause" rows={3} required defaultValue={rootCause ?? ""} className="min-h-24" />
          </FormField>
        )}
        {req.has("workaround") && (
          <FormField label="Workaround" htmlFor={id("workaround")} required>
            <Textarea id={id("workaround")} name="workaround" rows={3} required defaultValue={workaround ?? ""} className="min-h-24" />
          </FormField>
        )}
        {req.has("outcome") && (
          <FormField label="Outcome" htmlFor={id("outcome")} required>
            <FormSelect id={id("outcome")} name="outcome" required defaultValue="">
              <option value="" disabled>Choose an outcome</option>
              {CHANGE_OUTCOMES.map((o) => (
                <option key={o} value={o}>{humanize(o)}</option>
              ))}
            </FormSelect>
          </FormField>
        )}
        {req.has("comment") && (
          <FormField label="Reason" htmlFor={id("comment")} required>
            <Textarea id={id("comment")} name="comment" rows={2} required className="min-h-20" />
          </FormField>
        )}
        <div className="flex justify-end">
          <SubmitButton variant={variant}>{label}</SubmitButton>
        </div>
      </ActionForm>
    </FormDialog>
  )
}

function Person({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center justify-end gap-2">
      <Avatar className="size-7">
        <AvatarFallback className="bg-brand-500 text-[11px] font-semibold text-white">{initials(name)}</AvatarFallback>
      </Avatar>
      <span className="truncate">{name}</span>
    </span>
  )
}

/** Chat bubbles: the reader's own messages on the right, internal notes in amber. */
function Messages({ d, me, timeZone }: { d: Detail; me: string; timeZone: string }) {
  if (d.comments.length === 0) {
    return (
      <EmptyState icon={MessageSquare} title="No messages yet">
        Replies and updates appear here.
      </EmptyState>
    )
  }
  let lastDay = ""
  return (
    <ol className="flex flex-col gap-4">
      {d.comments.map((c) => {
        const mine = c.author_id === me
        const name = c.author_name ?? c.author_label ?? "System"
        const day = formatDate(c.created_at, timeZone)
        const newDay = day !== lastDay
        lastDay = day
        return (
          <li key={c.id} className="flex flex-col gap-4">
            {newDay && (
              <div className="flex items-center gap-3">
                <span className="h-px flex-1 bg-border" />
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">{day}</span>
                <span className="h-px flex-1 bg-border" />
              </div>
            )}
            <div className={cn("flex items-end gap-2.5", mine && "flex-row-reverse")}>
              <Avatar>
                <AvatarFallback className={cn("text-xs font-semibold", mine ? "bg-brand-500 text-white" : "bg-sky-500 text-white")}>{initials(name)}</AvatarFallback>
              </Avatar>
              <div className={cn("flex max-w-[85%] min-w-0 flex-col sm:max-w-[75%]", mine ? "items-end" : "items-start")}>
                <div className="mb-1 flex flex-wrap items-center gap-1.5 px-1 text-[11px] text-muted-foreground">
                  <span className="font-semibold">{mine ? "You" : name}</span>
                  {c.is_internal && <ToneBadge tone="amber" className="px-1.5 py-0 text-[10px]">Internal note</ToneBadge>}
                  {c.source === "email" && <ToneBadge className="px-1.5 py-0 text-[10px]">Email</ToneBadge>}
                  {c.source === "migration" && <ToneBadge className="px-1.5 py-0 text-[10px]">Imported</ToneBadge>}
                </div>
                <div
                  className={cn(
                    "prose-plain max-w-full rounded-2xl px-4 py-2.5",
                    mine ? "rounded-br-md" : "rounded-bl-md",
                    c.is_internal
                      ? "border border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100"
                      : mine
                        ? "bg-brand-500 text-white"
                        : "bg-muted"
                  )}
                >
                  {c.body}
                </div>
                <span className="mt-1 px-1 text-[11px] text-muted-foreground">
                  <When value={c.created_at} timeZone={timeZone} />
                </span>
              </div>
            </div>
          </li>
        )
      })}
    </ol>
  )
}

function Composer({ d, id, number }: { d: Detail; id: string; number: string }) {
  const { access } = d
  return (
    <ActionForm action={commentAction.bind(null, id, number)} resetOnSuccess className="w-full space-y-3">
      <Textarea
        name="body"
        rows={3}
        required
        className="min-h-20"
        aria-label="Message"
        placeholder={access.canCommentPublic ? "Write a reply…" : "Write an internal note…"}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-wrap items-center gap-4">
          <Input type="file" name="files" multiple className="h-9 w-64 max-w-full" aria-label="Attach files" />
          {access.canCommentInternal && access.canCommentPublic && (
            <Label className="font-normal">
              <Checkbox name="internal" /> Internal note (IT team only)
            </Label>
          )}
          {!access.canCommentPublic && <input type="hidden" name="internal" value="on" />}
        </div>
        <SubmitButton size="sm">
          <Send /> Send
        </SubmitButton>
      </div>
    </ActionForm>
  )
}

function SlaClock({ c, timeZone }: { c: Detail["clocks"][number]; timeZone: string }) {
  const running = c.status === "active" && !c.breached
  const start = new Date(c.started_at).getTime()
  const due = new Date(c.due_at).getTime()
  const used = running ? Math.min(100, Math.max(0, ((Date.now() - start) / Math.max(1, due - start)) * 100)) : null
  const tone = c.breached ? "red" : c.status === "met" ? "green" : c.status === "paused" ? "purple" : used !== null && used >= 75 ? "amber" : "sky"
  return (
    <li className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">
          {CLOCK_LABEL[c.kind]}
          {c.group_name ? ` · ${c.group_name}` : ""}
        </span>
        <ToneBadge tone={tone}>{c.breached ? "Breached" : running ? <When value={c.due_at} timeZone={timeZone} /> : humanize(c.status)}</ToneBadge>
      </div>
      <p className="text-xs text-muted-foreground">
        Target {formatMinutes(c.target_minutes)}
        {c.business_hours ? " (business hours)" : ""} · due {formatDateTime(c.due_at, timeZone)}
      </p>
      {used !== null && (
        <Progress
          value={used}
          aria-label={`${CLOCK_LABEL[c.kind]} time used`}
          className={cn("h-1.5 bg-muted", used >= 75 && "[&_[data-slot=progress-indicator]]:bg-amber-500")}
        />
      )}
    </li>
  )
}

function activityDetail(action: string, det: Record<string, unknown>): string {
  if (action === "status") return `${STATUS_LABELS[det.from as Status] ?? det.from} → ${STATUS_LABELS[det.to as Status] ?? det.to}${det.comment ? ` · ${det.comment}` : ""}`
  if (action === "updated" && det.changes) return Object.keys(det.changes as object).join(", ")
  if (action === "linked") return `${det.to} (${det.type})`
  if (action === "ci_linked") return String(det.ci ?? "")
  if (action.startsWith("sla_")) return String(det.kind ?? "")
  if (action.startsWith("task_")) return String(det.title ?? "")
  if (action === "assigned" && det.note) return String(det.note)
  return ""
}

function RemoveButton({ label }: { label: string }) {
  return (
    <SubmitButton variant="ghost" size="icon-sm" className="size-7 text-muted-foreground hover:text-destructive" aria-label={label}>
      <X />
    </SubmitButton>
  )
}

export default async function TicketPage({ params }: { params: Promise<{ number: string }> }) {
  const actor = await requireActor()
  const { number } = await params
  const mayAssign = can(actor, "ticket.work") || can(actor, "ticket.assign")
  let d: Detail
  let options: Awaited<ReturnType<typeof assignmentOptions>>
  try {
    ;[d, options] = await Promise.all([
      getTicketDetail(actor, decodeURIComponent(number)),
      mayAssign ? assignmentOptions(actor.tenantId) : { people: [], groups: [] },
    ])
  } catch (e) {
    if (e instanceof AppError && e.status === 404) notFound()
    throw e
  }
  const { ticket: t, access, config } = d
  const tz = actor.tenant.timezone
  const id = t.id
  const num = t.number
  const requester = t.requester_full_name ?? t.requester_name ?? "Unknown"
  const listed = t.ticket_type === "problem" || t.ticket_type === "change"
  const breached = d.clocks.some((c) => c.breached)
  const customValues = config.customFields.filter((f) => t.custom?.[f.key] !== undefined)
  const show = (v: unknown) => (Array.isArray(v) ? v.join(", ") : v === true ? "Yes" : v === false ? "No" : String(v))
  const plain = (key: string, value: string | null) => <span key={key} className="prose-plain">{value ?? "—"}</span>

  return (
    <>
      <PageHeader
        variant="hero"
        back={{ href: listed ? `/tickets?type=${t.ticket_type}` : "/tickets", label: listed ? `${TICKET_TYPE_LABELS[t.ticket_type]}s` : "Tickets" }}
        crumb={num}
        eyebrow={num}
        eyebrowIcon={Ticket}
        title={t.subject}
        meta={[
          { label: STATUS_LABELS[t.status as Status] ?? humanize(t.status), dot: statusDot(t.status) },
          { label: PRIORITY_LABELS[t.priority as Priority] ?? t.priority, dot: priorityDot(t.priority) },
          ...(t.category ? [{ label: `${t.category}${t.sub_category ? ` / ${t.sub_category}` : ""}`, dot: "bg-sky-400" }] : []),
          { label: <>Requested by <span className="font-medium text-foreground">{requester}</span></> },
          { label: <>Created <When value={t.created_at} timeZone={tz} /> via {t.source}</>, dot: "bg-slate-400" },
        ]}
        actions={
          <div className="flex max-w-xl flex-wrap items-start gap-2 sm:justify-end">
            {access.canAcquire && (
              <ActionForm action={acquireAction.bind(null, id, num)}>
                <SubmitButton size="sm">
                  <UserCheck /> Pick up
                </SubmitButton>
              </ActionForm>
            )}
            {access.transitions.map((tr) => (
              <TransitionButton
                key={tr.action}
                tr={tr}
                ticketId={id}
                number={num}
                version={t.version}
                holdMax={config.settings.hold_max_hours}
                isProblem={t.ticket_type === "problem"}
                rootCause={t.root_cause}
                workaround={t.workaround}
              />
            ))}
            {access.canAssign && (
              <FormDialog
                trigger={
                  <Button size="sm" variant="outline">
                    <UserPlus /> {t.assignee_id ? "Transfer" : "Assign"}
                  </Button>
                }
                title={t.assignee_id ? `Transfer ${num}` : `Assign ${num}`}
                description="Choose a group, a person, or both. The new assignee is notified."
              >
                <ActionForm action={assignAction.bind(null, id, num)} className="space-y-5">
                  <FormField label="Group" htmlFor="assign-group">
                    <FormSelect id="assign-group" name="groupId" defaultValue={t.assignment_group_id ?? ""}>
                      <option value="">No group</option>
                      {options.groups.map((g) => (
                        <option key={g.id} value={g.id}>{g.name}</option>
                      ))}
                    </FormSelect>
                  </FormField>
                  <FormField label="Person" htmlFor="assign-person">
                    <FormSelect id="assign-person" name="assigneeId" defaultValue={t.assignee_id ?? ""}>
                      <option value="">Nobody</option>
                      {options.people.map((p) => (
                        <option key={p.id} value={p.id}>{p.full_name || p.email}</option>
                      ))}
                    </FormSelect>
                  </FormField>
                  <FormField label="Note for the new assignee" htmlFor="assign-note">
                    <Textarea id="assign-note" name="note" placeholder="Why it is being transferred (optional)" className="min-h-20" />
                  </FormField>
                  <div className="flex justify-end">
                    <SubmitButton>Save assignment</SubmitButton>
                  </div>
                </ActionForm>
              </FormDialog>
            )}
          </div>
        }
      >
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <TypeBadge type={t.ticket_type} />
          {breached && <ToneBadge tone="red">SLA breached</ToneBadge>}
          {t.known_error && <ToneBadge tone="purple">Known error</ToneBadge>}
          {t.change_type && <ToneBadge tone="blue">{CHANGE_TYPE_LABELS[t.change_type as ChangeType]}</ToneBadge>}
          {!t.assignee_id && <ToneBadge tone="amber">Unassigned</ToneBadge>}
          {t.status === "on_hold" && t.hold_until && (
            <ToneBadge tone="purple">
              {t.hold_reason ? `${t.hold_reason} · ` : ""}resumes {formatDateTime(t.hold_until, tz)}
            </ToneBadge>
          )}
        </div>
      </PageHeader>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-8">
          <SectionCard icon={FileText} tone="violet" title="Description">
            {t.description ? <div className="prose-plain">{t.description}</div> : <p className="text-sm text-muted-foreground">No description.</p>}
            {Object.keys(t.form_data ?? {}).length > 0 && (
              <div className="mt-5 border-t pt-5">
                <h3 className="mb-4 text-sm font-semibold">{t.catalog_item_name ?? "Request details"}</h3>
                <KeyValues
                  stacked
                  items={Object.entries(t.form_data).map(([k, v]) => [(t.catalog_form_fields ?? []).find((f) => f.key === k)?.label ?? humanize(k), show(v)])}
                />
              </div>
            )}
            {customValues.length > 0 && (
              <div className="mt-5 border-t pt-5">
                <KeyValues stacked items={customValues.map((f) => [f.label, show(t.custom[f.key])])} />
              </div>
            )}
          </SectionCard>

          {(t.resolution_notes || t.close_comment) && (
            <SectionCard icon={CheckCircle2} tone="green" title="Resolution">
              <KeyValues
                stacked
                items={[
                  ["Code", t.resolution_code],
                  ["Notes", plain("notes", t.resolution_notes)],
                  ["Resolved", t.resolved_at ? formatDateTime(t.resolved_at, tz) : null],
                  ...(t.close_comment ? ([["Closing note", t.close_comment]] as [string, string][]) : []),
                ]}
              />
            </SectionCard>
          )}

          {t.ticket_type === "problem" && (
            <SectionCard icon={Stethoscope} tone="amber" title="Problem analysis">
              <KeyValues stacked items={[["Workaround", plain("workaround", t.workaround)], ["Root cause", plain("cause", t.root_cause)]]} />
            </SectionCard>
          )}

          {t.ticket_type === "change" && (
            <SectionCard icon={Wrench} tone="amber" title="Change plan">
              <div className="grid gap-5 md:grid-cols-2">
                <KeyValues
                  stacked
                  items={[
                    ["Planned", t.planned_start ? `${formatDateTime(t.planned_start, tz)} → ${formatDateTime(t.planned_end, tz)}` : "Not scheduled"],
                    ["Actual", t.actual_start ? `${formatDateTime(t.actual_start, tz)} → ${t.actual_end ? formatDateTime(t.actual_end, tz) : "in progress"}` : null],
                    ["Reason", plain("reason", t.justification)],
                    ["Implementation", plain("implementation", t.implementation_plan)],
                  ]}
                />
                <KeyValues
                  stacked
                  items={[
                    ["Risk", t.risk ? humanize(t.risk) : null],
                    ["Approval board", t.cab_group_name ?? "Default CAB"],
                    ["Outcome", t.change_outcome ? humanize(t.change_outcome) : null],
                    ["Back-out", plain("backout", t.backout_plan)],
                    ["Testing", plain("testing", t.test_plan)],
                  ]}
                />
              </div>
            </SectionCard>
          )}

          <SectionCard
            icon={MessageSquare}
            title="Conversation"
            description={`${requester}${t.assignee_name ? ` and ${t.assignee_name}` : ""}`}
            actions={
              <ToneBadge tone="brand">
                <MessageSquare aria-hidden /> {d.comments.length}
              </ToneBadge>
            }
            footer={access.canCommentPublic || access.canCommentInternal ? <Composer d={d} id={id} number={num} /> : undefined}
          >
            <Messages d={d} me={actor.id} timeZone={tz} />
          </SectionCard>

          <SectionCard icon={Link2} tone="sky" title="Linked records">
            {d.links.length === 0 ? (
              <p className="text-sm text-muted-foreground">No linked records.</p>
            ) : (
              <ul className="divide-y rounded-xl border">
                {d.links.map((l) => (
                  <li key={l.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs text-muted-foreground">
                        {l.direction === "out" ? LINK_TYPE_LABELS[l.link_type as keyof typeof LINK_TYPE_LABELS] : `Linked from (${humanize(l.link_type)})`}
                      </span>
                      <span className="mt-1 flex min-w-0 items-center gap-2">
                        <RefPill href={`/tickets/${l.other_number}`}>{l.other_number}</RefPill>
                        <span className="truncate font-medium">{l.other_subject}</span>
                      </span>
                    </span>
                    <StatusBadge status={l.other_status} />
                    {access.canLink && (
                      <ActionForm action={unlinkAction.bind(null, id, num, l.id)}>
                        <RemoveButton label={`Remove the link to ${l.other_number}`} />
                      </ActionForm>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {access.canLink && (
              <ActionForm action={linkAction.bind(null, id, num)} resetOnSuccess className="mt-4 flex flex-wrap items-start gap-2">
                <FormSelect size="sm" name="linkType" className="w-44" defaultValue="related" aria-label="Link type">
                  {LINK_TYPES.map((lt) => (
                    <option key={lt} value={lt}>{LINK_TYPE_LABELS[lt]}</option>
                  ))}
                </FormSelect>
                <Input name="other" className="h-9 w-48" placeholder="e.g. PRB0001001" required aria-label="Ticket number" />
                <SubmitButton variant="outline" size="sm">
                  <Plus /> Link
                </SubmitButton>
              </ActionForm>
            )}
          </SectionCard>

          {(can(actor, "cmdb.view") || d.cis.length > 0) && (
            <SectionCard icon={Boxes} tone="green" title="Assets" description="Configuration items this ticket is about">
              {d.cis.length === 0 ? (
                <p className="text-sm text-muted-foreground">No assets linked.</p>
              ) : (
                <ul className="divide-y rounded-xl border">
                  {d.cis.map((c) => (
                    <li key={c.ci_id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <RefPill href={can(actor, "cmdb.view") ? `/cmdb/${c.ci_id}` : undefined}>{c.ci_code}</RefPill>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{c.name}</span>
                        <span className="block text-xs text-muted-foreground">
                          {c.class_name} · {humanize(c.role)}
                        </span>
                      </span>
                      {access.canLink && (
                        <ActionForm action={unlinkCiAction.bind(null, id, num, c.ci_id)}>
                          <RemoveButton label={`Remove ${c.ci_code}`} />
                        </ActionForm>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {access.canLink && can(actor, "cmdb.view") && (
                <ActionForm action={linkCiAction.bind(null, id, num)} resetOnSuccess className="mt-4 flex flex-wrap items-start gap-2">
                  <FormSelect size="sm" name="role" className="w-44" defaultValue={t.ticket_type === "change" ? "changed" : "affected"} aria-label="Role">
                    <option value="affected">Affected</option>
                    <option value="caused_by">Caused by</option>
                    <option value="changed">Changed</option>
                    <option value="related">Related</option>
                  </FormSelect>
                  <Input name="ciCode" className="h-9 w-48" placeholder="Asset code" required aria-label="Asset code" />
                  <SubmitButton variant="outline" size="sm">
                    <Plus /> Link
                  </SubmitButton>
                </ActionForm>
              )}
            </SectionCard>
          )}
        </div>

        <aside className="flex min-w-0 flex-col gap-6 xl:col-span-4">
          <SectionCard
            icon={FileText}
            title="Ticket details"
            description={<span className="font-mono text-xs">{num}</span>}
            actions={
              <>
                <ActionForm action={watchAction.bind(null, id, num, !t.is_watching)}>
                  <SubmitButton variant="ghost" size="icon-sm" title={t.is_watching ? "Stop watching" : "Watch"} aria-label={t.is_watching ? "Stop watching" : "Watch"}>
                    {t.is_watching ? <EyeOff /> : <Eye />}
                  </SubmitButton>
                </ActionForm>
                {access.canWork && (
                  <Button asChild variant="outline" size="sm">
                    <Link href={`/tickets/${num}/edit`}>
                      <Pencil /> Edit
                    </Link>
                  </Button>
                )}
              </>
            }
            footer={
              <div className="flex w-full items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  Version {t.version}
                  {t.legacy ? " · imported" : ""}
                </span>
                {access.canDelete && (
                  <ActionForm action={deleteTicketAction.bind(null, id)} confirm={`Delete ${num} permanently? This is recorded in the audit log.`}>
                    <SubmitButton variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground hover:text-destructive">
                      <Trash2 /> Delete
                    </SubmitButton>
                  </ActionForm>
                )}
              </div>
            }
          >
            <KeyValues
              items={[
                ["Status", <StatusBadge key="status" status={t.status} />],
                ["Type", <TypeBadge key="type" type={t.ticket_type} />],
                ["Priority", <PriorityBadge key="priority" priority={t.priority} />],
                ["Requester", <Person key="requester" name={requester} />],
                ...(access.isStaff && t.requester_email ? ([["Email", t.requester_email]] as [string, string][]) : []),
                ["Assignee", t.assignee_name ? <Person key="assignee" name={t.assignee_name} /> : <span key="none" className="font-normal text-muted-foreground">Not assigned yet</span>],
                ["Group", t.group_name],
                ["Impact", t.impact ? humanize(t.impact) : null],
                ["Urgency", t.urgency ? humanize(t.urgency) : null],
                ...(t.contact ? ([["Contact", t.contact]] as [string, string][]) : []),
                ...(t.location ? ([["Location", t.location]] as [string, string][]) : []),
                ...(t.organization_name ? ([["Organisation", t.organization_name]] as [string, string][]) : []),
                ["Created", formatDateTime(t.created_at, tz)],
                ["Updated", formatDateTime(t.updated_at, tz)],
              ]}
            />
          </SectionCard>

          {d.clocks.length > 0 && (
            <SectionCard icon={Gauge} tone="green" title="Service level">
              <ul className="flex flex-col gap-5">
                {d.clocks.map((c) => (
                  <SlaClock key={c.id} c={c} timeZone={tz} />
                ))}
              </ul>
            </SectionCard>
          )}

          {d.approvals.length > 0 && (
            <SectionCard
              icon={ShieldCheck}
              tone="amber"
              title="Approvals"
              actions={
                <Button asChild variant="outline" size="sm">
                  <Link href="/approvals">My approvals</Link>
                </Button>
              }
            >
              <ul className="flex flex-col gap-4">
                {d.approvals.map((a) => (
                  <li key={a.id} className="text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="min-w-0 font-medium">
                        Step {a.step}: {a.approver_name ?? a.group_name}
                      </span>
                      <ToneBadge dot tone={a.status === "approved" ? "green" : a.status === "rejected" ? "red" : "amber"}>{humanize(a.status)}</ToneBadge>
                    </div>
                    {a.decided_by_name && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {a.decided_by_name}, {formatDateTime(a.decided_at, tz)}
                        {a.comment ? `: ${a.comment}` : ""}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          {(d.tasks.length > 0 || (access.canWork && (t.ticket_type === "change" || t.ticket_type === "service_request"))) && (
            <SectionCard icon={ListChecks} tone="violet" title="Tasks" description={d.tasks.length ? `${d.tasks.filter((k) => k.status === "done").length} of ${d.tasks.length} done` : undefined}>
              {d.tasks.length > 0 && (
                <ul className="mb-4 flex flex-col gap-2">
                  {d.tasks.map((k) => {
                    const done = k.status === "done"
                    return (
                      <li key={k.id} className="flex items-center gap-2 text-sm">
                        <ActionForm action={taskStatusAction.bind(null, id, num, k.id, done ? "open" : "done")}>
                          <SubmitButton
                            variant={done ? "default" : "outline"}
                            size="icon-sm"
                            className="size-5 rounded-[4px] [&_svg]:size-3.5"
                            aria-label={done ? `Reopen: ${k.title}` : `Mark as done: ${k.title}`}
                          >
                            {done && <Check />}
                          </SubmitButton>
                        </ActionForm>
                        <span className={cn("min-w-0 flex-1", done && "text-muted-foreground line-through")}>{k.title}</span>
                        {k.assignee_name && <span className="text-xs text-muted-foreground">{k.assignee_name}</span>}
                      </li>
                    )
                  })}
                </ul>
              )}
              {access.canWork && (
                <ActionForm action={addTaskAction.bind(null, id, num)} resetOnSuccess className="flex flex-wrap gap-2">
                  <Input name="title" className="h-9 min-w-0 flex-1" placeholder="New task" required aria-label="New task" />
                  <SubmitButton variant="outline" size="sm">
                    <Plus /> Add
                  </SubmitButton>
                </ActionForm>
              )}
            </SectionCard>
          )}

          <SectionCard icon={Paperclip} tone="sky" title="Attachments" description={d.files.length ? `${d.files.length} file${d.files.length === 1 ? "" : "s"}` : undefined}>
            {d.files.length === 0 ? (
              <p className="text-sm text-muted-foreground">No files attached.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {d.files.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 rounded-lg border px-3 py-2 text-sm">
                    <FileText className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    {f.storage_key ? (
                      <a href={`/api/files/${f.id}`} className="min-w-0 flex-1 truncate">{f.file_name}</a>
                    ) : (
                      <span className="min-w-0 flex-1 truncate text-muted-foreground" title="The file content was not migrated from the old system">
                        {f.file_name} (not migrated)
                      </span>
                    )}
                    <span className="shrink-0 text-xs text-muted-foreground">{bytes(f.size_bytes)}</span>
                  </li>
                ))}
              </ul>
            )}
            {(access.canCommentPublic || access.canWork) && (
              <ActionForm action={uploadAction.bind(null, id, num)} resetOnSuccess className="mt-4 flex flex-wrap items-center gap-2">
                <Input type="file" name="files" multiple required className="h-9 min-w-0 flex-1" aria-label="Files to upload" />
                <SubmitButton variant="outline" size="sm">Upload</SubmitButton>
              </ActionForm>
            )}
          </SectionCard>

          {d.kb.length > 0 && (
            <SectionCard icon={BookOpen} title="Knowledge articles">
              <ul className="flex flex-col gap-2 text-sm">
                {d.kb.map((a) => (
                  <li key={a.id} className="flex min-w-0 items-center gap-2">
                    <RefPill href={`/kb/${a.id}`}>{a.number}</RefPill>
                    <span className="truncate">{a.title}</span>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          {access.isStaff && d.activity.length > 0 && (
            <SectionCard icon={History} tone="gray" title="Activity" description={`${d.activity.length} event${d.activity.length === 1 ? "" : "s"}`} bodyClassName="max-h-[32rem] overflow-y-auto">
              <ol className="flex flex-col">
                {d.activity.map((a, i) => {
                  const extra = activityDetail(a.action, (a.details ?? {}) as Record<string, unknown>)
                  return (
                    <li key={a.id} className="relative flex gap-3 pb-5 last:pb-0">
                      {i < d.activity.length - 1 && <span className="absolute top-3 bottom-0 left-[4.5px] w-px bg-border" aria-hidden />}
                      <span className={cn("relative mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ring-card", activityDot(a.action))} aria-hidden />
                      <div className="min-w-0 text-sm">
                        <p>
                          <span className="font-medium">{a.actor_name ?? "System"}</span> {ACTIVITY_LABEL[a.action] ?? humanize(a.action)}
                        </p>
                        {extra && <p className="text-xs break-words text-muted-foreground">{extra}</p>}
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          <When value={a.created_at} timeZone={tz} />
                        </p>
                      </div>
                    </li>
                  )
                })}
              </ol>
            </SectionCard>
          )}
        </aside>
      </div>
    </>
  )
}
