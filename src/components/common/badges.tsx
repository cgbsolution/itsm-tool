/** Status, priority, type and SLA pills. All are the shadcn Badge with a soft, ringed colour. */
import type { ComponentProps } from "react"
import Link from "next/link"
import { AlertTriangle } from "lucide-react"
import { cn } from "@/lib/utils"
import { formatDateTime, timeAgo } from "@/lib/format"
import { STATUS_LABELS, STATE_CATEGORY, type Status } from "@/lib/itsm/workflow"
import { PRIORITY_LABELS, TICKET_TYPE_LABELS, humanize, type Priority, type TicketType } from "@/lib/itsm/vocab"
import { Badge } from "@/components/ui/badge"

const TONES = {
  gray: { pill: "bg-muted text-foreground/80 ring-border", dot: "bg-slate-400" },
  brand: { pill: "bg-brand-50 text-brand-700 ring-brand-100 dark:bg-brand-500/15 dark:text-brand-300 dark:ring-brand-500/20", dot: "bg-brand-500" },
  blue: { pill: "bg-blue-50 text-blue-700 ring-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:ring-blue-500/20", dot: "bg-blue-500" },
  sky: { pill: "bg-sky-50 text-sky-700 ring-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/20", dot: "bg-sky-500" },
  green: { pill: "bg-emerald-50 text-emerald-700 ring-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/20", dot: "bg-emerald-500" },
  amber: { pill: "bg-amber-50 text-amber-700 ring-amber-100 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/20", dot: "bg-amber-500" },
  orange: { pill: "bg-orange-50 text-orange-700 ring-orange-100 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/20", dot: "bg-orange-500" },
  red: { pill: "bg-red-50 text-red-700 ring-red-100 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/20", dot: "bg-red-500" },
  purple: { pill: "bg-violet-50 text-violet-700 ring-violet-100 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/20", dot: "bg-violet-500" },
  slate: { pill: "bg-slate-800 text-white ring-slate-800 dark:bg-slate-200 dark:text-slate-900 dark:ring-slate-200", dot: "bg-slate-500" },
} as const
export type Tone = keyof typeof TONES

export function ToneBadge({ tone = "gray", dot = false, className, children, ...props }: Omit<ComponentProps<typeof Badge>, "variant"> & { tone?: Tone; dot?: boolean }) {
  const t = TONES[tone]
  return (
    <Badge variant="outline" className={cn("border-0 px-2.5 py-0.5 ring-1 ring-inset", t.pill, className)} {...props}>
      {dot && <span className={cn("size-1.5 rounded-full", t.dot)} />}
      {children}
    </Badge>
  )
}

function statusTone(status: string): Tone {
  const category = STATE_CATEGORY[status as Status]
  if (status === "new" || status === "draft") return "blue"
  if (status === "rejected" || status === "cancelled") return "red"
  if (status === "closed") return "gray"
  if (category === "paused") return "purple"
  if (category === "resolved") return "green"
  return "amber"
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <ToneBadge tone={statusTone(status)} dot>
      {STATUS_LABELS[status as Status] ?? humanize(status)}
    </ToneBadge>
  )
}

/** Dot colour for a status in a hero header's facts. */
export function statusDot(status: string): string {
  return TONES[statusTone(status)].dot
}

const PRIORITY_TONE: Record<string, Tone> = { critical: "red", high: "orange", medium: "amber", low: "gray" }

export function PriorityBadge({ priority }: { priority: string }) {
  return <ToneBadge tone={PRIORITY_TONE[priority] ?? "gray"}>{PRIORITY_LABELS[priority as Priority] ?? priority}</ToneBadge>
}

export function priorityDot(priority: string): string {
  return TONES[PRIORITY_TONE[priority] ?? "gray"].dot
}

const TYPE_TONE: Record<string, Tone> = { incident: "red", service_request: "sky", problem: "purple", change: "brand" }

export function TypeBadge({ type }: { type: string }) {
  return <ToneBadge tone={TYPE_TONE[type] ?? "gray"}>{TICKET_TYPE_LABELS[type as TicketType] ?? type}</ToneBadge>
}

export function SlaBadge({ due, breached, active, timeZone }: { due: Date | string | null; breached: boolean; active: boolean; timeZone: string }) {
  const title = due ? `Due ${formatDateTime(due, timeZone)}` : undefined
  if (breached) {
    return (
      <ToneBadge tone="red" title={title}>
        <AlertTriangle aria-hidden /> Breached
      </ToneBadge>
    )
  }
  if (!due || !active) return <span className="text-xs text-muted-foreground">—</span>
  const ms = new Date(due).getTime() - Date.now()
  return (
    <ToneBadge tone={ms < 0 ? "red" : ms < 2 * 3600_000 ? "amber" : "gray"} title={title}>
      {ms < 0 ? "Overdue" : `Due ${timeAgo(due)}`}
    </ToneBadge>
  )
}

/** Monospace pill for a record number; a link when `href` is given. */
export function RefPill({ href, children, className }: { href?: string; children: React.ReactNode; className?: string }) {
  const classes = cn(
    "inline-flex items-center rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-medium whitespace-nowrap text-foreground/80 ring-1 ring-border ring-inset",
    href && "transition-colors hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200 dark:hover:bg-brand-500/15 dark:hover:text-brand-300",
    className
  )
  return href ? (
    // prefetch off: a list has dozens of these, and each prefetch is a server request
    <Link href={href} prefetch={false} data-slot="ref" className={classes}>
      {children}
    </Link>
  ) : (
    <span className={classes}>{children}</span>
  )
}
