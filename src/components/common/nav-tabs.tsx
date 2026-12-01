import type { ReactNode } from "react"
import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { cn } from "@/lib/utils"

export type NavTab = { href: string; label: ReactNode; active?: boolean; icon?: LucideIcon }

/** Looks like the shadcn Tabs, but each tab is a link, so every view has its own address. */
export function NavTabs({ items, className, label = "Sections" }: { items: NavTab[]; className?: string; label?: string }) {
  return (
    <nav aria-label={label} className={cn("no-scrollbar max-w-full overflow-x-auto", className)}>
      <div className="inline-flex min-h-10 items-center rounded-xl border bg-muted/60 p-1 text-muted-foreground">
        {items.map(({ href, label: text, active, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            scroll={false}
            // a link that only changes the query stays on this page, so there is no skeleton to preload
            prefetch={href.includes("?") ? false : undefined}
            data-slot="tabs-trigger"
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition-all outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
              active && "bg-card text-foreground shadow-sm ring-1 ring-border"
            )}
          >
            {Icon && <Icon className="size-4" aria-hidden />}
            {text}
          </Link>
        ))}
      </div>
    </nav>
  )
}
