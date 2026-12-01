import type { ReactNode } from "react"
import Link from "next/link"
import { ArrowUpRight, type LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { IconChip, type ChipTone } from "@/components/common/stat-card"

/** A card that opens a page: settings sections, catalog items, quick actions. */
export function LinkCard({
  href,
  title,
  description,
  icon,
  tone,
  children,
  className,
}: {
  href: string
  title: ReactNode
  description?: ReactNode
  icon?: LucideIcon
  tone?: ChipTone
  children?: ReactNode
  className?: string
}) {
  return (
    <Link
      href={href}
      data-slot="link-card"
      className={cn(
        "group flex h-full items-start gap-3 rounded-2xl border bg-card p-5 text-card-foreground shadow-sm transition-all duration-300 ease-out outline-none hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:hover:border-brand-500/40",
        className
      )}
    >
      {icon && <IconChip icon={icon} tone={tone} />}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        {description && <span className="mt-1 line-clamp-3 block text-sm text-muted-foreground">{description}</span>}
        {children}
      </span>
      <ArrowUpRight className="size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
    </Link>
  )
}

/** Small heading above a group of cards. */
export function GroupHeading({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <h2 id={id} className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
    </h2>
  )
}

/** A short explanation above a page's content. */
export function Note({ tone = "info", children }: { tone?: "info" | "warning"; children: ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-lg border px-4 py-3 text-sm",
        tone === "warning"
          ? "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
          : "bg-muted/50 text-muted-foreground"
      )}
    >
      {children}
    </div>
  )
}
