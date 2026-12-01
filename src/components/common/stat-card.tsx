import type { ReactNode } from "react"
import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"

export type ChipTone = "brand" | "green" | "amber" | "red" | "violet" | "sky" | "orange" | "gray"

const CHIP: Record<ChipTone, string> = {
  brand: "bg-brand-50 text-brand-600 ring-brand-100 dark:bg-brand-500/15 dark:text-brand-300 dark:ring-brand-500/20",
  green: "bg-emerald-50 text-emerald-600 ring-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/20",
  amber: "bg-amber-50 text-amber-600 ring-amber-100 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/20",
  red: "bg-rose-50 text-rose-600 ring-rose-100 dark:bg-rose-500/15 dark:text-rose-300 dark:ring-rose-500/20",
  violet: "bg-violet-50 text-violet-600 ring-violet-100 dark:bg-violet-500/15 dark:text-violet-300 dark:ring-violet-500/20",
  sky: "bg-sky-50 text-sky-600 ring-sky-100 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/20",
  orange: "bg-orange-50 text-orange-600 ring-orange-100 dark:bg-orange-500/15 dark:text-orange-300 dark:ring-orange-500/20",
  gray: "bg-muted text-muted-foreground ring-border",
}

/** Rounded square with an icon, used beside card titles and in stat cards. */
export function IconChip({ icon: Icon, tone = "brand", className }: { icon: LucideIcon; tone?: ChipTone; className?: string }) {
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl ring-1", CHIP[tone], className)}>
      <Icon className="size-4" aria-hidden />
    </span>
  )
}

const FRAME = "flex h-full flex-col rounded-2xl border bg-card p-5 text-left text-card-foreground shadow-sm"

/** A number with an icon and a label. With `href`, the whole card is a link. */
export function StatCard({
  label,
  value,
  icon,
  tone = "brand",
  hint,
  href,
  className,
}: {
  label: string
  value: ReactNode
  icon?: LucideIcon
  tone?: ChipTone
  hint?: ReactNode
  href?: string
  className?: string
}) {
  const body = (
    <>
      <div className="flex items-center gap-2.5">
        {icon && <IconChip icon={icon} tone={tone} />}
        <p className="min-w-0 flex-1 text-sm leading-tight font-medium text-muted-foreground">{label}</p>
      </div>
      <p className="mt-4 text-3xl leading-none font-bold tracking-tight tabular-nums">
        {typeof value === "number" ? value.toLocaleString("en-GB") : value}
      </p>
      {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
    </>
  )
  if (!href) return <div className={cn(FRAME, className)}>{body}</div>
  return (
    <Link
      href={href}
      data-slot="stat-card"
      className={cn(
        FRAME,
        "transition-all duration-300 ease-out outline-none hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lg focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:hover:border-brand-500/40",
        className
      )}
    >
      {body}
    </Link>
  )
}

export function StatCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn("rounded-2xl border bg-card p-5 shadow-sm", className)}>
      <div className="flex items-center gap-2.5">
        <Skeleton className="size-9 rounded-xl" />
        <Skeleton className="h-4 w-24" />
      </div>
      <Skeleton className="mt-4 h-8 w-16" />
    </div>
  )
}
