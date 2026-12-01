import type { ReactNode } from "react"
import { Inbox, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import { IconChip, type ChipTone } from "@/components/common/stat-card"

/**
 * A titled card. `flush` removes the padding around the content, for tables and lists that run
 * edge to edge.
 */
export function SectionCard({
  title,
  description,
  icon,
  tone,
  actions,
  footer,
  flush,
  children,
  className,
  bodyClassName,
}: {
  title?: ReactNode
  description?: ReactNode
  icon?: LucideIcon
  tone?: ChipTone
  actions?: ReactNode
  footer?: ReactNode
  flush?: boolean
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <Card className={cn("min-w-0 gap-0 overflow-hidden py-0", className)}>
      {(title || actions) && (
        <CardHeader className="grid-rows-1 items-center gap-x-4 gap-y-0 border-b px-5 py-4 [.border-b]:pb-4">
          <div className="flex min-w-0 items-center gap-3">
            {icon && <IconChip icon={icon} tone={tone} />}
            <div className="min-w-0">
              {title && <CardTitle className="text-base leading-snug">{title}</CardTitle>}
              {description && <CardDescription className="mt-0.5">{description}</CardDescription>}
            </div>
          </div>
          {actions && <CardAction className="row-span-1 flex flex-wrap items-center justify-end gap-2 self-center">{actions}</CardAction>}
        </CardHeader>
      )}
      <CardContent className={cn(flush ? "p-0" : "p-5", bodyClassName)}>{children}</CardContent>
      {footer && <CardFooter className="flex-wrap gap-2 border-t px-5 py-3 [.border-t]:pt-3">{footer}</CardFooter>}
    </Card>
  )
}

/**
 * The frame of a list page: title and filters on top, then a Table, then counts and paging.
 * Rows come from the server, so it needs no client JavaScript.
 */
export function DataCard({
  title,
  description,
  toolbar,
  subHeader,
  footer,
  children,
  className,
}: {
  title?: ReactNode
  description?: ReactNode
  /** Filters, on the right of the title */
  toolbar?: ReactNode
  /** Tabs, between the toolbar and the table */
  subHeader?: ReactNode
  footer?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <Card className={cn("min-w-0 gap-0 overflow-hidden py-0", className)}>
      {(title || description || toolbar) && (
        <div className="flex flex-col gap-3 border-b px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
          {(title || description) && (
            <div className="min-w-0 shrink-0">
              {title && <h2 className="text-base font-semibold">{title}</h2>}
              {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
            </div>
          )}
          {toolbar && <div className="min-w-0 xl:ml-auto">{toolbar}</div>}
        </div>
      )}
      {subHeader && <div className="border-b px-5 py-3">{subHeader}</div>}
      {children}
      {footer}
    </Card>
  )
}

/** "Showing 1–25 of 312 tickets" with Previous / Next, for the bottom of a DataCard. */
export function TableFooterBar({
  page = 1,
  pageSize,
  total,
  href,
  entityName = "results",
}: {
  page?: number
  pageSize?: number
  total: number
  href?: (page: number) => string
  entityName?: string
}) {
  const size = pageSize ?? Math.max(total, 1)
  const pages = Math.max(1, Math.ceil(total / size))
  const first = total === 0 ? 0 : (page - 1) * size + 1
  const last = Math.min(page * size, total)
  const off = "pointer-events-none opacity-50"
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t px-5 py-3 sm:flex-row">
      <p className="text-sm text-muted-foreground">
        {total === 0 ? `No ${entityName}` : `Showing ${first}–${last} of ${total.toLocaleString("en-GB")} ${entityName}`}
      </p>
      {href && pages > 1 && (
        <Pagination className="mx-0 w-auto">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious href={href(Math.max(1, page - 1))} scroll={false} prefetch={false} aria-disabled={page <= 1} tabIndex={page <= 1 ? -1 : undefined} className={cn(page <= 1 && off)} />
            </PaginationItem>
            <PaginationItem>
              <span className="flex h-9 min-w-[72px] items-center justify-center rounded-md border bg-background px-3 text-sm font-medium tabular-nums">
                {page} / {pages}
              </span>
            </PaginationItem>
            <PaginationItem>
              <PaginationNext href={href(Math.min(pages, page + 1))} scroll={false} prefetch={false} aria-disabled={page >= pages} tabIndex={page >= pages ? -1 : undefined} className={cn(page >= pages && off)} />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
    </div>
  )
}

/** Centred icon, title and hint. `framed` draws its own card; leave it off inside another card. */
export function EmptyState({
  icon: Icon = Inbox,
  title,
  children,
  action,
  framed = false,
  className,
}: {
  icon?: LucideIcon
  title: string
  children?: ReactNode
  action?: ReactNode
  framed?: boolean
  className?: string
}) {
  const body = (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-6 py-12 text-center", className)}>
      <span className="flex size-12 items-center justify-center rounded-full bg-muted">
        <Icon className="size-6 text-muted-foreground" aria-hidden />
      </span>
      <p className="text-sm font-medium">{title}</p>
      {children && <div className="max-w-sm text-sm text-muted-foreground">{children}</div>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
  return framed ? <Card className="py-0">{body}</Card> : body
}

/** Label on the left, value on the right. `stacked` suits long values. */
export function KeyValues({ items, stacked }: { items: [ReactNode, ReactNode][]; stacked?: boolean }) {
  if (stacked) {
    return (
      <dl className="flex flex-col gap-4">
        {items.map(([k, v], i) => (
          <div key={i} className="min-w-0">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{k}</dt>
            <dd className="mt-1 text-sm break-words">{v ?? "—"}</dd>
          </div>
        ))}
      </dl>
    )
  }
  return (
    <dl className="flex flex-col gap-3">
      {items.map(([k, v], i) => (
        <div key={i} className="flex min-h-6 items-center justify-between gap-4">
          <dt className="shrink-0 text-xs font-medium tracking-wide text-muted-foreground uppercase">{k}</dt>
          <dd className="min-w-0 text-right text-sm font-medium break-words">{v ?? "—"}</dd>
        </div>
      ))}
    </dl>
  )
}
