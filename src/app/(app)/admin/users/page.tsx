import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { listUsers, roleCatalog } from "@/lib/admin/users"
import { organizationOptions } from "@/lib/admin/organizations"
import { DataCard, EmptyState, FormSelect, PageHeader, qs, TableFooterBar, ToneBadge, When } from "@/components/common"
import { FilterBar, SearchField } from "@/components/common/filter-bar"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { AuthSourceBadge, UserStatusBadge } from "./form"

export const metadata = { title: "Users" }

type SP = Record<string, string | undefined>

export default async function UsersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const actor = await requirePermission("admin.users")
  const sp = await searchParams
  const [{ rows, total, page, pageSize }, roles, orgs] = await Promise.all([
    listUsers(actor, { q: sp.q, role: sp.role, status: sp.status, org: sp.org, page: Number(sp.page) || 1 }),
    roleCatalog(actor),
    organizationOptions(actor),
  ])
  const roleName = (key: string) => roles.find((r) => r.key === key)?.name ?? key
  const base: SP = { q: sp.q, role: sp.role, status: sp.status, org: sp.org }
  const tz = actor.tenant.timezone
  return (
    <>
      <PageHeader
        title="Users"
        description={`${total} account${total === 1 ? "" : "s"} in ${actor.tenant.name}`}
        back={{ href: "/admin", label: "Administration" }}
        actions={
          <Button asChild><Link href="/admin/users/new">
            New user
          </Link></Button>
        }
      />
      <DataCard
        title="Accounts"
        toolbar={
          <FilterBar>
            <SearchField defaultValue={sp.q} placeholder="Name or email…" />
            <FormSelect size="sm" className="w-40" name="role" defaultValue={sp.role ?? ""} aria-label="Role">
              <option value="">Any role</option>
              {roles.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.name}
                </option>
              ))}
            </FormSelect>
            <FormSelect size="sm" className="w-40" name="status" defaultValue={sp.status ?? ""} aria-label="Status">
              <option value="">Any status</option>
              <option value="active">Active</option>
              <option value="invited">Invited</option>
              <option value="disabled">Disabled</option>
              <option value="locked">Locked out</option>
            </FormSelect>
            <div className="contents">
              <FormSelect size="sm" className="w-40" name="org" defaultValue={sp.org ?? ""} aria-label="Organisation">
                <option value="">Any organisation</option>
                <option value="none">No organisation</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </FormSelect>
              
            </div>
          </FilterBar>
        }
        footer={<TableFooterBar entityName="users" page={page} pageSize={pageSize} total={total} href={(p) => `/admin/users${qs(base, { page: p })}`} />}
      >
        {rows.length === 0 ? (
          <EmptyState title="No users match these filters" action={<Button asChild variant="outline"><Link href="/admin/users">Clear filters</Link></Button>} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Sign-in</TableHead>
                <TableHead>Two-step</TableHead>
                <TableHead>Last sign-in</TableHead>
                <TableHead>Locked</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <Link href={`/admin/users/${u.id}`} className="font-medium">
                      {u.full_name || u.email}
                    </Link>
                    {(u.department || u.organization_name) && (
                      <div className="text-xs text-muted-foreground">{[u.department, u.organization_name].filter(Boolean).join(" · ")}</div>
                    )}
                    {u.id === actor.id && <div className="text-xs text-muted-foreground">You</div>}
                  </TableCell>
                  <TableCell className="text-foreground/80">{u.email}</TableCell>
                  <TableCell>{u.role === "superadmin" ? <ToneBadge tone="slate">{roleName(u.role)}</ToneBadge> : roleName(u.role)}</TableCell>
                  <TableCell>
                    <UserStatusBadge status={u.status} />
                  </TableCell>
                  <TableCell>
                    <AuthSourceBadge source={u.auth_source} />
                  </TableCell>
                  <TableCell>{u.mfa_enabled ? <ToneBadge tone="green">On</ToneBadge> : <span className="text-xs text-muted-foreground">Off</span>}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    <When value={u.last_login_at} timeZone={tz} />
                  </TableCell>
                  <TableCell>{u.locked ? <ToneBadge tone="red">Locked</ToneBadge> : <span className="text-xs text-muted-foreground">—</span>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </DataCard>
    </>
  )
}
