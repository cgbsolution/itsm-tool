import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { SYSTEM_ROLES } from "@/lib/auth/permissions"
import { listCustomRoles, systemRoleCounts } from "@/lib/admin/roles"
import { DataCard, EmptyState, PageHeader, SectionCard, ToneBadge } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { PermissionList } from "./form"

export const metadata = { title: "Roles" }

export default async function RolesPage() {
  const actor = await requirePermission("admin.users")
  const [custom, counts] = await Promise.all([listCustomRoles(actor), systemRoleCounts(actor)])
  return (
    <>
      <PageHeader
        title="Roles"
        description="A role decides what someone may do. Everyone who can sign in may raise and follow their own tickets, use the catalog and read public articles."
        back={{ href: "/admin", label: "Administration" }}
        actions={
          <Button asChild><Link href="/admin/roles/new">
            New custom role
          </Link></Button>
        }
      />
      <h2 className="text-base font-semibold">Custom roles</h2>
      {custom.length === 0 ? (
        <div>
          <EmptyState framed title="No custom roles">Create one when the built-in roles do not fit, for example a “Service desk lead” who can assign tickets but not configure the tenant.</EmptyState>
        </div>
      ) : (
        <DataCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Key</TableHead>
                <TableHead>Permissions</TableHead>
                <TableHead>People</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {custom.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <Link href={`/admin/roles/${r.id}`} className="font-medium">
                      {r.name}
                    </Link>
                    {r.description && <div className="text-xs text-muted-foreground">{r.description}</div>}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{r.key}</TableCell>
                  <TableCell>{r.permissions.length}</TableCell>
                  <TableCell>
                    <Link href={`/admin/users?role=${encodeURIComponent(r.key)}`}>{r.user_count}</Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataCard>
      )}
      <h2 className="text-base font-semibold">Built-in roles (read-only)</h2>
      <div className="grid gap-6 lg:grid-cols-2">
        {Object.entries(SYSTEM_ROLES).map(([key, r]) => (
          <SectionCard
            key={key}
            title={
              <span className="flex items-center gap-2">
                {r.name} <span className="font-mono text-xs font-normal text-muted-foreground">{key}</span>
              </span>
            }
            actions={
              <Link href={`/admin/users?role=${key}`} className="text-xs">
                <ToneBadge>{counts[key] ?? 0} people</ToneBadge>
              </Link>
            }
          >
            <p className="mb-3 text-sm text-muted-foreground">{r.description}</p>
            {key === "admin" || key === "superadmin" ? (
              <p className="text-sm text-foreground/80">
                Every permission{key === "admin" ? " except managing other tenants" : ", in every tenant"}.
              </p>
            ) : (
              <PermissionList permissions={r.permissions} />
            )}
          </SectionCard>
        ))}
      </div>
    </>
  )
}
