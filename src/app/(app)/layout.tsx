import { Suspense, type ReactNode } from "react"
import { cookies } from "next/headers"
import { requireActor, can, type Actor } from "@/lib/auth/session"
import { q1 } from "@/lib/db"
import { licenseStatus } from "@/lib/license"
import { log } from "@/lib/log"
import { FlashFromUrl } from "@/components/client"
import { ToneBadge } from "@/components/common"
import { AppHeader } from "@/layout/app-header"
import { AppSidebar, type NavItem, type NavSection } from "@/layout/app-sidebar"
import { UserMenu } from "@/layout/account-menu"
import { NotificationMenu } from "@/layout/notification-menu"
import { SidebarInset, SidebarProvider } from "@/layout/sidebar-context"
import { SIDEBAR_COOKIE } from "@/layout/sidebar-cookie"
import { logoutAction } from "../(auth)/actions"

/** The two counts in the sidebar and header. Never takes a page down: without them, it shows none. */
async function loadCounts(actor: Actor): Promise<{ unread: number; approvals: number }> {
  try {
    return (await q1<{ unread: number; approvals: number }>(
      `select
         (select count(*) from notifications where user_id = $1 and not is_read) as unread,
         (select count(*) from approvals a join tickets t on t.id = a.ticket_id
           where a.tenant_id = $2 and a.status = 'pending' and (a.approver_id = $1 or a.group_id = any($3::uuid[]))
             and coalesce(t.created_by, '00000000-0000-0000-0000-000000000000') <> $1) as approvals`,
      [actor.id, actor.tenantId, actor.groupIds]
    ))!
  } catch (err) {
    log.error("layout.counts_failed", { err })
    return { unread: 0, approvals: 0 }
  }
}

function navigation(actor: Actor, approvals: number): NavSection[] {
  const sections: { title: string; items: (NavItem | false)[] }[] = [
    {
      title: "Menu",
      items: [
        { href: "/", label: "Dashboard", icon: "dashboard" },
        { href: "/tickets", label: can(actor, "ticket.view_all") ? "All tickets" : "My tickets", icon: "tickets" },
        can(actor, "ticket.work") && { href: "/tickets?assignee=me", label: "My work", icon: "inbox" },
        { href: "/approvals", label: "Approvals", icon: "approvals", badge: approvals },
      ],
    },
    {
      title: "Service management",
      items: [
        can(actor, "problem.manage") && { href: "/tickets?type=problem", label: "Problems", icon: "problem" },
        can(actor, "change.manage") && { href: "/tickets?type=change", label: "Changes", icon: "change" },
        can(actor, "change.manage") && { href: "/changes/calendar", label: "Change calendar", icon: "calendar" },
        { href: "/catalog", label: "Service catalog", icon: "catalog" },
        { href: "/kb", label: "Knowledge base", icon: "kb" },
      ],
    },
    {
      title: "Assets & endpoints",
      items: [
        can(actor, "cmdb.view") && { href: "/cmdb", label: "Assets (CMDB)", icon: "cmdb" },
        can(actor, "endpoint.view") && { href: "/endpoints", label: "Devices", icon: "devices" },
        can(actor, "endpoint.view") && { href: "/patches", label: "Patches", icon: "patches" },
        can(actor, "endpoint.view") && { href: "/patches/deployments", label: "Deployments", icon: "deploy" },
      ],
    },
    {
      title: "Insights",
      items: [
        can(actor, "report.view") && { href: "/reports", label: "Reports", icon: "reports" },
        can(actor, "audit.view") && { href: "/reports/audit", label: "Audit log", icon: "audit" },
        [...actor.permissions].some((p) => p.startsWith("admin.")) && { href: "/admin", label: "Administration", icon: "admin" },
      ],
    },
  ]
  return sections
    .map((s) => ({ title: s.title, items: s.items.filter((i): i is NavItem => i !== false) }))
    .filter((s) => s.items.length > 0)
}

export default async function AppLayout({ children }: { children: ReactNode }) {
  const actor = await requireActor()
  const [counts, license, cookieStore] = await Promise.all([loadCounts(actor), licenseStatus(), cookies()])
  const user = { name: actor.name, email: actor.email, role: actor.roleName, tenant: actor.tenant.name }
  // checked again here because it becomes CSS
  const brand = /^#[0-9a-f]{6}$/i.test(actor.tenant.brandColor) ? actor.tenant.brandColor : "#2563eb"

  return (
    <SidebarProvider defaultExpanded={cookieStore.get(SIDEBAR_COOKIE)?.value !== "collapsed"}>
      <style>{`:root{--brand:${brand}}`}</style>
      <Suspense fallback={null}>
        <AppSidebar
          sections={navigation(actor, counts.approvals)}
          brand={actor.tenant.brandName}
          user={user}
          canCreate={can(actor, "ticket.create")}
          signOut={logoutAction}
        />
      </Suspense>
      <SidebarInset>
        <AppHeader
          notice={
            actor.isSuperadmin && actor.tenantId !== actor.homeTenantId ? (
              <ToneBadge tone="amber" className="hidden md:inline-flex">
                Viewing {actor.tenant.name}
              </ToneBadge>
            ) : null
          }
        >
          <NotificationMenu initial={counts.unread} />
          <UserMenu user={user} signOut={logoutAction} />
        </AppHeader>
        {license.banner && (
          <div
            className={
              license.level === "error"
                ? "bg-red-600 px-6 py-1.5 text-xs text-white"
                : "border-b border-amber-200 bg-amber-50 px-6 py-1.5 text-xs text-amber-900 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-200"
            }
          >
            {license.banner}
          </div>
        )}
        <main className="mx-auto flex w-full max-w-(--breakpoint-2xl) min-w-0 flex-1 flex-col gap-6 p-4 md:p-6">
          <Suspense>
            <FlashFromUrl />
          </Suspense>
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
