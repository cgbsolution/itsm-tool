import Link from "next/link"
import { requirePermission } from "@/lib/auth/session"
import { listProviders } from "@/lib/sysadmin/auth-providers"
import { DataCard, EmptyState, PageHeader, ToneBadge, When } from "@/components/common"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"

export const metadata = { title: "Sign-in providers" }

export default async function AuthProvidersPage() {
  const actor = await requirePermission("admin.settings")
  const providers = await listProviders(actor)
  const tz = actor.tenant.timezone
  return (
    <>
      <PageHeader
        title="Sign-in providers"
        description="LDAP / Active Directory and OpenID Connect (Entra ID, Keycloak, Okta…). Local passwords keep working alongside them."
        back={{ href: "/admin", label: "Administration" }}
        actions={
          <>
            <Button asChild variant="outline"><Link href="/admin/auth/new?kind=ldap">
              Add LDAP / AD
            </Link></Button>
            <Button asChild><Link href="/admin/auth/new?kind=oidc">
              Add OIDC
            </Link></Button>
          </>
        }
      />
      {providers.length === 0 ? (
        <EmptyState framed title="No sign-in providers">People sign in with a password set by invitation. Add a directory or an identity provider for single sign-on.</EmptyState>
      ) : (
        <DataCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Server / issuer</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Secret</TableHead>
                <TableHead>Updated</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {providers.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <Link href={`/admin/auth/${p.id}`} className="font-medium">
                      {p.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <ToneBadge tone="slate">{p.kind === "ldap" ? "LDAP / AD" : "OIDC"}</ToneBadge>
                  </TableCell>
                  <TableCell className="font-mono text-xs text-foreground/80">{String((p.kind === "ldap" ? p.config.url : p.config.issuer) ?? "—")}</TableCell>
                  <TableCell>{p.enabled ? <ToneBadge tone="green">Enabled</ToneBadge> : <ToneBadge>Off</ToneBadge>}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{p.secret_set ? "Set" : "Not set"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <When value={p.updated_at} timeZone={tz} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataCard>
      )}
    </>
  )
}
