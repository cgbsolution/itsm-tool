import { Fragment, type ReactNode } from "react"
import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"

export type Crumb = { label: ReactNode; href?: string }

function Crumbs({ items }: { items: Crumb[] }) {
  return (
    <Breadcrumb className="mb-2">
      <BreadcrumbList className="text-xs sm:gap-1.5">
        {items.map((c, i) => {
          const last = i === items.length - 1
          return (
            <Fragment key={i}>
              <BreadcrumbItem>
                {last || !c.href ? (
                  <BreadcrumbPage className="text-foreground/80">{c.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={c.href}>{c.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {!last && <BreadcrumbSeparator />}
            </Fragment>
          )
        })}
      </BreadcrumbList>
    </Breadcrumb>
  )
}

/** Soft brand banner used by the dashboard and record pages. */
export function HeroPanel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section
      className={cn(
        "relative overflow-hidden rounded-2xl border border-brand-100 bg-gradient-to-br from-brand-50/80 via-white to-sky-50/70 p-5 sm:p-6",
        "dark:border-brand-500/20 dark:from-brand-500/10 dark:via-card dark:to-sky-500/10",
        className
      )}
    >
      <div className="pointer-events-none absolute -top-16 -right-16 h-48 w-48 rounded-full bg-brand-200/40 blur-3xl dark:bg-brand-500/10" />
      <div className="pointer-events-none absolute -bottom-20 -left-10 h-48 w-48 rounded-full bg-sky-200/40 blur-3xl dark:bg-sky-500/10" />
      <div className="relative">{children}</div>
    </section>
  )
}

/**
 * Title row of a page.
 *  - "simple": breadcrumbs, title, description and buttons
 *  - "hero": the same inside a banner, with an eyebrow pill and dot-separated facts
 * `back` is shorthand for a parent breadcrumb; `crumb` names this page when the title is not plain text.
 */
export function PageHeader({
  title,
  description,
  actions,
  back,
  crumb,
  breadcrumbs,
  variant = "simple",
  eyebrow,
  eyebrowIcon: EyebrowIcon,
  meta,
  children,
  className,
}: {
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
  back?: { href: string; label: string }
  crumb?: ReactNode
  breadcrumbs?: Crumb[]
  variant?: "simple" | "hero"
  eyebrow?: ReactNode
  eyebrowIcon?: LucideIcon
  meta?: { label: ReactNode; dot?: string }[]
  children?: ReactNode
  className?: string
}) {
  const crumbs = breadcrumbs ?? (back ? [{ label: back.label, href: back.href }, { label: crumb ?? title }] : [])

  if (variant === "hero") {
    return (
      <HeroPanel className={className}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            {crumbs.length > 0 && <Crumbs items={crumbs} />}
            {eyebrow && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-brand-600 uppercase shadow-sm ring-1 ring-brand-100 dark:bg-background/80 dark:text-brand-300 dark:ring-brand-500/20">
                {EyebrowIcon && <EyebrowIcon className="size-3" aria-hidden />}
                {eyebrow}
              </span>
            )}
            <h1 className="mt-2 text-xl font-bold tracking-tight break-words sm:text-2xl">{title}</h1>
            {description && <div className="mt-1 text-sm text-muted-foreground">{description}</div>}
            {meta && meta.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                {meta.map((m, i) => (
                  <span key={i} className="flex items-center gap-1.5">
                    <span className={cn("inline-block size-1.5 rounded-full", m.dot ?? "bg-brand-400")} />
                    {m.label}
                  </span>
                ))}
              </div>
            )}
            {children}
          </div>
          {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
      </HeroPanel>
    )
  }

  return (
    <div className={cn("flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        {crumbs.length > 0 && <Crumbs items={crumbs} />}
        <h1 className="text-2xl font-bold tracking-tight break-words">{title}</h1>
        {description && <div className="mt-1 text-sm text-muted-foreground">{description}</div>}
        {children}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
