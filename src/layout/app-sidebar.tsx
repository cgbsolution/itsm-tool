"use client"
import Link from "next/link"
import { usePathname, useSearchParams } from "next/navigation"
import {
  BarChart3, BookOpen, Boxes, Bug, Building, CalendarRange, CheckSquare, GitPullRequest, Inbox, LayoutDashboard, Monitor, MoreVertical, Plus,
  Rocket, ScrollText, Settings, ShieldCheck, ShoppingBag, Ticket, type LucideIcon,
} from "lucide-react"
import { cn, initials } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { AccountMenuContent, type AccountUser } from "@/layout/account-menu"
import { useSidebar } from "@/layout/sidebar-context"

const ICONS = {
  dashboard: LayoutDashboard, tickets: Ticket, inbox: Inbox, problem: Bug, change: GitPullRequest, calendar: CalendarRange,
  approvals: CheckSquare, catalog: ShoppingBag, kb: BookOpen, cmdb: Boxes, devices: Monitor, patches: ShieldCheck,
  deploy: Rocket, reports: BarChart3, audit: ScrollText, admin: Settings,
} satisfies Record<string, LucideIcon>

export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; badge?: number }
export type NavSection = { title: string; items: NavItem[] }

/** Exactly one item is active: the one whose path and query match the address most closely. */
function activeHref(items: NavItem[], pathname: string, search: URLSearchParams): string | null {
  let best: { href: string; score: number } | null = null
  for (const { href } of items) {
    const [path, query] = href.split("?")
    const matches = path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`)
    if (!matches) continue
    const wanted = [...new URLSearchParams(query)]
    if (wanted.some(([k, v]) => search.get(k) !== v)) continue
    const score = path.length * 10 + wanted.length
    if (!best || score > best.score) best = { href, score }
  }
  return best?.href ?? null
}

export function AppSidebar({
  sections,
  brand,
  user,
  canCreate,
  signOut,
}: {
  sections: NavSection[]
  brand: string
  user: AccountUser
  canCreate: boolean
  signOut: () => Promise<void>
}) {
  const { expanded, hovered, mobileOpen, setHovered, setMobileOpen } = useSidebar()
  const pathname = usePathname()
  const search = useSearchParams()
  const open = expanded || hovered || mobileOpen
  const active = activeHref(sections.flatMap((s) => s.items), pathname, search)
  // links that change only the query (All tickets -> My work) do not change the path
  const close = () => setMobileOpen(false)

  return (
    <aside
      onMouseEnter={() => !expanded && setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        "fixed top-0 left-0 z-50 flex h-dvh flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width,transform] duration-200 ease-out",
        open ? "w-[260px]" : "w-[84px]",
        mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}
    >
      <div className={cn("flex min-h-[72px] shrink-0 items-center px-5 py-4", !open && "justify-center")}>
        <Link href="/" onClick={close} data-slot="brand" className="flex min-w-0 items-center gap-3" aria-label={`${brand}: dashboard`}>
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-base font-bold text-white shadow-sm">
            {brand.charAt(0).toUpperCase()}
          </span>
          {open && <span className="truncate text-base font-bold tracking-tight text-foreground">{brand}</span>}
        </Link>
      </div>

      <nav aria-label="Main" className="no-scrollbar flex-1 overflow-y-auto px-3 pt-2 pb-4">
        {sections.map((section) => (
          <div key={section.title} className="mb-5 last:mb-0">
            <p className={cn("mb-2 px-2 text-[10px] font-bold tracking-[0.15em] text-muted-foreground uppercase", !open && "text-center")}>
              {open ? section.title : "•••"}
            </p>
            <ul className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const Icon = ICONS[item.icon]
                const isActive = item.href === active
                const link = (
                  <Link
                    href={item.href}
                    onClick={close}
                    data-slot="nav-item"
                    aria-current={isActive ? "page" : undefined}
                    aria-label={open ? undefined : item.label}
                    className={cn(
                      "group relative flex items-center rounded-xl transition-colors duration-150 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
                      open ? "gap-3 px-3 py-1.5" : "mx-auto size-10 justify-center",
                      isActive
                        ? "bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"
                        : "hover:bg-accent hover:text-foreground"
                    )}
                  >
                    {isActive && open && <span aria-hidden className="absolute top-1/2 left-0 h-5 w-1 -translate-y-1/2 rounded-r-full bg-brand-500" />}
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-150",
                        isActive ? "bg-brand-500 text-white shadow-sm" : "bg-muted text-muted-foreground group-hover:text-foreground"
                      )}
                    >
                      <Icon className="size-4" aria-hidden />
                    </span>
                    {open && <span className={cn("flex-1 truncate text-sm font-medium", isActive && "font-semibold")}>{item.label}</span>}
                    {!!item.badge && (
                      <span
                        className={cn(
                          "flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-bold text-white",
                          !open && "absolute -top-0.5 -right-0.5"
                        )}
                      >
                        {item.badge > 99 ? "99+" : item.badge}
                      </span>
                    )}
                  </Link>
                )
                return (
                  <li key={item.href}>
                    {open ? (
                      link
                    ) : (
                      <Tooltip>
                        <TooltipTrigger asChild>{link}</TooltipTrigger>
                        <TooltipContent side="right">{item.label}</TooltipContent>
                      </Tooltip>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      {canCreate && (
        <div className={cn("px-3 pb-3", !open && "flex justify-center")}>
          <Button asChild className={cn("group relative overflow-hidden rounded-xl", open ? "h-10 w-full justify-start gap-2 px-3 font-semibold" : "size-10 p-0")}>
            <Link href="/tickets/new" onClick={close} aria-label="New ticket">
              <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 group-hover:translate-x-full" />
              <Plus className="transition-transform duration-200 group-hover:rotate-90" aria-hidden />
              {open && "New ticket"}
            </Link>
          </Button>
        </div>
      )}

      <div className={cn("border-t border-sidebar-border p-3", !open && "flex justify-center")}>
        <DropdownMenu>
          {open ? (
            <div className="flex items-center gap-3 rounded-xl bg-muted/70 p-2.5">
              <UserAvatar name={user.name} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-foreground">{user.name}</p>
                <p className="truncate text-[11px] font-medium tracking-wider text-link uppercase">{user.role}</p>
                <p className="flex items-center gap-1 truncate text-[11px] text-muted-foreground" title={user.tenant}>
                  <Building className="size-3 shrink-0" aria-hidden />
                  <span className="truncate">{user.tenant}</span>
                </p>
              </div>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Account menu" className="text-muted-foreground">
                  <MoreVertical />
                </Button>
              </DropdownMenuTrigger>
            </div>
          ) : (
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-lg" aria-label="Account menu" className="rounded-full p-0">
                <UserAvatar name={user.name} />
              </Button>
            </DropdownMenuTrigger>
          )}
          <AccountMenuContent user={user} signOut={signOut} align="end" side={open ? "top" : "right"} />
        </DropdownMenu>
      </div>
    </aside>
  )
}

function UserAvatar({ name }: { name: string }) {
  return (
    <span className="relative shrink-0">
      <Avatar className="size-9">
        <AvatarFallback className="bg-brand-500 text-xs font-semibold text-white">{initials(name)}</AvatarFallback>
      </Avatar>
      <span className="absolute right-0 bottom-0 size-2.5 rounded-full bg-emerald-500 ring-2 ring-sidebar" aria-hidden />
    </span>
  )
}
