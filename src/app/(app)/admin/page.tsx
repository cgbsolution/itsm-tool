import Link from "next/link"
import { requireAnyPermission, can } from "@/lib/auth/session"
import type { Permission } from "@/lib/auth/permissions"
import { type ChipTone, GroupHeading, LinkCard, PageHeader } from "@/components/common"
import {
  Activity, BadgeCheck, Building, Building2, CalendarClock, CalendarRange, Fingerprint, Grid3x3, Inbox, KeyRound, ListTree, Mail, Plug, SlidersHorizontal, TextCursorInput, Timer, Users, UsersRound, type LucideIcon,
} from "lucide-react"

export const metadata = { title: "Administration" }

type Section = { href: string; icon: LucideIcon; tone: ChipTone; title: string; description: string; perm: Permission; superadminOnly?: boolean }

const GROUPS: { title: string; items: Section[] }[] = [
  {
    title: "People",
    items: [
      { href: "/admin/users", icon: Users, tone: "brand", title: "Users", description: "Accounts, roles, invitations, password resets, two-step sign-in and lockouts", perm: "admin.users" },
      { href: "/admin/groups", icon: UsersRound, tone: "violet", title: "Groups", description: "Support groups, the Change Advisory Board and approver groups, with their members", perm: "admin.users" },
      { href: "/admin/roles", icon: KeyRound, tone: "amber", title: "Roles", description: "Built-in roles and custom roles with their own permissions", perm: "admin.users" },
      { href: "/admin/organizations", icon: Building2, tone: "sky", title: "Organisations", description: "Client companies that people and tickets belong to", perm: "admin.users" },
    ],
  },
  {
    title: "Service management",
    items: [
      { href: "/admin/itsm/categories", icon: ListTree, tone: "brand", title: "Categories", description: "The category and sub-category tree offered on tickets", perm: "admin.itsm" },
      { href: "/admin/itsm/priority", icon: Grid3x3, tone: "red", title: "Priority matrix", description: "How impact and urgency set the priority", perm: "admin.itsm" },
      { href: "/admin/itsm/sla", icon: Timer, tone: "green", title: "SLA & OLA policies", description: "Response and resolution targets per record type and priority", perm: "admin.itsm" },
      { href: "/admin/itsm/calendar", icon: CalendarClock, tone: "sky", title: "Working calendar", description: "Time zone, working hours, holidays and ticket behaviour", perm: "admin.itsm" },
      { href: "/admin/itsm/fields", icon: TextCursorInput, tone: "violet", title: "Custom fields", description: "Extra fields on incidents, requests, problems and changes", perm: "admin.itsm" },
      { href: "/admin/itsm/templates", icon: Mail, tone: "amber", title: "Email templates", description: "The wording of the emails people receive", perm: "admin.itsm" },
      { href: "/admin/itsm/windows", icon: CalendarRange, tone: "orange", title: "Maintenance windows", description: "Maintenance windows and change freezes", perm: "admin.itsm" },
    ],
  },
  {
    title: "Tenant",
    items: [
      { href: "/admin/settings", icon: SlidersHorizontal, tone: "brand", title: "Settings", description: "Branding, support address and sign-in policy", perm: "admin.settings" },
      { href: "/admin/email", icon: Inbox, tone: "amber", title: "Email", description: "Outgoing SMTP and incoming mailbox for email-to-ticket", perm: "admin.settings" },
      { href: "/admin/auth", icon: Fingerprint, tone: "green", title: "Sign-in providers", description: "LDAP / Active Directory and single sign-on (OIDC)", perm: "admin.settings" },
      { href: "/admin/api-tokens", icon: Plug, tone: "violet", title: "API tokens", description: "Personal access tokens for integrations", perm: "admin.settings" },
    ],
  },
  {
    title: "Instance",
    items: [
      { href: "/admin/tenants", icon: Building, tone: "brand", title: "Tenants", description: "Create, suspend and switch between tenants", perm: "admin.tenants", superadminOnly: true },
      { href: "/admin/license", icon: BadgeCheck, tone: "green", title: "Licence", description: "Install and check the licence", perm: "admin.license" },
      { href: "/admin/system", icon: Activity, tone: "sky", title: "System", description: "Health, background jobs and version", perm: "admin.settings" },
    ],
  },
]

const ADMIN_PERMS: Permission[] = ["admin.users", "admin.itsm", "admin.settings", "admin.license", "admin.tenants"]

export default async function AdminPage() {
  const actor = await requireAnyPermission(ADMIN_PERMS)
  const groups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((s) => can(actor, s.perm) && (!s.superadminOnly || actor.isSuperadmin)),
  })).filter((g) => g.items.length > 0)
  return (
    <>
      <PageHeader
        title="Administration"
        description={actor.isSuperadmin && actor.tenantId !== actor.homeTenantId ? `Changes apply to ${actor.tenant.name}` : actor.tenant.name}
      />
      <div className="space-y-8">
        {groups.map((g) => (
          <section key={g.title}>
            <GroupHeading>{g.title}</GroupHeading>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {g.items.map((s) => (
                <LinkCard key={s.href} href={s.href} icon={s.icon} tone={s.tone} title={s.title} description={s.description} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  )
}
