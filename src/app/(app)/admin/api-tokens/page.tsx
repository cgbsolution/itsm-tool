import { requirePermission } from "@/lib/auth/session"
import { listTokens, tokenUserOptions } from "@/lib/sysadmin/api-tokens"
import { config } from "@/lib/config"
import { ActionForm, SubmitButton } from "@/components/client"
import { DataCard, EmptyState, PageHeader, SectionCard, ToneBadge, When } from "@/components/common"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatDateTime } from "@/lib/format"
import { CreateTokenForm } from "./create-token-form"
import { revokeTokenAction } from "./actions"

export const metadata = { title: "API tokens" }

export default async function ApiTokensPage() {
  const actor = await requirePermission("admin.settings")
  const [tokens, users] = await Promise.all([listTokens(actor), tokenUserOptions(actor)])
  const tz = actor.tenant.timezone
  const now = Date.now()
  const selfId = users.some((u) => u.id === actor.id) ? actor.id : null
  return (
    <>
      <PageHeader title="API tokens" description="Personal access tokens for integrations: HR sync, monitoring, scripts" back={{ href: "/admin", label: "Administration" }} />
      <div className="grid gap-6 xl:grid-cols-3">
        <SectionCard title="Create a token" className="xl:col-span-2">
          <CreateTokenForm users={users.map((u) => ({ id: u.id, label: u.full_name ? `${u.full_name} <${u.email}>` : u.email }))} selfId={selfId} />
          {!selfId && <p className="mt-1.5 text-xs text-muted-foreground mt-2">You are working in another tenant, so a token can only act as one of its users.</p>}
        </SectionCard>
        <SectionCard title="Using a token">
          <div className="space-y-2 text-sm text-foreground/80">
            <p>Send the token in the Authorization header. It has exactly the permissions of the user it acts as.</p>
            <pre className="overflow-x-auto rounded bg-slate-900 p-2 text-xs text-slate-100">{`curl -H "Authorization: Bearer itsm_pat_…" \\\n  ${config.appUrl()}/api/…`}</pre>
            <p>Revoke tokens you no longer use. Only a fingerprint of each token is stored, so a lost token cannot be shown again: create a new one.</p>
          </div>
        </SectionCard>
      </div>

      <h2 className="text-base font-semibold">Tokens</h2>
      {tokens.length === 0 ? (
        <EmptyState framed title="No API tokens yet" />
      ) : (
        <DataCard>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Acts as</TableHead>
                <TableHead>Prefix</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Last used</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {tokens.map((t) => {
                const expired = !!t.expires_at && new Date(t.expires_at).getTime() < now
                return (
                  <TableRow key={t.id}>
                    <TableCell className="font-medium">{t.name}</TableCell>
                    <TableCell className="text-sm">
                      {t.user_name}
                      <div className="text-xs text-muted-foreground">{t.user_email}</div>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{t.prefix}…</TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{formatDateTime(t.created_at, tz)}</TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{t.last_used_at ? <When value={t.last_used_at} timeZone={tz} /> : "Never"}</TableCell>
                    <TableCell className="text-xs whitespace-nowrap text-muted-foreground">{t.expires_at ? formatDateTime(t.expires_at, tz) : "Never"}</TableCell>
                    <TableCell>
                      {t.revoked_at ? (
                        <ToneBadge tone="red" title={formatDateTime(t.revoked_at, tz)}>Revoked</ToneBadge>
                      ) : expired ? (
                        <ToneBadge tone="amber">Expired</ToneBadge>
                      ) : (
                        <ToneBadge tone="green">Active</ToneBadge>
                      )}
                    </TableCell>
                    <TableCell>
                      {!t.revoked_at && (
                        <ActionForm action={revokeTokenAction.bind(null, t.id)} confirm={`Revoke the token "${t.name}"? Integrations using it stop working at once.`}>
                          <SubmitButton variant="destructive" size="sm">Revoke</SubmitButton>
                        </ActionForm>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </DataCard>
      )}
    </>
  )
}
